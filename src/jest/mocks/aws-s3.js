import { jest } from '@jest/globals';

export const mockS3Client = {
    send: jest.fn(),
};

export const mockS3 = {
    S3Client: jest.fn(() => mockS3Client),
    PutObjectCommand: jest.fn(),
    GetObjectCommand: jest.fn(),
    DeleteObjectCommand: jest.fn(),
    HeadObjectCommand: jest.fn(),
    ListObjectsV2Command: jest.fn(),
};

export const mockS3PreSigner = {
    getSignedUrl: jest.fn(),
};

export default mockS3Client;
