import { jest } from '@jest/globals';
import resolveRoute from '../../../middlewares/resolve-route.js';

describe('resolveRoute', () => {
    let resourceResolver;
    let method;
    let req;
    let res;
    let next;

    beforeEach(() => {
        resourceResolver = {
            user: jest.fn(),
            education: jest.fn(),
        };
        method = jest.fn();
        req = { params: {} };
        res = {};
        next = jest.fn();
    });

    it('resolves each field via resourceResolver and calls method with merged resources', async () => {
        resourceResolver.user.mockResolvedValue(['user', { id: 1, name: 'Alice' }]);
        resourceResolver.education.mockResolvedValue(['education', { id: 10, title: 'Intro' }]);
        method.mockResolvedValue(undefined);

        const middleware = resolveRoute(resourceResolver, method, 'user', 'education');
        await middleware(req, res, next);

        expect(resourceResolver.user).toHaveBeenCalledWith(req);
        expect(resourceResolver.education).toHaveBeenCalledWith(req);
        expect(method).toHaveBeenCalledWith({
            req,
            res,
            next,
            user: { id: 1, name: 'Alice' },
            education: { id: 10, title: 'Intro' },
        });
    });

    it('calls next with error when method throws', async () => {
        resourceResolver.user.mockResolvedValue(['user', { id: 1 }]);
        const error = new Error('Controller error');
        method.mockRejectedValue(error);

        const middleware = resolveRoute(resourceResolver, method, 'user');
        await middleware(req, res, next);

        expect(next).toHaveBeenCalledWith(error);
    });

    it('calls method with empty object when fields is empty', async () => {
        method.mockResolvedValue(undefined);

        const middleware = resolveRoute(resourceResolver, method);
        await middleware(req, res, next);

        expect(method).toHaveBeenCalledWith(expect.objectContaining({ req, res, next }));
        expect(Object.keys(method.mock.calls[0][0]).sort()).toEqual(['next', 'req', 'res']);
    });

    it('calls method with single resource when one field given', async () => {
        resourceResolver.user.mockResolvedValue(['user', { id: 42 }]);
        method.mockResolvedValue(undefined);

        const middleware = resolveRoute(resourceResolver, method, 'user');
        await middleware(req, res, next);

        expect(method).toHaveBeenCalledWith({
            req,
            res,
            next,
            user: { id: 42 },
        });
    });
});
