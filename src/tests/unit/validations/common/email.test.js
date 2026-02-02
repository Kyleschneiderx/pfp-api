import emailValidation from '../../../../middlewares/validations/common/email.js';

const runValidation = async (body) => {
    const validation = emailValidation();
    const req = { body };
    const result = await validation.run(req);
    return result.errors;
};

describe('emailValidation', () => {
    it('passes for valid email', async () => {
        const errors = await runValidation({ email: 'user@example.com' });
        expect(errors).toHaveLength(0);
    });
    it('rejects invalid email', async () => {
        const errors = await runValidation({ email: 'not-an-email' });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects email exceeding 150 characters', async () => {
        const longEmail = 'a'.repeat(142) + '@b.com';
        const errors = await runValidation({ email: longEmail });
        expect(errors.length).toBeGreaterThan(0);
    });
});
