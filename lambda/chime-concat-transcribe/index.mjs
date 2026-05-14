import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { StartTranscriptionJobCommand, TranscribeClient } from '@aws-sdk/client-transcribe';

const region = process.env.AWS_REGION || process.env.CHIME_REGION || 'us-west-2';
const s3 = new S3Client({ region });
const transcribe = new TranscribeClient({ region });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function escapeFfmpegConcatPath(p) {
    return p.replace(/'/g, "'\\''");
}

function resolveFfmpegPath() {
    if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;

    const candidates = [
        path.join(__dirname, 'ffmpeg'),
        process.env.LAMBDA_TASK_ROOT ? path.join(process.env.LAMBDA_TASK_ROOT, 'ffmpeg') : undefined,
    ].filter(Boolean);

    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) return candidate;
    }

    return 'ffmpeg';
}

async function s3KeyExists({ bucket, key }) {
    try {
        await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return true;
    } catch (err) {
        if (err && (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404)) return false;
        throw err;
    }
}

async function streamToBuffer(stream) {
    const chunks = [];
    for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return Buffer.concat(chunks);
}

async function listAllObjects({ bucket, prefix }) {
    const objects = [];
    let ContinuationToken;

    do {
        const res = await s3.send(
            new ListObjectsV2Command({
                Bucket: bucket,
                Prefix: prefix,
                ContinuationToken,
            }),
        );

        for (const obj of res.Contents || []) {
            if (!obj.Key || obj.Size === 0) continue;
            objects.push({ key: obj.Key, lastModified: obj.LastModified ? new Date(obj.LastModified).getTime() : 0 });
        }

        ContinuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (ContinuationToken);

    return objects;
}

export const handler = async (event) => {
    const slug = event?.slug;
    const bucket = event?.bucket || process.env.S3_BUCKET_NAME;
    const appEnv = event?.app_env || process.env.APP_ENV;
    const meetingAudioPath = event?.meeting_audio_path || (appEnv ? `${appEnv}/meeting-audio` : undefined);

    if (!slug) throw new Error('Missing slug');
    if (!bucket) throw new Error('Missing bucket (S3_BUCKET_NAME)');
    if (!meetingAudioPath) throw new Error('Missing meeting_audio_path');

    const recordingPrefix = `${meetingAudioPath}/${slug}/recording/`;
    const transcriptKey = `${meetingAudioPath}/${slug}/transcription/meeting-${slug}.json`;
    const mp3Key = `${meetingAudioPath}/${slug}/concat/meeting-${slug}.mp3`;
    const maxObjects = parseInt(process.env.MAX_RECORDING_OBJECTS || '5000', 10);

    if (await s3KeyExists({ bucket, key: transcriptKey })) {
        return { ok: true, skipped: true, reason: 'transcript_exists', transcriptKey };
    }

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), `meeting-${slug}-`));
    try {
        const mp3AlreadyExists = await s3KeyExists({ bucket, key: mp3Key });

        if (!mp3AlreadyExists) {
            const objects = await listAllObjects({ bucket, prefix: recordingPrefix });
            if (!objects.length) {
                return { ok: false, skipped: true, reason: 'no_recording_objects', recordingPrefix };
            }

            if (Number.isFinite(maxObjects) && objects.length > maxObjects) {
                return { ok: false, skipped: true, reason: 'too_many_recording_objects', count: objects.length, maxObjects };
            }

            // Deterministic order: keys usually encode time/sequence; fallback to lastModified.
            objects.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.lastModified - b.lastModified));

            // Download fragments to /tmp
            const tmpChunksDir = path.join(tmpRoot, 'chunks');
            fs.mkdirSync(tmpChunksDir, { recursive: true });

            const localFiles = [];
            for (let i = 0; i < objects.length; i++) {
                const { key } = objects[i];
                const ext = path.extname(key) || '.bin';
                const fileName = `${String(i).padStart(6, '0')}${ext}`;
                const localPath = path.join(tmpChunksDir, fileName);

                const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
                const body = await streamToBuffer(obj.Body);
                fs.writeFileSync(localPath, body);
                localFiles.push(localPath);
            }

            const concatListPath = path.join(tmpRoot, 'concat.txt');
            const concatListBody = localFiles.map((p) => `file '${escapeFfmpegConcatPath(p)}'`).join('\n') + '\n';
            fs.writeFileSync(concatListPath, concatListBody);

            const outMp3Path = path.join(tmpRoot, `meeting-${slug}.mp3`);

            console.log('starting ffmpeg');
            const ffmpegPath = resolveFfmpegPath();
            if (ffmpegPath !== 'ffmpeg' && !fs.existsSync(ffmpegPath)) {
                throw new Error(`ffmpeg binary not found at ${ffmpegPath} (set FFMPEG_PATH or include ./ffmpeg next to index.mjs)`);
            }
            // Re-encode for speech recognition quality/cost balance: mono, 16kHz, ~64kbps.
            try {
                execFileSync(
                    ffmpegPath,
                    [
                        '-hide_banner',
                        '-loglevel',
                        'error',
                        '-f',
                        'concat',
                        '-safe',
                        '0',
                        '-i',
                        concatListPath,
                        '-ac',
                        '1',
                        '-ar',
                        '16000',
                        '-b:a',
                        '64k',
                        '-y',
                        outMp3Path,
                    ],
                    { stdio: 'inherit' },
                );
            } catch (err) {
                if (err && err.code === 'ENOENT') {
                    throw new Error(
                        `ffmpeg not executable or not found (tried: ${ffmpegPath}). Bundle a Linux ${process.arch} ffmpeg binary next to index.mjs, set FFMPEG_PATH, or use a Lambda layer.`,
                    );
                }
                throw err;
            }
            console.log('ffmpeg completed');
            await s3.send(
                new PutObjectCommand({
                    Bucket: bucket,
                    Key: mp3Key,
                    Body: fs.readFileSync(outMp3Path),
                    ContentType: 'audio/mpeg',
                }),
            );
        }

        const jobName = `meeting-${slug}-${Date.now()}`;
        const languageCode = process.env.AWS_TRANSCRIBE_LANGUAGE_CODE || 'en-US';

        console.log('starting transcribe');
        try {
            await transcribe.send(
                new StartTranscriptionJobCommand({
                    TranscriptionJobName: jobName,
                    LanguageCode: languageCode,
                    MediaFormat: 'mp3',
                    Media: { MediaFileUri: `s3://${bucket}/${mp3Key}` },
                    OutputBucketName: bucket,
                    OutputKey: transcriptKey,
                    Settings: {
                        ShowSpeakerLabels: true,
                        MaxSpeakerLabels: 2,
                    },
                }),
            );
            console.log('transcribe completed');
        } catch (err) {
            if (err && err.name === 'ConflictException') {
                return { ok: true, skipped: true, reason: 'job_already_exists', jobName, mp3Key, transcriptKey };
            }
            throw err;
        }

        return { ok: true, jobName, mp3Key, transcriptKey };
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
};

export default handler;
