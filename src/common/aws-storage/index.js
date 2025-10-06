import { FileStorage } from '@flystorage/file-storage';
import { AwsS3StorageAdapter } from '@flystorage/aws-s3';
import { S3Client } from '@aws-sdk/client-s3';
import config from '../../configs/aws-s3.js';

const client = new S3Client({
    region: config.region,
    credentials: {
        accessKeyId: config.credentials.accessKeyId,
        secretAccessKey: config.credentials.secretAccessKey,
    },
});

const adapter = new AwsS3StorageAdapter(client, {
    bucket: config.bucket,
});

const storage = new FileStorage(adapter);

export default storage;
