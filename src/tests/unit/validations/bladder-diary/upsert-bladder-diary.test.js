import upsertBladderDiaryValidation from '../../../../middlewares/validations/bladder-diary/upsert-bladder-diary.js';

const runValidation = async (body) => {
    const validations = upsertBladderDiaryValidation();
    const req = { body };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('upsertBladderDiaryValidation', () => {
    it('passes for valid payload', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            time_slots: [],
            pads_used: 0,
            diapers_used: 0,
        });
        expect(errors).toHaveLength(0);
    });
    it('rejects missing diary_date', async () => {
        const errors = await runValidation({ time_slots: [] });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects invalid diary date', async () => {
        const errors = await runValidation({ diary_date: 'invalid-date', time_slots: [] });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects time_slots when not array', async () => {
        const errors = await runValidation({ diary_date: '2024-01-15', time_slots: 'not-array' });
        expect(errors.length).toBeGreaterThan(0);
    });
});
