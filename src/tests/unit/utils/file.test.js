import fs from 'fs';
import path from 'path';
import os from 'os';
import File from '../../../utils/file.js';

describe('File', () => {
    describe('toKb', () => {
        it('converts bytes to KB', () => {
            expect(File.toKb(1024)).toBe(1);
        });
    });

    describe('toMb', () => {
        it('converts bytes to MB', () => {
            expect(File.toMb(1024 * 1024)).toBe(1);
        });
    });

    describe('toGb', () => {
        it('converts bytes to GB', () => {
            expect(File.toGb(1024 * 1024 * 1024)).toBe(1);
        });
    });

    describe('isValidFileSize', () => {
        it('validates bytes', () => {
            expect(File.isValidFileSize(100, 150, 'B')).toBe(true);
            expect(File.isValidFileSize(200, 150, 'B')).toBe(false);
        });
        it('validates KB', () => {
            expect(File.isValidFileSize(1024, 2, 'KB')).toBe(true);
        });
        it('validates MB', () => {
            expect(File.isValidFileSize(5 * 1024 * 1024, 5, 'MB')).toBe(true);
            expect(File.isValidFileSize(6 * 1024 * 1024, 5, 'MB')).toBe(false);
        });
        it('validates GB', () => {
            expect(File.isValidFileSize(1024 ** 3, 1, 'GB')).toBe(true);
        });
        it('returns false for unknown unit', () => {
            expect(File.isValidFileSize(100, 150, 'X')).toBe(false);
        });
        it('uses MB as default unit when unit omitted', () => {
            expect(File.isValidFileSize(1024 * 1024, 2)).toBe(true);
        });
    });

    describe('extractExtension', () => {
        it('returns extension in lowercase', () => {
            expect(File.extractExtension('file.PNG')).toBe('png');
        });
        it('returns false for undefined', () => {
            expect(File.extractExtension(undefined)).toBe(false);
        });
        it('handles multiple dots', () => {
            expect(File.extractExtension('a.b.c.txt')).toBe('txt');
        });
    });

    describe('getMimeTypeByExtension', () => {
        it('returns mime type for known extension', () => {
            expect(File.getMimeTypeByExtension('png')).toBe('image/png');
        });
    });

    describe('getExtensionByMimeType', () => {
        it('returns extension for known mime type', () => {
            expect(File.getExtensionByMimeType('image/png')).toBe('png');
        });
    });

    describe('readFile', () => {
        it('reads file synchronously', () => {
            const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'file-test-'));
            const filePath = path.join(tmpDir, 'test.txt');
            fs.writeFileSync(filePath, 'hello');
            expect(File.readFile(filePath).toString()).toBe('hello');
            fs.unlinkSync(filePath);
            fs.rmdirSync(tmpDir);
        });
    });

    describe('removeDirectory', () => {
        it('returns early when path does not exist', () => {
            expect(() => File.removeDirectory('/nonexistent/path/xyz')).not.toThrow();
        });
        it('removes directory and contents when path exists', () => {
            const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'file-rm-'));
            const subDir = path.join(tmpDir, 'sub');
            fs.mkdirSync(subDir);
            fs.writeFileSync(path.join(tmpDir, 'file1.txt'), 'a');
            fs.writeFileSync(path.join(subDir, 'file2.txt'), 'b');
            File.removeDirectory(tmpDir);
            expect(fs.existsSync(tmpDir)).toBe(false);
        });
    });

    describe('resizeImage', () => {
        it('returns buffer unchanged when buffer is undefined', async () => {
            const result = await File.resizeImage(undefined, 100, 100);
            expect(result).toBeUndefined();
        });
        it('returns buffer unchanged when buffer is null', async () => {
            const result = await File.resizeImage(null, 100, 100);
            expect(result).toBeNull();
        });
        it('resizes with options.force when provided', async () => {
            const pngBuffer = Buffer.from(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
                'base64',
            );
            const result = await File.resizeImage(pngBuffer, 50, 50, { force: true });
            expect(Buffer.isBuffer(result)).toBe(true);
        });
        it('resizes landscape image when width > height', async () => {
            const pngBuffer = Buffer.from(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
                'base64',
            );
            const result = await File.resizeImage(pngBuffer, 1000, 1000);
            expect(Buffer.isBuffer(result)).toBe(true);
        });
        it('throws when sharp fails', async () => {
            await expect(File.resizeImage(Buffer.from('not-an-image'), 100, 100)).rejects.toThrow('Error on resizing image.');
        });
    });

    describe('convertImage', () => {
        it('returns buffer unchanged when buffer is falsy', async () => {
            expect(await File.convertImage('webp', null)).toBeNull();
            expect(await File.convertImage('webp', undefined)).toBeUndefined();
        });
        it('throws when sharp fails', async () => {
            await expect(File.convertImage('webp', Buffer.from('not-an-image'))).rejects.toThrow('Error on converting image to webp.');
        });
    });

    describe('prepareUpload', () => {
        it('returns null when file is number', async () => {
            const result = await File.prepareUpload(123);
            expect(result).toBeNull();
        });
        it('returns null when file type is not object or string', async () => {
            const result = await File.prepareUpload(true);
            expect(result).toBeNull();
        });
        it('returns null when file is null', async () => {
            const result = await File.prepareUpload(null);
            expect(result).toBeNull();
        });
        it('parses string as JSON and prepares upload for non-image', async () => {
            const fileStr = JSON.stringify({
                mimetype: 'application/pdf',
                data: Array.from(Buffer.from('pdf')),
            });
            const result = await File.prepareUpload(fileStr);
            expect(result).not.toBeNull();
            expect(result.upload.mimetype).toBe('application/pdf');
            expect(result.upload.extension).toBe('pdf');
        });
        it('prepares upload for object with image mimetype', async () => {
            const pngBuffer = Buffer.from(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
                'base64',
            );
            const result = await File.prepareUpload({ mimetype: 'image/png', data: pngBuffer, name: 'test.png' });
            expect(result).not.toBeNull();
            expect(result.upload.extension).toBe('webp');
            expect(result.upload.mimetype).toContain('webp');
        });
        it('returns null when file string is invalid JSON', async () => {
            const result = await File.prepareUpload('not-valid-json');
            expect(result).toBeNull();
        });
        it('resizes image when options.resize is provided', async () => {
            const pngBuffer = Buffer.from(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
                'base64',
            );
            const result = await File.prepareUpload({ mimetype: 'image/png', data: pngBuffer }, { resize: { width: 80, height: 80 } });
            expect(result).not.toBeNull();
            expect(result.upload.extension).toBe('webp');
        });
    });
});
