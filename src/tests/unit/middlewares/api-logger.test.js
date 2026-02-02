import { jest } from '@jest/globals';
import apiLoggerMiddleware from '../../../middlewares/api-logger.js';

describe('apiLoggerMiddleware', () => {
    let apiLogger;
    let loggerService;
    let middleware;
    let req;
    let res;
    let next;

    beforeEach(() => {
        jest.clearAllMocks();
        apiLogger = { info: jest.fn() };
        loggerService = { logApiRequest: jest.fn().mockResolvedValue(undefined) };
        middleware = apiLoggerMiddleware({
            apiLogger,
            loggerService,
        });
        req = {
            originalUrl: '/api/v1/test',
            method: 'GET',
            headers: {},
            query: {},
            body: {},
            params: {},
            files: undefined,
        };
        res = {
            getHeaders: jest.fn().mockReturnValue({ 'content-type': 'application/json' }),
            statusCode: 200,
            send: jest.fn(),
            on: jest.fn(),
        };
        next = jest.fn();
    });

    it('calls next immediately', async () => {
        await middleware(req, res, next);
        expect(next).toHaveBeenCalled();
    });

    it('wraps res.send and captures response body', async () => {
        await middleware(req, res, next);
        const finishCb = res.on.mock.calls.find((c) => c[0] === 'finish')?.[1];
        expect(finishCb).toBeDefined();

        res.send('{"ok":true}');
        expect(res.contentBody).toBe('{"ok":true}');
        expect(res.send).toHaveBeenCalledWith('{"ok":true}');
    });

    it('on finish calls loggerService.logApiRequest and apiLogger.info when both provided', async () => {
        await middleware(req, res, next);
        const finishCb = res.on.mock.calls.find((c) => c[0] === 'finish')?.[1];
        res.contentBody = 'response';
        res.statusCode = 201;
        await finishCb();
        expect(loggerService.logApiRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                endpoint: '/api/v1/test',
                method: 'GET',
                response: 'response',
                status_code: 201,
            }),
        );
        expect(loggerService.logApiRequest.mock.calls[0][0]).toHaveProperty('ip');
        expect(apiLogger.info).toHaveBeenCalledWith(
            expect.objectContaining({
                endpoint: '/api/v1/test',
                status_code: 201,
            }),
        );
    });

    it('strips file data from req.files when building log', async () => {
        req.files = { photo: { name: 'x.jpg', data: Buffer.from('binary'), size: 100 } };
        await middleware(req, res, next);
        const finishCb = res.on.mock.calls.find((c) => c[0] === 'finish')?.[1];
        res.contentBody = null;
        await finishCb();
        const logArg = loggerService.logApiRequest.mock.calls[0][0];
        const request = JSON.parse(logArg.request);
        expect(request.files.photo).toEqual({ name: 'x.jpg', size: 100 });
        expect(request.files.photo.data).toBeUndefined();
    });

    it('does not call loggerService when loggerService is undefined', async () => {
        middleware = apiLoggerMiddleware({
            apiLogger,
            loggerService: undefined,
        });
        await middleware(req, res, next);
        const finishCb = res.on.mock.calls.find((c) => c[0] === 'finish')?.[1];
        await finishCb();
        expect(loggerService.logApiRequest).not.toHaveBeenCalled();
        expect(apiLogger.info).toHaveBeenCalled();
    });

    it('does not call apiLogger when apiLogger is undefined', async () => {
        middleware = apiLoggerMiddleware({
            apiLogger: undefined,
            loggerService,
        });
        await middleware(req, res, next);
        const finishCb = res.on.mock.calls.find((c) => c[0] === 'finish')?.[1];
        await finishCb();
        expect(loggerService.logApiRequest).toHaveBeenCalled();
        expect(apiLogger.info).not.toHaveBeenCalled();
    });
});
