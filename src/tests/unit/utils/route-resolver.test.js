import { jest } from '@jest/globals';
import RouteResolver from '../../../utils/route-resolver.js';
import * as exceptions from '../../../exceptions/index.js';

describe('RouteResolver', () => {
    let routeResolver;
    let mockResourceResolver;
    let mockController;

    beforeEach(() => {
        mockResourceResolver = {
            user: jest.fn(),
            exercise: jest.fn(),
        };
        mockController = {
            index: jest.fn(),
            show: jest.fn(),
            create: jest.fn(),
        };
        routeResolver = new RouteResolver({
            resourceResolver: mockResourceResolver,
            controller: mockController,
        });
    });

    describe('init', () => {
        it('sets resourceResolver on the class and returns the class', () => {
            const result = RouteResolver.init({ resourceResolver: mockResourceResolver });
            expect(result).toBe(RouteResolver);
            expect(RouteResolver.resourceResolver).toBe(mockResourceResolver);
        });
    });

    describe('create', () => {
        it('creates a new instance with the class resourceResolver and provided controller', () => {
            RouteResolver.init({ resourceResolver: mockResourceResolver });
            const instance = RouteResolver.create(mockController);

            expect(instance).toBeInstanceOf(RouteResolver);
            expect(instance._controller).toBe(mockController);
        });
    });

    describe('validate', () => {
        it('throws InternalServerError when schema is undefined', async () => {
            routeResolver.validate(undefined);

            const middlewares = routeResolver._middlewares;
            expect(middlewares).toHaveLength(1);

            const req = {};
            const res = {};
            const next = jest.fn();

            await expect(middlewares[0](req, res, next)).rejects.toThrow(exceptions.InternalServerError);
        });

        it('throws InternalServerError when schema is empty array', async () => {
            routeResolver.validate([]);

            const middlewares = routeResolver._middlewares;
            const req = {};
            const res = {};
            const next = jest.fn();

            await expect(middlewares[0](req, res, next)).rejects.toThrow(exceptions.InternalServerError);
        });

        it('throws BadRequest when validation has errors', async () => {
            const mockSchema = {
                run: jest.fn().mockResolvedValue({
                    errors: [{ msg: 'Field is required' }],
                }),
            };

            routeResolver.validate(mockSchema);

            const middlewares = routeResolver._middlewares;
            const req = {};
            const res = {};
            const next = jest.fn();

            await expect(middlewares[0](req, res, next)).rejects.toThrow(exceptions.BadRequest);
        });

        it('throws BadRequest with nested error when present', async () => {
            const mockSchema = {
                run: jest.fn().mockResolvedValue({
                    errors: [
                        {
                            msg: 'Parent error',
                            nestedErrors: [[{ msg: 'Nested error' }]],
                        },
                    ],
                }),
            };

            routeResolver.validate(mockSchema);

            const middlewares = routeResolver._middlewares;
            const req = {};
            const res = {};
            const next = jest.fn();

            await expect(middlewares[0](req, res, next)).rejects.toThrow(exceptions.BadRequest);
        });

        it('calls next when validation passes', async () => {
            const mockSchema = {
                run: jest.fn().mockResolvedValue({ errors: [] }),
            };

            routeResolver.validate(mockSchema);

            const middlewares = routeResolver._middlewares;
            const req = {};
            const res = {};
            const next = jest.fn();

            await middlewares[0](req, res, next);
            expect(next).toHaveBeenCalled();
        });

        it('handles array of schemas', async () => {
            const mockSchema1 = {
                run: jest.fn().mockResolvedValue({ errors: [] }),
            };
            const mockSchema2 = {
                run: jest.fn().mockResolvedValue({ errors: [] }),
            };

            routeResolver.validate([mockSchema1, mockSchema2]);

            const middlewares = routeResolver._middlewares;
            const req = {};
            const res = {};
            const next = jest.fn();

            await middlewares[0](req, res, next);

            expect(mockSchema1.run).toHaveBeenCalledWith(req);
            expect(mockSchema2.run).toHaveBeenCalledWith(req);
            expect(next).toHaveBeenCalled();
        });

        it('returns this for method chaining', () => {
            const mockSchema = { run: jest.fn().mockResolvedValue({ errors: [] }) };
            const result = routeResolver.validate(mockSchema);
            expect(result).toBe(routeResolver);
        });
    });

    describe('middleware', () => {
        it('adds single middleware to the chain', () => {
            const mockMiddleware = jest.fn();
            routeResolver.middleware(mockMiddleware);

            expect(routeResolver._middlewares).toContain(mockMiddleware);
        });

        it('adds array of middlewares to the chain', () => {
            const mockMiddleware1 = jest.fn();
            const mockMiddleware2 = jest.fn();
            routeResolver.middleware([mockMiddleware1, mockMiddleware2]);

            expect(routeResolver._middlewares).toContain(mockMiddleware1);
            expect(routeResolver._middlewares).toContain(mockMiddleware2);
        });

        it('returns this for method chaining', () => {
            const mockMiddleware = jest.fn();
            const result = routeResolver.middleware(mockMiddleware);
            expect(result).toBe(routeResolver);
        });
    });

    describe('resolve', () => {
        it('returns array of middlewares with resource resolver, custom middlewares, and controller handler', () => {
            const customMiddleware = jest.fn();
            routeResolver.middleware(customMiddleware);

            const resolved = routeResolver.resolve('index');

            expect(resolved).toHaveLength(3);
            expect(typeof resolved[0]).toBe('function');
            expect(resolved[1]).toBe(customMiddleware);
            expect(typeof resolved[2]).toBe('function');
        });

        it('clears middlewares after resolve', () => {
            routeResolver.middleware(jest.fn());
            routeResolver.resolve('index');

            expect(routeResolver._middlewares).toHaveLength(0);
        });

        it('first middleware resolves resources from params', async () => {
            mockResourceResolver.user.mockResolvedValue(['user', { id: 1 }]);

            const resolved = routeResolver.resolve('index');
            const req = { params: { user: 1 } };
            const res = {};
            const next = jest.fn();

            await resolved[0](req, res, next);

            expect(mockResourceResolver.user).toHaveBeenCalledWith(req);
            expect(next).toHaveBeenCalled();
        });

        it('last middleware calls controller method with resources', async () => {
            mockResourceResolver.user.mockResolvedValue(['user', { id: 1, name: 'Test' }]);

            const resolved = routeResolver.resolve('index');
            const req = { params: { user: 1 } };
            const res = { json: jest.fn() };
            const next = jest.fn();

            await resolved[0](req, res, next);

            mockController.index.mockResolvedValue({ success: true });
            await resolved[resolved.length - 1](req, res, next);

            expect(mockController.index).toHaveBeenCalledWith(
                expect.objectContaining({
                    req,
                    res,
                    next,
                    user: { id: 1, name: 'Test' },
                }),
            );
        });

        it('last middleware catches errors and passes to next', async () => {
            const error = new Error('Controller error');
            mockController.index.mockRejectedValue(error);

            const resolved = routeResolver.resolve('index');
            const req = { params: {} };
            const res = {};
            const next = jest.fn();

            await resolved[0](req, res, next);

            await resolved[resolved.length - 1](req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });
});
