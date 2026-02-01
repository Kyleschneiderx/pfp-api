import { jest } from '@jest/globals';
import mediaUploadValidation from '../../../../middlewares/validations/common/media-upload.js';

const runValidation = async (reqOptions, fileUtil) => {
    const validation = mediaUploadValidation({ file: fileUtil });
    const req = { body: {}, ...reqOptions };
    const validations = Array.isArray(validation) ? validation : [validation];
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('mediaUploadValidation', () => {
    const createFileUtil = (overrides = {}) => ({
        extractExtension: jest.fn((name) => (name ? name.split('.').pop()?.toLowerCase() : false)),
        isValidFileSize: jest.fn().mockReturnValue(true),
        ...overrides,
    });

    it('passes when no files', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation({ files: undefined }, fileUtil);
        expect(errors).toHaveLength(0);
    });
    it('rejects when mimetype is neither image nor video', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation(
            {
                files: {
                    media_upload: {
                        name: 'file.pdf',
                        mimetype: 'application/pdf',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('You can only link image or video file.');
    });
    it('rejects when file type is invalid', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('exe') });
        const errors = await runValidation(
            {
                files: {
                    media_upload: {
                        name: 'file.exe',
                        mimetype: 'image/png',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Invalid image or video file type.');
    });
    it('passes for valid image', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('png') });
        const errors = await runValidation(
            {
                files: {
                    media_upload: {
                        name: 'image.png',
                        mimetype: 'image/png',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors).toHaveLength(0);
    });
});
