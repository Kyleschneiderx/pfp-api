import createScheduleValidation from '../../../../middlewares/validations/schedules/create-schedule.js';

const runValidation = async (reqBody) => {
    const validations = createScheduleValidation();
    const req = { body: { ...reqBody } };
    const errors = [];
    for (const v of validations) {
        const result = await v.run(req);
        errors.push(...result.errors);
    }
    return errors;
};

describe('createScheduleValidation', () => {
    const validBase = {
        timezone: 'America/New_York',
        availabilities: [{ day: 1, starts_at: '09:00:00', ends_at: '17:00:00' }],
    };

    it('accepts when date bounds omitted', async () => {
        const errors = await runValidation({ ...validBase });
        expect(errors.length).toBe(0);
    });

    it('accepts valid date pair including wrap window', async () => {
        const errors = await runValidation({
            ...validBase,
            date_start: '2024-11-15',
            date_end: '2024-02-10',
        });
        expect(errors.length).toBe(0);
    });

    it('rejects when only date_start is present', async () => {
        const errors = await runValidation({ ...validBase, date_start: '2024-03-01' });
        expect(errors.some((e) => String(e.msg).includes('date_start and date_end'))).toBe(true);
    });

    it('rejects when only date_end is present', async () => {
        const errors = await runValidation({ ...validBase, date_end: '2024-03-31' });
        expect(errors.some((e) => String(e.msg).includes('date_start and date_end'))).toBe(true);
    });

    it('rejects invalid calendar dates', async () => {
        const errors = await runValidation({
            ...validBase,
            date_start: '2024-02-30',
            date_end: '2024-03-01',
        });
        expect(errors.some((e) => String(e.msg).includes('YYYY-MM-DD'))).toBe(true);
    });

    it('rejects Feb 29', async () => {
        const errors = await runValidation({
            ...validBase,
            date_start: '2024-02-28',
            date_end: '2024-02-29',
        });
        expect(errors.some((e) => String(e.msg).includes('Feb 29'))).toBe(true);
    });
});
