import { jest } from '@jest/globals';
import scheduleIdValidation from '../../../../middlewares/validations/common/schedule-id.js';

const runParamValidation = async (params, scheduleService, options = {}) => {
    const validation = scheduleIdValidation({ scheduleService, ...options });
    const req = { params: { ...params } };
    const result = await validation.run(req);
    return result.errors;
};

describe('scheduleIdValidation', () => {
    it('passes when schedule exists', async () => {
        const scheduleService = { isScheduleExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runParamValidation({ id: 1 }, scheduleService);
        expect(errors).toHaveLength(0);
        expect(scheduleService.isScheduleExistById).toHaveBeenCalledWith(1);
    });
    it('rejects when schedule does not exist', async () => {
        const scheduleService = { isScheduleExistById: jest.fn().mockResolvedValue(false) };
        const errors = await runParamValidation({ id: 999 }, scheduleService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Schedule does not exist.');
    });
    it('rejects when id is missing', async () => {
        const scheduleService = { isScheduleExistById: jest.fn() };
        const errors = await runParamValidation({}, scheduleService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('sanitizes id to number', async () => {
        const scheduleService = { isScheduleExistById: jest.fn().mockResolvedValue(true) };
        await runParamValidation({ id: '42' }, scheduleService);
        expect(scheduleService.isScheduleExistById).toHaveBeenCalledWith(42);
    });
});
