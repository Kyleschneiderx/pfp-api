import { jest } from '@jest/globals';
import Forbidden from '../../../exceptions/forbidden.js';
import { PREMIUM_USER_TYPE_ID, ROLES } from '../../../constants/index.js';
import verifyPremiumUser from '../../../middlewares/verify-premium-user.js';

describe('verifyPremiumUser', () => {
    const next = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('calls next when user is not USER role', async () => {
        const middleware = verifyPremiumUser();
        const req = { auth: { roles: [ROLES.ADMIN], type_id: 1 } };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
    });

    it('calls next when user is USER role and type_id is PREMIUM', async () => {
        const middleware = verifyPremiumUser();
        const req = { auth: { roles: [ROLES.USER], type_id: PREMIUM_USER_TYPE_ID } };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
    });

    it('throws Forbidden when user is USER role and type_id is not PREMIUM', async () => {
        const middleware = verifyPremiumUser();
        const req = { auth: { roles: [ROLES.USER], type_id: 1 } };
        await expect(middleware(req, {}, next)).rejects.toThrow(Forbidden);
        await expect(middleware(req, {}, next)).rejects.toThrow('You cannot access this content.');
        expect(next).not.toHaveBeenCalled();
    });
});
