import { jest } from '@jest/globals';
import errorHandler from '../../../middlewares/error-handler.js';

describe('errorHandler', () => {
    const mockLogger = { error: jest.fn() };
    const middleware = errorHandler({ logger: mockLogger });

    const mockReq = {};
    const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
    };
    const mockNext = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('returns statusCode from custom error', () => {
        const err = new Error('Custom');
        err.statusCode = 404;
        err.isCustom = true;
        middleware(err, mockReq, mockRes, mockNext);
        expect(mockRes.status).toHaveBeenCalledWith(404);
    });

    it('returns 500 for non-custom errors', () => {
        const err = new Error('Internal');
        err.isCustom = false;
        middleware(err, mockReq, mockRes, mockNext);
        expect(mockRes.status).toHaveBeenCalledWith(500);
    });

    it('masks message for non-custom errors', () => {
        const err = new Error('Internal');
        err.isCustom = false;
        middleware(err, mockReq, mockRes, mockNext);
        expect(mockRes.json).toHaveBeenCalledWith(
            expect.objectContaining({
                error: [{ msg: 'An error occured. Please try again later.' }],
            }),
        );
    });

    it('masks message when isCustom is undefined', () => {
        const err = new Error('Raw error');
        middleware(err, mockReq, mockRes, mockNext);
        expect(mockLogger.error).toHaveBeenCalled();
        expect(mockRes.json).toHaveBeenCalledWith(
            expect.objectContaining({
                error: [{ msg: 'An error occured. Please try again later.' }],
            }),
        );
    });
});
