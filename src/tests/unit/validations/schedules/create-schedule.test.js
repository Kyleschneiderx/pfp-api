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

    it('accepts when month bounds omitted', async () => {
        const errors = await runValidation({ ...validBase });
        expect(errors.length).toBe(0);
    });

    it('accepts valid bounded window including wrap start > end', async () => {
        const errors = await runValidation({
            ...validBase,
            month_start: 11,
            month_end: 2,
            day_start: 15,
            day_end: 10,
        });
        expect(errors.length).toBe(0);
    });

    it('rejects when only month_start is present', async () => {
        const errors = await runValidation({ ...validBase, month_start: 3 });
        expect(errors.some((e) => String(e.msg).includes('month_start and month_end'))).toBe(true);
    });

    it('rejects when only month_end is present', async () => {
        const errors = await runValidation({ ...validBase, month_end: 3 });
        expect(errors.some((e) => String(e.msg).includes('month_start and month_end'))).toBe(true);
    });

    it('rejects invalid month integers', async () => {
        const errors = await runValidation({
            ...validBase,
            month_start: 0,
            month_end: 3,
            day_start: 1,
            day_end: 31,
        });
        expect(errors.some((e) => String(e.msg).includes('integers from 1 to 12'))).toBe(true);
    });

    it('rejects month bounds without days', async () => {
        const errors = await runValidation({ ...validBase, month_start: 3, month_end: 4 });
        expect(errors.some((e) => String(e.msg).includes('day_start and day_end are required'))).toBe(true);
    });

    it('rejects days without months', async () => {
        const errors = await runValidation({ ...validBase, day_start: 1, day_end: 15 });
        expect(errors.some((e) => String(e.msg).includes('cannot be set without month_start'))).toBe(true);
    });

    it('rejects only day_start', async () => {
        const errors = await runValidation({ ...validBase, month_start: 3, month_end: 4, day_start: 1 });
        expect(errors.some((e) => String(e.msg).includes('day_start and day_end must both'))).toBe(true);
    });

    it('rejects impossible calendar dates', async () => {
        const errors = await runValidation({
            ...validBase,
            month_start: 2,
            month_end: 2,
            day_start: 1,
            day_end: 30,
        });
        expect(errors.some((e) => String(e.msg).includes('valid calendar days'))).toBe(true);
    });
});
