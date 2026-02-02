import { jest } from '@jest/globals';
import statusValidation from '../../../../middlewares/validations/common/status.js';

const runValidation = async (body, selectionService, options = {}) => {
    const validation = statusValidation({ selectionService, ...options });
    const req = { body: { ...body } };
    const result = await validation.run(req);
    return result.errors;
};

describe('statusValidation', () => {
    it('passes when status exists', async () => {
        const selectionService = {
            isStatusExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation({ status_id: 1 }, selectionService);
        expect(errors).toHaveLength(0);
        expect(selectionService.isStatusExistById).toHaveBeenCalledWith(1);
    });
    it('rejects when status does not exist', async () => {
        const selectionService = {
            isStatusExistById: jest.fn().mockResolvedValue(false),
        };
        const errors = await runValidation({ status_id: 999 }, selectionService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Status does not exist.');
    });
    it('rejects when status_id is missing (required)', async () => {
        const selectionService = { isStatusExistById: jest.fn() };
        const errors = await runValidation({}, selectionService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when status not in allowedStatuses', async () => {
        const selectionService = {
            isStatusExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation(
            { status_id: 3 },
            selectionService,
            { allowedStatuses: [1, 2] },
        );
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Invalid status.');
    });
    it('passes when status in allowedStatuses', async () => {
        const selectionService = {
            isStatusExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation(
            { status_id: 1 },
            selectionService,
            { allowedStatuses: [1, 2] },
        );
        expect(errors).toHaveLength(0);
    });
    it('accepts single allowedStatus as number', async () => {
        const selectionService = {
            isStatusExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation(
            { status_id: 5 },
            selectionService,
            { allowedStatuses: 5 },
        );
        expect(errors).toHaveLength(0);
    });
    it('passes when optional and status_id is absent', async () => {
        const selectionService = { isStatusExistById: jest.fn() };
        const errors = await runValidation({}, selectionService, { isRequired: false });
        expect(errors).toHaveLength(0);
    });
});
