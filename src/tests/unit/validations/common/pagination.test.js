import paginationValidation from '../../../../middlewares/validations/common/pagination.js';

const runValidation = async (query) => {
    const validations = paginationValidation();
    const req = { query: { ...query } };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('paginationValidation', () => {
    it('passes for empty query', async () => {
        const errors = await runValidation({});
        expect(errors).toHaveLength(0);
    });
    it('passes for valid sort asc', async () => {
        const errors = await runValidation({ sort: 'id:asc' });
        expect(errors).toHaveLength(0);
    });
    it('passes for valid sort desc', async () => {
        const errors = await runValidation({ sort: 'id:desc' });
        expect(errors).toHaveLength(0);
    });
    it('rejects invalid sort order', async () => {
        const errors = await runValidation({ sort: 'id:invalid' });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes for valid page', async () => {
        const errors = await runValidation({ page: '2' });
        expect(errors).toHaveLength(0);
    });
    it('passes for valid page_items', async () => {
        const errors = await runValidation({ page_items: '25' });
        expect(errors).toHaveLength(0);
    });
    it('sanitizes page empty string to undefined', async () => {
        const req = { query: { page: '' } };
        const validations = paginationValidation();
        await Promise.all(validations.map((v) => v.run(req)));
        expect(req.query.page).toBeUndefined();
    });
    it('sanitizes page_items empty string to undefined', async () => {
        const req = { query: { page_items: '' } };
        const validations = paginationValidation();
        await Promise.all(validations.map((v) => v.run(req)));
        expect(req.query.page_items).toBeUndefined();
    });
    it('converts page string to number', async () => {
        const req = { query: { page: '3' } };
        const validations = paginationValidation();
        await Promise.all(validations.map((v) => v.run(req)));
        expect(req.query.page).toBe(3);
    });
});
