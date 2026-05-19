import isOwnFilterValidation from '../../../../middlewares/validations/common/is-own-filter.js';

const runValidation = async (query) => {
    const validations = isOwnFilterValidation();
    const req = { query: { ...query } };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return { errors: results.flatMap((r) => r.errors), query: req.query };
};

describe('isOwnFilterValidation', () => {
    it('passes when is_own is omitted', async () => {
        const { errors } = await runValidation({});
        expect(errors).toHaveLength(0);
    });

    it('coerces is_own=true to boolean true', async () => {
        const { errors, query } = await runValidation({ is_own: 'true' });
        expect(errors).toHaveLength(0);
        expect(query.is_own).toBe(true);
    });

    it('coerces is_own=false to boolean false', async () => {
        const { errors, query } = await runValidation({ is_own: 'false' });
        expect(errors).toHaveLength(0);
        expect(query.is_own).toBe(false);
    });

    it('rejects non-boolean is_own', async () => {
        const { errors } = await runValidation({ is_own: 'maybe' });
        expect(errors.length).toBeGreaterThan(0);
    });
});
