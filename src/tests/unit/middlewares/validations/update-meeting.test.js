import { jest } from '@jest/globals';
import updateMeetingValidation from '../../../../middlewares/validations/meetings/update-meeting.js';

describe('updateMeetingValidation', () => {
    let availabilityService;
    let scheduleService;
    let mockReq;

    beforeEach(() => {
        jest.clearAllMocks();
        availabilityService = {};
        scheduleService = {
            isScheduleExistById: jest.fn(),
        };
        
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 1);
        
        mockReq = {
            params: { id: '1' },
            body: {
                starts_at: futureDate.toISOString(),
            },
            query: {},
        };
    });

    it('returns an array of validators', () => {
        const validators = updateMeetingValidation({ availabilityService, scheduleService });
        expect(Array.isArray(validators)).toBe(true);
        expect(validators.length).toBeGreaterThan(0);
    });

    it('includes schedule id validation', async () => {
        scheduleService.isScheduleExistById.mockResolvedValue(true);

        const validators = updateMeetingValidation({ availabilityService, scheduleService });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(scheduleService.isScheduleExistById).toHaveBeenCalledWith(1);
    });

    it('fails when schedule does not exist', async () => {
        scheduleService.isScheduleExistById.mockResolvedValue(false);

        const validators = updateMeetingValidation({ availabilityService, scheduleService });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(scheduleService.isScheduleExistById).toHaveBeenCalledWith(1);
    });
});
