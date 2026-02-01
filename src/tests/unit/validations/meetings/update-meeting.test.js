import { jest } from '@jest/globals';
import updateMeetingValidation from '../../../../middlewares/validations/meetings/update-meeting.js';

describe('updateMeetingValidation', () => {
    it('returns an array of validations', () => {
        const scheduleService = { isScheduleExistById: jest.fn() };
        const availabilityService = {};
        const validations = updateMeetingValidation({
            availabilityService,
            scheduleService,
        });
        expect(Array.isArray(validations)).toBe(true);
        expect(validations.length).toBeGreaterThan(0);
    });

    it('first validation is scheduleIdValidation and passes when schedule exists', async () => {
        const scheduleService = { isScheduleExistById: jest.fn().mockResolvedValue(true) };
        const availabilityService = {};
        const validations = updateMeetingValidation({
            availabilityService,
            scheduleService,
        });
        const req = { params: { id: 1 } };
        const result = await validations[0].run(req);
        expect(result.errors).toHaveLength(0);
        expect(scheduleService.isScheduleExistById).toHaveBeenCalledWith(1);
    });

    it('first validation rejects when schedule does not exist', async () => {
        const scheduleService = { isScheduleExistById: jest.fn().mockResolvedValue(false) };
        const availabilityService = {};
        const validations = updateMeetingValidation({
            availabilityService,
            scheduleService,
        });
        const req = { params: { id: 999 } };
        const result = await validations[0].run(req);
        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].msg).toBe('Schedule does not exist.');
    });
});
