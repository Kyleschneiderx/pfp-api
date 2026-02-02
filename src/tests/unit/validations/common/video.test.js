import { jest } from '@jest/globals';
import videoValidation from '../../../../middlewares/validations/common/video.js';

const runValidation = async (reqOptions, fileUtil, options = {}) => {
    const validation = videoValidation({ field: 'video', file: fileUtil, ...options });
    const req = { body: {}, ...reqOptions };
    const result = await validation.run(req);
    return result.errors;
};

describe('videoValidation', () => {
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
    it('rejects when required and video is missing', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation({ files: {} }, fileUtil, { isRequired: true });
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('video is required.');
    });
    it('rejects when mimetype is not video', async () => {
        const fileUtil = createFileUtil();
        const errors = await runValidation(
            {
                files: {
                    video: {
                        name: 'file.mp4',
                        mimetype: 'image/png',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('You can only upload video file.');
    });
    it('rejects when file type is not allowed', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('avi') });
        const errors = await runValidation(
            {
                files: {
                    video: {
                        name: 'file.avi',
                        mimetype: 'video/x-msvideo',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Invalid video file type.');
    });
    it('passes for valid mp4 file', async () => {
        const fileUtil = createFileUtil({ extractExtension: jest.fn().mockReturnValue('mp4') });
        const errors = await runValidation(
            {
                files: {
                    video: {
                        name: 'clip.mp4',
                        mimetype: 'video/mp4',
                        size: 1000,
                    },
                },
            },
            fileUtil,
        );
        expect(errors).toHaveLength(0);
    });
});
