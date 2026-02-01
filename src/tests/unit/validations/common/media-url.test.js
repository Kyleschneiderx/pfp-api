import mediaUrlValidation from '../../../../middlewares/validations/common/media-url.js';

const runValidation = async (body) => {
    const validation = mediaUrlValidation();
    const req = { body: { ...body } };
    const result = await validation.run(req);
    return result.errors;
};

describe('mediaUrlValidation', () => {
    it('passes when media_url is absent', async () => {
        const errors = await runValidation({});
        expect(errors).toHaveLength(0);
    });
    it('passes when media_url is valid URL', async () => {
        const errors = await runValidation({ media_url: 'https://example.com/image.png' });
        expect(errors).toHaveLength(0);
    });
    it('rejects when media_url is not a URL', async () => {
        const errors = await runValidation({ media_url: 'not-a-url' });
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Media URL should be URL.');
    });
    it('rejects when media_url is not a string', async () => {
        const errors = await runValidation({ media_url: 123 });
        expect(errors.length).toBeGreaterThan(0);
    });
});
