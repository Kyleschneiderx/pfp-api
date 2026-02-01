import { jest } from '@jest/globals';
import userAccessUserIdValidation from '../../../../middlewares/validations/common/user-access-user-id.js';

const runValidation = async (params, auth) => {
    const validation = userAccessUserIdValidation();
    const req = { params: { ...params }, auth };
    const result = await validation.run(req);
    return result.errors;
};

describe('userAccessUserIdValidation', () => {
    it('passes when admin accesses any user', async () => {
        const errors = await runValidation({ user: 123 }, { account_type_id: 1, user_id: 456 });
        expect(errors).toHaveLength(0);
    });
    it('passes when user accesses own id', async () => {
        const errors = await runValidation({ user: 123 }, { account_type_id: 2, user_id: 123 });
        expect(errors).toHaveLength(0);
    });
    it('rejects when user accesses another user id', async () => {
        const errors = await runValidation({ user: 456 }, { account_type_id: 2, user_id: 123 });
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Invalid user.');
    });
    it('rejects when user param is missing', async () => {
        const errors = await runValidation({}, { account_type_id: 2, user_id: 123 });
        expect(errors.length).toBeGreaterThan(0);
    });
});
