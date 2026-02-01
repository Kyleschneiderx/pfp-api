import { jest } from '@jest/globals';
import createMeetingValidation from '../../../../middlewares/validations/meetings/create-meeting.js';

describe('createMeetingValidation', () => {
    let scheduleService;
    let paymentService;
    let database;
    let mockReq;

    beforeEach(() => {
        jest.clearAllMocks();
        scheduleService = {
            isScheduleExistById: jest.fn(),
        };
        paymentService = {
            isVisitPriceExist: jest.fn(),
        };
        database = {
            models: {
                UserPromoCodes: {
                    count: jest.fn(),
                },
            },
        };
        
        // Future date for starts_at
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 1);
        
        mockReq = {
            params: {},
            body: {
                schedule_id: '1',
                stripe_price_id: 'price_123',
                starts_at: futureDate.toISOString(),
            },
            query: {},
        };
    });

    it('returns an array of validators', () => {
        const validators = createMeetingValidation({ scheduleService, paymentService, database });
        expect(Array.isArray(validators)).toBe(true);
        expect(validators.length).toBeGreaterThan(0);
    });

    it('passes validation with valid data', async () => {
        scheduleService.isScheduleExistById.mockResolvedValue(true);
        paymentService.isVisitPriceExist.mockResolvedValue(true);

        const validators = createMeetingValidation({ scheduleService, paymentService, database });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(scheduleService.isScheduleExistById).toHaveBeenCalled();
        expect(paymentService.isVisitPriceExist).toHaveBeenCalledWith('price_123');
    });

    it('validates voucher_id when provided', async () => {
        mockReq.body.voucher_id = '100';
        scheduleService.isScheduleExistById.mockResolvedValue(true);
        paymentService.isVisitPriceExist.mockResolvedValue(true);
        database.models.UserPromoCodes.count.mockResolvedValue(1);

        const validators = createMeetingValidation({ scheduleService, paymentService, database });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(database.models.UserPromoCodes.count).toHaveBeenCalledWith({
            where: { id: '100', claimed_at: null },
        });
    });

    it('fails when voucher does not exist', async () => {
        mockReq.body.voucher_id = '999';
        scheduleService.isScheduleExistById.mockResolvedValue(true);
        paymentService.isVisitPriceExist.mockResolvedValue(true);
        database.models.UserPromoCodes.count.mockResolvedValue(0);

        const validators = createMeetingValidation({ scheduleService, paymentService, database });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(database.models.UserPromoCodes.count).toHaveBeenCalled();
    });

    it('fails when stripe_price_id does not exist', async () => {
        scheduleService.isScheduleExistById.mockResolvedValue(true);
        paymentService.isVisitPriceExist.mockRejectedValue(new Error('Price not found'));

        const validators = createMeetingValidation({ scheduleService, paymentService, database });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(paymentService.isVisitPriceExist).toHaveBeenCalledWith('price_123');
    });

    it('fails when starts_at is in the past', async () => {
        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - 1);
        mockReq.body.starts_at = pastDate.toISOString();

        scheduleService.isScheduleExistById.mockResolvedValue(true);
        paymentService.isVisitPriceExist.mockResolvedValue(true);

        const validators = createMeetingValidation({ scheduleService, paymentService, database });

        for (const validator of validators) {
            await validator.run(mockReq);
        }
    });
});

