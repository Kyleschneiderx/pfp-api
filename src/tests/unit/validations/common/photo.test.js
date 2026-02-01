import { jest } from '@jest/globals';
import photoValidation from '../../../../middlewares/validations/common/photo.js';

const runValidation = async (reqOptions, fileUtil, field = 'photo', isRequired = false) => {
    const validation = photoValidation({ field, file: fileUtil, isRequired });
    const req = { body: {}, files: undefined, ...reqOptions };
    const results = await Promise.all(validation.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('photoValidation', () => {
    const createFileUtil = (overrides = {}) => ({
        extractExtension: jest.fn((name) => (name ? name.split('.').pop()?.toLowerCase() : null)),
        isValidFileSize: jest.fn().mockReturnValue(true),
        getExtensionByMimeType: jest.fn((mime) => (mime ? mime.split('/')[1]?.split('+')[0] : null)),
        ...overrides,
    });

    beforeEach(() => {
        global.fetch = jest.fn();
    });

    it('passes when files undefined and not required', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation({ body: {} }, fileUtil, 'photo', false);
        expect(errors).toHaveLength(0);
    });

    it('passes when req.files exists (skips required check)', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation({ body: {}, files: {} }, fileUtil, 'photo', true);
        expect(errors).toHaveLength(0);
    });

    it('rejects when required and photo is undefined', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation({ body: {}, files: undefined }, fileUtil, 'photo', true);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'photo is required.')).toBe(true);
    });

    it('passes when files exist and validation passes', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('png') });
        global.fetch.mockResolvedValue({
            headers: new Map([
                ['content-type', 'image/png'],
                ['content-length', '1000'],
            ]),
            arrayBuffer: () => Promise.resolve(new ArrayBuffer(1000)),
        });
        const errors = await runValidation(
            { body: { photo: 'https://example.com/photo.png' }, files: undefined },
            fileUtil,
            'photo',
            true,
        );
        expect(errors).toHaveLength(0);
    });

    it('rejects when mimetype is not image', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('pdf') });
        global.fetch.mockResolvedValue({
            headers: new Map([
                ['content-type', 'application/pdf'],
                ['content-length', '1000'],
            ]),
            arrayBuffer: () => Promise.resolve(new ArrayBuffer(1000)),
        });
        const errors = await runValidation(
            { body: { photo: 'https://example.com/file.pdf' } },
            fileUtil,
            'photo',
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'You can only upload image file.')).toBe(true);
    });

    it('rejects when file type is not in ALLOWED_PHOTO_TYPE', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('exe') });
        global.fetch.mockResolvedValue({
            headers: new Map([
                ['content-type', 'image/x-ms-bmp'],
                ['content-length', '1000'],
            ]),
            arrayBuffer: () => Promise.resolve(new ArrayBuffer(1000)),
        });
        const errors = await runValidation(
            { body: { photo: 'https://example.com/photo.bmp' } },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Invalid image file type.')).toBe(true);
    });

    it('rejects when file size exceeds limit', async () => {
        const fileUtil = createFileUtil({
            extractExtension: jest.fn().mockReturnValue('png'),
            isValidFileSize: jest.fn().mockReturnValue(false),
        });
        global.fetch.mockResolvedValue({
            headers: new Map([
                ['content-type', 'image/png'],
                ['content-length', '10000000'],
            ]),
            arrayBuffer: () => Promise.resolve(new ArrayBuffer(10000000)),
        });
        const errors = await runValidation(
            { body: { photo: 'https://example.com/photo.png' } },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toContain('Maximum image file size');
    });

    it('rejects invalid URL when photo is provided as URL', async () => {
        const fileUtil = createFileUtil();
        let errors = [];
        try {
            errors = await runValidation(
                { body: { photo: 'not-a-valid-url' } },
                fileUtil,
                'photo',
                false,
            );
        } catch (err) {
            expect(err.message).toMatch(/Photo must be URL|Failed to process photo URL/);
            return;
        }
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Photo must be URL' || e.msg === 'Failed to process photo URL.')).toBe(
            true,
        );
    });

    it('passes when photo URL format is valid and fetch succeeds', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('png') });
        global.fetch.mockResolvedValue({
            headers: new Map([
                ['content-type', 'image/png'],
                ['content-length', '100'],
            ]),
            arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
        });
        const errors = await runValidation(
            { body: { photo: 'https://example.com/photo.png' } },
            fileUtil,
            'photo',
            false,
        );
        expect(errors.filter((e) => e.msg === 'Photo must be URL')).toHaveLength(0);
    });

    it('rejects when fetch fails for photo URL', async () => {
        const fileUtil = createFileUtil();
        global.fetch.mockRejectedValue(new Error('Network error'));
        let errors = [];
        try {
            errors = await runValidation(
                { body: { photo: 'https://example.com/photo.png' } },
                fileUtil,
                'photo',
                false,
            );
        } catch (err) {
            expect(err.message).toBe('Failed to process photo URL.');
            return;
        }
        expect(errors.some((e) => e.msg === 'Failed to process photo URL.')).toBe(true);
    });

});
