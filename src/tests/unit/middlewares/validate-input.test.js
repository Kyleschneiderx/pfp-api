import { jest } from '@jest/globals';
import validateInput from '../../../middlewares/validate-input.js';
import * as exceptions from '../../../exceptions/index.js';

describe('validateInput', () => {
    const mockReq = { body: {}, params: {}, query: {} };
    const mockRes = {};
    const mockNext = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('throws InternalServerError when validations undefined', async () => {
        const middleware = validateInput(undefined);
        await expect(middleware(mockReq, mockRes, mockNext)).rejects.toThrow(exceptions.InternalServerError);
        expect(mockNext).not.toHaveBeenCalled();
    });

    it('throws InternalServerError when validations empty array', async () => {
        const middleware = validateInput([]);
        await expect(middleware(mockReq, mockRes, mockNext)).rejects.toThrow(exceptions.InternalServerError);
        expect(mockNext).not.toHaveBeenCalled();
    });

    it('calls next when validation passes', async () => {
        const passingValidation = {
            run: jest.fn().mockResolvedValue({ errors: [] }),
        };
        const middleware = validateInput([passingValidation]);
        await middleware(mockReq, mockRes, mockNext);
        expect(mockNext).toHaveBeenCalledWith();
    });

    it('throws BadRequest when validation fails', async () => {
        const failingValidation = {
            run: jest.fn().mockResolvedValue({ errors: [{ msg: 'Invalid' }] }),
        };
        const middleware = validateInput([failingValidation]);
        await expect(middleware(mockReq, mockRes, mockNext)).rejects.toThrow(exceptions.BadRequest);
        expect(mockNext).not.toHaveBeenCalled();
    });

    it('throws BadRequest with nestedErrors when present', async () => {
        const failingValidation = {
            run: jest.fn().mockResolvedValue({
                errors: [
                    {
                        msg: 'Parent',
                        nestedErrors: [['Nested error message']],
                    },
                ],
            }),
        };
        const middleware = validateInput([failingValidation]);
        await expect(middleware(mockReq, mockRes, mockNext)).rejects.toThrow(exceptions.BadRequest);
    });
});
