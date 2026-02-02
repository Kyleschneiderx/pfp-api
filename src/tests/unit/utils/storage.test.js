import { jest } from '@jest/globals';
import Storage from '../../../utils/storage.js';

describe('Storage', () => {
    let storage;
    let mockDriver;
    let mockLogger;
    let mockFile;
    let mockS3;
    let mockS3PreSigner;

    beforeEach(() => {
        mockLogger = { error: jest.fn(), info: jest.fn() };
        mockDriver = { send: jest.fn() };
        mockFile = {
            extractExtension: jest.fn(),
            getExtensionByMimeType: jest.fn(),
            getMimeTypeByExtension: jest.fn(),
            convertImage: jest.fn(),
            resizeImage: jest.fn(),
        };
        mockS3 = {
            PutObjectCommand: jest.fn().mockImplementation((params) => params),
            GetObjectCommand: jest.fn().mockImplementation((params) => params),
            DeleteObjectCommand: jest.fn().mockImplementation((params) => params),
            CopyObjectCommand: jest.fn().mockImplementation((params) => params),
            ListObjectsV2Command: jest.fn().mockImplementation((params) => params),
            CreateMultipartUploadCommand: jest.fn().mockImplementation((params) => params),
            UploadPartCommand: jest.fn().mockImplementation((params) => params),
            CompleteMultipartUploadCommand: jest.fn().mockImplementation((params) => params),
            AbortMultipartUploadCommand: jest.fn().mockImplementation((params) => params),
        };
        mockS3PreSigner = {
            getSignedUrl: jest.fn(),
        };

        storage = new Storage({
            logger: mockLogger,
            driver: mockDriver,
            file: mockFile,
            s3: mockS3,
            s3PreSigner: mockS3PreSigner,
        });
    });

    describe('basicStore', () => {
        it('returns empty object when data is undefined', async () => {
            const result = await storage.basicStore('test.jpg', undefined, '/uploads');
            expect(result).toEqual({});
        });

        it('extracts extension from name when contentType is not provided', async () => {
            mockFile.extractExtension.mockReturnValue('jpg');
            mockDriver.send.mockResolvedValue({ ETag: 'etag' });

            await storage.basicStore('test.jpg', Buffer.from('data'), '/uploads', { s3: { bucket: 'bucket' } });

            expect(mockFile.extractExtension).toHaveBeenCalledWith('test.jpg');
        });

        it('gets extension from contentType when provided', async () => {
            mockFile.getExtensionByMimeType.mockReturnValue('png');
            mockDriver.send.mockResolvedValue({ ETag: 'etag' });

            await storage.basicStore('test', Buffer.from('data'), '/uploads', {
                contentType: 'image/png',
                s3: { bucket: 'bucket' },
            });

            expect(mockFile.getExtensionByMimeType).toHaveBeenCalledWith('image/png');
        });

        it('throws error when extension cannot be determined', async () => {
            mockFile.extractExtension.mockReturnValue(false);

            await expect(storage.basicStore('test', Buffer.from('data'), '/uploads')).rejects.toThrow(
                'Failed to store file.',
            );
        });

        it('stores file with generated uuid filename', async () => {
            mockFile.extractExtension.mockReturnValue('jpg');
            mockDriver.send.mockResolvedValue({ ETag: 'etag' });

            const result = await storage.basicStore('original.jpg', Buffer.from('data'), '/uploads', {
                s3: { bucket: 'test-bucket' },
            });

            expect(result.originalFilename).toBe('original.jpg');
            expect(result.fileName).toMatch(/^[a-f0-9-]+\.jpg$/);
            expect(result.path).toMatch(/^\/uploads\/[a-f0-9-]+\.jpg$/);
        });
    });

    describe('store', () => {
        it('returns empty object when file is undefined', async () => {
            const result = await storage.store(undefined, '/uploads');
            expect(result).toEqual({});
        });

        it('throws error when no mimetype or contentType is provided', async () => {
            await expect(storage.store({}, '/uploads')).rejects.toThrow('Failed to store file.');
        });

        it('uses file.mimetype when available', async () => {
            mockFile.getExtensionByMimeType.mockReturnValue('jpg');
            mockDriver.send.mockResolvedValueOnce({ UploadId: 'upload-id' });
            mockDriver.send.mockResolvedValueOnce({ ETag: 'etag' });
            mockDriver.send.mockResolvedValueOnce({});

            const file = { data: Buffer.from('data'), mimetype: 'image/jpeg' };
            await storage.store(file, '/uploads', { s3: { bucket: 'bucket' } });

            expect(mockFile.getExtensionByMimeType).toHaveBeenCalledWith('image/jpeg');
        });

        it('converts image when convertTo option is provided', async () => {
            mockFile.getExtensionByMimeType.mockReturnValueOnce('jpg').mockReturnValueOnce('webp');
            mockFile.getMimeTypeByExtension.mockReturnValue('image/webp');
            mockFile.convertImage.mockResolvedValue(Buffer.from('converted'));
            mockDriver.send.mockResolvedValueOnce({ UploadId: 'upload-id' });
            mockDriver.send.mockResolvedValueOnce({ ETag: 'etag' });
            mockDriver.send.mockResolvedValueOnce({});

            const file = { data: Buffer.from('data'), mimetype: 'image/jpeg' };
            await storage.store(file, '/uploads', { s3: { bucket: 'bucket' }, convertTo: 'webp' });

            expect(mockFile.convertImage).toHaveBeenCalledWith('webp', Buffer.from('data'));
        });

        it('uses custom fileName when provided', async () => {
            mockFile.getExtensionByMimeType.mockReturnValue('jpg');
            mockDriver.send.mockResolvedValueOnce({ UploadId: 'upload-id' });
            mockDriver.send.mockResolvedValueOnce({ ETag: 'etag' });
            mockDriver.send.mockResolvedValueOnce({});

            const file = { data: Buffer.from('data'), mimetype: 'image/jpeg' };
            const result = await storage.store(file, '/uploads', {
                s3: { bucket: 'bucket' },
                fileName: 'custom-name',
            });

            expect(result.fileName).toBe('custom-name.jpg');
        });

        it('preserves original name when preserveName is true', async () => {
            mockFile.getExtensionByMimeType.mockReturnValue('jpg');
            mockDriver.send.mockResolvedValueOnce({ UploadId: 'upload-id' });
            mockDriver.send.mockResolvedValueOnce({ ETag: 'etag' });
            mockDriver.send.mockResolvedValueOnce({});

            const file = { data: Buffer.from('data'), mimetype: 'image/jpeg', name: 'my-photo.jpg' };
            const result = await storage.store(file, '/uploads', {
                s3: { bucket: 'bucket' },
                preserveName: true,
            });

            expect(result.fileName).toBe('my-photo.jpg');
        });
    });

    describe('duplicate', () => {
        it('copies file to new location with new uuid filename', async () => {
            mockFile.extractExtension.mockReturnValue('jpg');
            mockDriver.send.mockResolvedValue({ CopyObjectResult: {} });

            const result = await storage.duplicate('original.jpg', '/new-path', '/old-path/file.jpg', {
                s3: { bucket: 'bucket' },
            });

            expect(result.originalFilename).toBe('original.jpg');
            expect(result.fileName).toMatch(/^[a-f0-9-]+\.jpg$/);
            expect(mockDriver.send).toHaveBeenCalledWith(
                expect.objectContaining({
                    Bucket: 'bucket',
                    CopySource: 'bucket//old-path/file.jpg',
                }),
            );
        });

        it('throws error when copy fails', async () => {
            mockFile.extractExtension.mockReturnValue('jpg');
            mockDriver.send.mockRejectedValue(new Error('Copy failed'));

            await expect(storage.duplicate('test.jpg', '/new-path', '/old-path', {})).rejects.toThrow(
                'Failed to duplicate file.',
            );
            expect(mockLogger.error).toHaveBeenCalled();
        });
    });

    describe('delete', () => {
        it('returns empty array when path is null/undefined/empty', async () => {
            expect(await storage.delete(null)).toEqual([]);
            expect(await storage.delete(undefined)).toEqual([]);
            expect(await storage.delete([])).toEqual([]);
        });

        it('deletes single file', async () => {
            mockDriver.send.mockResolvedValue({});

            await storage.delete('/uploads/file.jpg', { s3: { bucket: 'bucket' } });

            expect(mockDriver.send).toHaveBeenCalledWith(
                expect.objectContaining({
                    Bucket: 'bucket',
                    Key: '/uploads/file.jpg',
                }),
            );
        });

        it('deletes multiple files', async () => {
            mockDriver.send.mockResolvedValue({});

            await storage.delete(['/uploads/file1.jpg', '/uploads/file2.jpg'], { s3: { bucket: 'bucket' } });

            expect(mockDriver.send).toHaveBeenCalledTimes(2);
        });

        it('extracts key from full S3 URL', async () => {
            mockDriver.send.mockResolvedValue({});

            await storage.delete('https://bucket.s3.amazonaws.com/uploads/file.jpg', { s3: { bucket: 'bucket' } });

            expect(mockDriver.send).toHaveBeenCalledWith(
                expect.objectContaining({
                    Key: 'uploads/file.jpg',
                }),
            );
        });

        it('throws error when delete fails', async () => {
            mockDriver.send.mockRejectedValue(new Error('Delete failed'));

            await expect(storage.delete('/uploads/file.jpg', {})).rejects.toThrow('Failed to delete file.');
        });
    });

    describe('get', () => {
        it('retrieves file from S3', async () => {
            const mockBody = {
                [Symbol.asyncIterator]: async function* () {
                    yield Buffer.from('chunk1');
                    yield Buffer.from('chunk2');
                },
            };
            mockDriver.send.mockResolvedValue({ Body: mockBody });

            const result = await storage.get('/uploads/file.jpg', { s3: { bucket: 'bucket' } });

            expect(mockDriver.send).toHaveBeenCalledWith(
                expect.objectContaining({
                    Bucket: 'bucket',
                    Key: '/uploads/file.jpg',
                }),
            );
            expect(typeof result.GetContent).toBe('function');
        });

        it('GetContent concatenates all chunks', async () => {
            const mockBody = {
                [Symbol.asyncIterator]: async function* () {
                    yield Buffer.from('chunk1');
                    yield Buffer.from('chunk2');
                },
            };
            mockDriver.send.mockResolvedValue({ Body: mockBody });

            const file = await storage.get('/uploads/file.jpg', { s3: { bucket: 'bucket' } });
            const content = await file.GetContent();

            expect(content.toString()).toBe('chunk1chunk2');
        });

        it('throws error when get fails', async () => {
            mockDriver.send.mockRejectedValue(new Error('Get failed'));

            await expect(storage.get('/uploads/file.jpg', {})).rejects.toThrow('Failed to get files.');
        });
    });

    describe('list', () => {
        it('lists files from directory', async () => {
            mockDriver.send.mockResolvedValue({
                Contents: [{ Key: 'file1.jpg' }, { Key: 'file2.jpg' }],
                IsTruncated: false,
            });

            const result = await storage.list('/uploads', { s3: { bucket: 'bucket' } });

            expect(result).toHaveLength(2);
            expect(result[0].Key).toBe('file1.jpg');
        });

        it('handles paginated results', async () => {
            mockDriver.send
                .mockResolvedValueOnce({
                    Contents: [{ Key: 'file1.jpg' }],
                    IsTruncated: true,
                    NextContinuationToken: 'token1',
                })
                .mockResolvedValueOnce({
                    Contents: [{ Key: 'file2.jpg' }],
                    IsTruncated: false,
                });

            const result = await storage.list('/uploads', { s3: { bucket: 'bucket' } });

            expect(result).toHaveLength(2);
            expect(mockDriver.send).toHaveBeenCalledTimes(2);
        });

        it('throws error when list fails', async () => {
            mockDriver.send.mockRejectedValue(new Error('List failed'));

            await expect(storage.list('/uploads', {})).rejects.toThrow('Failed to list files.');
        });
    });

    describe('getS3SignedUrl', () => {
        it('generates signed URL with default expiration', async () => {
            mockS3PreSigner.getSignedUrl.mockResolvedValue('https://signed-url.com');

            const result = await storage.getS3SignedUrl('/uploads/file.jpg', { bucket: 'bucket' });

            expect(result).toBe('https://signed-url.com');
            expect(mockS3PreSigner.getSignedUrl).toHaveBeenCalledWith(
                mockDriver,
                expect.objectContaining({
                    Bucket: 'bucket',
                    Key: '/uploads/file.jpg',
                }),
                { expiresIn: 3600 },
            );
        });

        it('uses custom expiration when provided', async () => {
            mockS3PreSigner.getSignedUrl.mockResolvedValue('https://signed-url.com');

            await storage.getS3SignedUrl('/uploads/file.jpg', { bucket: 'bucket', expiresIn: 7200 });

            expect(mockS3PreSigner.getSignedUrl).toHaveBeenCalledWith(
                mockDriver,
                expect.anything(),
                { expiresIn: 7200 },
            );
        });

        it('throws error when signed URL generation fails', async () => {
            mockS3PreSigner.getSignedUrl.mockImplementation(() => {
                throw new Error('Signing failed');
            });

            await expect(storage.getS3SignedUrl('/uploads/file.jpg', {})).rejects.toThrow(
                'Failed to get signed url.',
            );
        });
    });

    describe('uploadS3MultiPart', () => {
        it('uploads data in multiple parts', async () => {
            mockDriver.send
                .mockResolvedValueOnce({ UploadId: 'upload-id' })
                .mockResolvedValueOnce({ ETag: 'etag1' })
                .mockResolvedValueOnce({});

            const data = Buffer.alloc(100);
            await storage.uploadS3MultiPart(data, {
                bucket: 'bucket',
                key: 'file.bin',
                contentType: 'application/octet-stream',
            });

            expect(mockDriver.send).toHaveBeenCalledWith(
                expect.objectContaining({
                    Bucket: 'bucket',
                    Key: 'file.bin',
                }),
            );
        });

        it('aborts upload on error', async () => {
            mockDriver.send
                .mockResolvedValueOnce({ UploadId: 'upload-id' })
                .mockRejectedValueOnce(new Error('Upload failed'));

            const data = Buffer.alloc(100);
            await expect(
                storage.uploadS3MultiPart(data, {
                    bucket: 'bucket',
                    key: 'file.bin',
                    contentType: 'application/octet-stream',
                }),
            ).rejects.toThrow('Failed to upload data using multipart.');

            expect(mockDriver.send).toHaveBeenCalledWith(
                expect.objectContaining({
                    UploadId: 'upload-id',
                }),
            );
        });
    });

    describe('convertImage', () => {
        it('converts image to webp format', async () => {
            const mockBody = {
                [Symbol.asyncIterator]: async function* () {
                    yield Buffer.from('image-data');
                },
            };
            mockDriver.send.mockResolvedValue({ Body: mockBody });
            mockFile.resizeImage.mockResolvedValue(Buffer.from('resized'));
            mockFile.convertImage.mockResolvedValue(Buffer.from('converted'));

            await storage.convertImage('/source.jpg', '/dest.webp', { s3: { bucket: 'bucket' } });

            expect(mockFile.resizeImage).toHaveBeenCalled();
            expect(mockFile.convertImage).toHaveBeenCalledWith('webp', expect.any(Buffer));
        });

        it('creates backup when backupPath is provided', async () => {
            const mockBody = {
                [Symbol.asyncIterator]: async function* () {
                    yield Buffer.from('image-data');
                },
            };
            mockDriver.send.mockResolvedValue({ Body: mockBody });
            mockFile.resizeImage.mockResolvedValue(Buffer.from('resized'));
            mockFile.convertImage.mockResolvedValue(Buffer.from('converted'));

            await storage.convertImage('/source.jpg', '/dest.webp', {
                s3: { bucket: 'bucket' },
                backupPath: '/backup/source.jpg',
            });

            expect(mockDriver.send).toHaveBeenCalledWith(
                expect.objectContaining({
                    CopySource: 'bucket//source.jpg',
                    Key: '/backup/source.jpg',
                }),
            );
        });

        it('throws error when conversion fails', async () => {
            mockDriver.send.mockRejectedValue(new Error('Get failed'));

            await expect(storage.convertImage('/source.jpg', '/dest.webp', {})).rejects.toThrow(
                'Failed to convert image.',
            );
        });
    });
});
