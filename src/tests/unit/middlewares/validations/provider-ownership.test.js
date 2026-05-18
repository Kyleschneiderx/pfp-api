import { jest } from '@jest/globals';
import { ROLES } from '../../../../constants/index.js';

const providerOwnershipValidation = (await import('../../../../middlewares/validations/common/provider-ownership.js')).default;

describe('providerOwnershipValidation', () => {
    const resource = { provider_id: 42 };
    let load;
    let mockReq;

    beforeEach(() => {
        load = jest.fn().mockResolvedValue(resource);
        mockReq = {
            auth: { roles: [ROLES.PROVIDER], user_id: 42 },
            params: { customForm: '1' },
        };
    });

    it('passes for admin', async () => {
        mockReq.auth = { roles: [ROLES.ADMIN], user_id: 1 };
        const validator = providerOwnershipValidation({ param: 'customForm', load });
        const result = await validator.run(mockReq);
        expect(result.errors).toHaveLength(0);
    });

    it('passes when provider updates own content', async () => {
        const validator = providerOwnershipValidation({ param: 'customForm', load });
        const result = await validator.run(mockReq);
        expect(result.errors).toHaveLength(0);
        expect(load).toHaveBeenCalledWith(1, mockReq);
    });

    it('fails when provider updates another provider content', async () => {
        mockReq.auth.user_id = 99;
        const validator = providerOwnershipValidation({ param: 'customForm', load });
        const result = await validator.run(mockReq);
        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].msg).toBe('You are not authorized to perform this action.');
    });

    it('fails when provider updates public content', async () => {
        load.mockResolvedValue({ provider_id: null });
        const validator = providerOwnershipValidation({ param: 'customForm', load });
        const result = await validator.run(mockReq);
        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].msg).toBe('You are not authorized to perform this action.');
    });

    it('fails for non-provider non-admin roles', async () => {
        mockReq.auth = { roles: [ROLES.USER], user_id: 1 };
        const validator = providerOwnershipValidation({ param: 'customForm', load });
        const result = await validator.run(mockReq);
        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].msg).toBe('You are not authorized to perform this action.');
    });

    it('passes when auth is missing', async () => {
        mockReq.auth = undefined;
        const validator = providerOwnershipValidation({ param: 'customForm', load });
        const result = await validator.run(mockReq);
        expect(result.errors).toHaveLength(0);
    });
});
