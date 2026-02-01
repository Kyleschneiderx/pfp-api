import { jest } from '@jest/globals';
import createMeetingValidation from '../../../../middlewares/validations/meetings/create-meeting.js';

const runValidation = async (reqBody, reqParams, deps) => {
    const validations = createMeetingValidation(deps);
    const req = { body: { ...reqBody }, params: { ...reqParams } };
    const errors = [];
    for (const v of validations) {
        const result = await v.run(req);
        errors.push(...result.errors);
    }
    return errors;
};

describe('createMeetingValidation', () => {
    const scheduleService = { isScheduleExistById: jest.fn() };
    const paymentService = { isVisitPriceExist: jest.fn() };
    const database = {
        models: {
            UserPromoCodes: {
                count: jest.fn(),
            },
        },
    };

    beforeEach(() => {
        jest.clearAllMocks();
        scheduleService.isScheduleExistById.mockResolvedValue(true);
        paymentService.isVisitPriceExist.mockResolvedValue(undefined);
    });

    it('returns an array of validations', () => {
        const validations = createMeetingValidation({
            scheduleService,
            paymentService,
            database,
        });
        expect(Array.isArray(validations)).toBe(true);
        expect(validations.length).toBeGreaterThan(0);
    });

    it('rejects when schedule_id is missing', async () => {
        const errors = await runValidation(
            { stripe_price_id: 'price_1', starts_at: new Date(Date.now() + 3600000).toISOString() },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors.some((e) => e.msg === 'Schedule id is required.' || e.msg === 'Schedule does not exist.')).toBe(true);
    });

    it('rejects when schedule does not exist', async () => {
        scheduleService.isScheduleExistById.mockResolvedValue(false);
        const errors = await runValidation(
            {
                schedule_id: 999,
                stripe_price_id: 'price_1',
                starts_at: new Date(Date.now() + 3600000).toISOString(),
            },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors.some((e) => e.msg === 'Schedule does not exist.')).toBe(true);
    });

    it('rejects when stripe_price_id is missing', async () => {
        const errors = await runValidation(
            {
                schedule_id: 1,
                starts_at: new Date(Date.now() + 3600000).toISOString(),
            },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors.some((e) => e.msg === 'Duration is required')).toBe(true);
    });

    it('rejects when stripe_price_id does not exist in payment service', async () => {
        paymentService.isVisitPriceExist.mockRejectedValue(new Error('Not found'));
        const errors = await runValidation(
            {
                schedule_id: 1,
                stripe_price_id: 'price_invalid',
                starts_at: new Date(Date.now() + 3600000).toISOString(),
            },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors.some((e) => e.msg === 'Duration id does not exist')).toBe(true);
    });

    it('rejects when voucher_id is provided but does not exist or already claimed', async () => {
        database.models.UserPromoCodes.count.mockResolvedValue(0);
        const errors = await runValidation(
            {
                schedule_id: 1,
                stripe_price_id: 'price_1',
                voucher_id: 99,
                starts_at: new Date(Date.now() + 3600000).toISOString(),
            },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors.some((e) => e.msg === 'Voucher id does not exist')).toBe(true);
        expect(database.models.UserPromoCodes.count).toHaveBeenCalledWith({
            where: { id: 99, claimed_at: null },
        });
    });

    it('accepts valid voucher_id when unclaimed exists', async () => {
        database.models.UserPromoCodes.count.mockResolvedValue(1);
        const errors = await runValidation(
            {
                schedule_id: 1,
                stripe_price_id: 'price_1',
                voucher_id: 10,
                starts_at: new Date(Date.now() + 3600000).toISOString(),
            },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors.some((e) => e.msg === 'Voucher id does not exist')).toBe(false);
    });

    it('rejects when starts_at is invalid date', async () => {
        let errors = [];
        try {
            errors = await runValidation(
                {
                    schedule_id: 1,
                    stripe_price_id: 'price_1',
                    starts_at: 'not-a-date',
                },
                {},
                { scheduleService, paymentService, database },
            );
        } catch (err) {
            expect(err).toBeDefined();
            return;
        }
        expect(errors.some((e) => e.msg === 'Invalid starts at date' || e.msg === 'Starts at should be later than the current time')).toBe(true);
    });

    it('rejects when starts_at is in the past', async () => {
        const errors = await runValidation(
            {
                schedule_id: 1,
                stripe_price_id: 'price_1',
                starts_at: new Date(Date.now() - 3600000).toISOString(),
            },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors.some((e) => e.msg === 'Starts at should be later than the current time')).toBe(true);
    });

    it('passes when all required fields are valid and starts_at is in future', async () => {
        const errors = await runValidation(
            {
                schedule_id: 1,
                stripe_price_id: 'price_1',
                starts_at: new Date(Date.now() + 3600000).toISOString(),
            },
            {},
            { scheduleService, paymentService, database },
        );
        expect(errors).toHaveLength(0);
    });
});
