import { jest } from '@jest/globals';
import Forbidden from '../../../exceptions/forbidden.js';
import { ROLES } from '../../../constants/index.js';
import verifyAdmin from '../../../middlewares/verify-admin.js';

describe('verifyAdmin', () => {
    const next = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('calls next when user has admin role', async () => {
        const middleware = verifyAdmin();
        const req = { auth: { roles: [ROLES.ADMIN] } };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
    });

    it('calls next when user has provider role', async () => {
        const middleware = verifyAdmin();
        const req = { auth: { roles: [ROLES.PROVIDER] } };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
    });

    it('throws Forbidden when user has no allowed role', async () => {
        const middleware = verifyAdmin();
        const req = { auth: { roles: [ROLES.USER] } };
        await expect(middleware(req, {}, next)).rejects.toThrow(Forbidden);
        await expect(middleware(req, {}, next)).rejects.toThrow('You are not authorized to perform this action.');
        expect(next).not.toHaveBeenCalled();
    });

    it('calls next when custom roles include user role', async () => {
        const middleware = verifyAdmin([ROLES.USER]);
        const req = { auth: { roles: [ROLES.USER] } };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
    });
});
