import { jest } from '@jest/globals';
import Forbidden from '../../../exceptions/forbidden.js';
import { ROLES } from '../../../constants/index.js';
import verifyUser from '../../../middlewares/verify-user.js';

describe('verifyUser', () => {
    const next = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('calls next when user has USER role', async () => {
        const middleware = verifyUser();
        const req = { auth: { roles: [ROLES.USER] } };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
    });

    it('throws Forbidden when user does not have USER role', async () => {
        const middleware = verifyUser();
        const req = { auth: { roles: [ROLES.ADMIN] } };
        await expect(middleware(req, {}, next)).rejects.toThrow(Forbidden);
        await expect(middleware(req, {}, next)).rejects.toThrow('You are not authorized to perform this action.');
        expect(next).not.toHaveBeenCalled();
    });

    it('calls next when roles include both USER and other', async () => {
        const middleware = verifyUser();
        const req = { auth: { roles: [ROLES.ADMIN, ROLES.USER] } };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
    });
});
