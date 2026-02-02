import { jest } from '@jest/globals';
import audioValidation from '../../../../middlewares/validations/common/audio.js';

const runValidation = async (reqOptions, fileUtil, options = {}) => {
    const validations = audioValidation({ field: 'audio', file: fileUtil, ...options });
    const req = { body: {}, ...reqOptions };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('audioValidation', () => {
    const createFileUtil = (overrides = {}) => ({
        extractExtension: jest.fn((name) => (name ? name.split('.').pop()?.toLowerCase() : false)),
        isValidFileSize: jest.fn().mockReturnValue(true),
        ...overrides,
    });

    it('passes when not required and no files', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation({ files: undefined }, fileUtil, { isRequired: false });
        expect(errors).toHaveLength(0);
    });
    it('passes when not required and files is null', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation({ files: null }, fileUtil, { isRequired: false });
        expect(errors).toHaveLength(0);
    });
    it('rejects when required and audio is missing', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation(
            { files: { other: {} } },
            fileUtil,
            { isRequired: true },
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('audio is required.');
    });
    it('rejects when mimetype is not audio', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation(
            {
                files: {
                    audio: {
                        name: 'voice.m4a',
                        mimetype: 'video/mp4',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('You can only upload audio file.');
    });
    it('rejects when file type is not allowed', async () => {
        const fileUtil = createFileUtil({
            extractExtension: jest.fn().mockReturnValue('exe'),
        });
        const errors = await runValidation(
            {
                files: {
                    audio: {
                        name: 'voice.exe',
                        mimetype: 'audio/wav',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Invalid audio file type.');
    });
    it('rejects when file size exceeds limit', async () => {
        const fileUtil = createFileUtil({
            isValidFileSize: jest.fn().mockReturnValue(false),
        });
        const errors = await runValidation(
            {
                files: {
                    audio: {
                        name: 'voice.m4a',
                        mimetype: 'audio/mp4',
                        size: 999999999,
                    },
                },
            },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toContain('Maximum');
    });
    it('passes for valid audio file', async () => {
        const fileUtil = createFileUtil({
            extractExtension: jest.fn().mockReturnValue('m4a'),
        });
        const errors = await runValidation(
            {
                files: {
                    audio: {
                        name: 'voice.m4a',
                        mimetype: 'audio/mp4',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors).toHaveLength(0);
    });
});
