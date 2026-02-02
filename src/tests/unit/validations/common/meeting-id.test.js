import { jest } from '@jest/globals';
import meetingIdValidation from '../../../../middlewares/validations/common/meeting-id.js';

const runParamValidation = async (params, meetingService, options = {}) => {
    const validation = meetingIdValidation({ meetingService, ...options });
    const req = { params: { ...params } };
    const result = await validation.run(req);
    return result.errors;
};

describe('meetingIdValidation', () => {
    it('passes when meeting exists by id', async () => {
        const meetingService = { isMeetingExistByIdOrSlug: jest.fn().mockResolvedValue(true) };
        const errors = await runParamValidation({ id: 1 }, meetingService);
        expect(errors).toHaveLength(0);
        expect(meetingService.isMeetingExistByIdOrSlug).toHaveBeenCalledWith(1);
    });
    it('rejects when meeting does not exist', async () => {
        const meetingService = { isMeetingExistByIdOrSlug: jest.fn().mockResolvedValue(false) };
        const errors = await runParamValidation({ id: 999 }, meetingService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Meeting does not exist.');
    });
    it('rejects when id is missing', async () => {
        const meetingService = { isMeetingExistByIdOrSlug: jest.fn() };
        const errors = await runParamValidation({}, meetingService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes when optional and id is absent', async () => {
        const meetingService = { isMeetingExistByIdOrSlug: jest.fn() };
        const validation = meetingIdValidation({ meetingService, isRequired: false });
        const req = { params: {} };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
    });
});
