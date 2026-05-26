import getSchedulesValidation from '../../../../middlewares/validations/schedules/get-schedules.js';

const runValidation = async (query) => {
    const validations = getSchedulesValidation();
    const req = { query: { ...query } };
    const results = [];

    for (const validation of validations) {
        results.push(await validation.run(req));
    }

    return { req, errors: results.flatMap((result) => result.errors) };
};

describe('getSchedulesValidation', () => {
    it('passes without location filters', async () => {
        const { errors } = await runValidation({
            page: '1',
            page_items: '10',
        });

        expect(errors).toHaveLength(0);
    });

    it('passes with valid nearby-provider coordinates and sanitizes values', async () => {
        const { req, errors } = await runValidation({
            latitude: '32.7767',
            longitude: '-96.7970',
        });

        expect(errors).toHaveLength(0);
        expect(req.query.latitude).toBe(32.7767);
        expect(req.query.longitude).toBe(-96.797);
    });

    it('rejects an incomplete location filter pair', async () => {
        const { errors } = await runValidation({
            latitude: '32.7767',
        });

        expect(errors.some((error) => error.msg === 'Longitude is required when latitude is provided.')).toBe(true);
    });
});
