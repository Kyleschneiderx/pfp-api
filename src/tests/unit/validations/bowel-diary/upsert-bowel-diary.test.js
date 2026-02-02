import upsertBowelDiaryValidation from '../../../../middlewares/validations/bowel-diary/upsert-bowel-diary.js';

const runValidation = async (body) => {
    const validations = upsertBowelDiaryValidation();
    const req = { body };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('upsertBowelDiaryValidation', () => {
    it('passes for valid payload', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            time_slots: [],
        });
        expect(errors).toHaveLength(0);
    });
    it('rejects invalid woke_up_at time format', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            woke_up_at: '25:00',
        });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects invalid went_to_sleep_at time format', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            went_to_sleep_at: 'invalid',
        });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes valid HH:mm time format', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            woke_up_at: '07:00',
            went_to_sleep_at: '22:30',
            time_slots: [],
        });
        expect(errors).toHaveLength(0);
    });
    it('rejects when time_slots is not array', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            time_slots: 'not-array',
        });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects invalid diary_date', async () => {
        const errors = await runValidation({
            diary_date: 'not-a-valid-date',
            time_slots: [],
        });
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg?.includes('Invalid diary date') || e.msg?.includes('diary date'))).toBe(true);
    });
    it('rejects invalid time format that causes parse error', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            woke_up_at: 'xy:ab',
        });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes valid HH:mm:ss time format', async () => {
        const errors = await runValidation({
            diary_date: '2024-01-15',
            woke_up_at: '07:00:00',
            went_to_sleep_at: '22:30:45',
            time_slots: [],
        });
        expect(errors).toHaveLength(0);
    });
});
