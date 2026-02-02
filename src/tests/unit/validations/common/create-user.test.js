import { jest } from '@jest/globals';
import createUserValidation from '../../../../middlewares/validations/common/create-user.js';

const createFileUtil = () => ({
    extractExtension: jest.fn().mockReturnValue('png'),
    isValidFileSize: jest.fn().mockReturnValue(true),
    getExtensionByMimeType: jest.fn().mockReturnValue('png'),
});

const runValidation = async (body, userService, file) => {
    const validations = createUserValidation({ userService, file: file ?? createFileUtil() });
    const req = { body: { ...body }, files: undefined };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('createUserValidation', () => {
    it('passes for valid payload without optional fields', async () => {
        const userService = { isEmailExist: jest.fn().mockResolvedValue(false) };
        const errors = await runValidation(
            {
                email: 'new@example.com',
                name: 'Test User',
            },
            userService,
        );
        expect(errors).toHaveLength(0);
    });
    it('rejects when email already exists', async () => {
        const userService = { isEmailExist: jest.fn().mockResolvedValue(true) };
        const errors = await runValidation({ email: 'existing@example.com', name: 'Test' }, userService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Email already exist.');
    });
    it('rejects when email is missing', async () => {
        const userService = { isEmailExist: jest.fn() };
        const errors = await runValidation({ name: 'Test' }, userService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when name is missing', async () => {
        const userService = { isEmailExist: jest.fn().mockResolvedValue(false) };
        const errors = await runValidation({ email: 'a@b.com' }, userService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects invalid birthdate', async () => {
        const userService = { isEmailExist: jest.fn().mockResolvedValue(false) };
        const errors = await runValidation(
            {
                email: 'a@b.com',
                name: 'Test',
                birthdate: 'invalid',
            },
            userService,
        );
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects invalid gender', async () => {
        const userService = { isEmailExist: jest.fn().mockResolvedValue(false) };
        const errors = await runValidation(
            {
                email: 'a@b.com',
                name: 'Test',
                gender: 'invalid',
            },
            userService,
        );
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes with valid gender male', async () => {
        const userService = { isEmailExist: jest.fn().mockResolvedValue(false) };
        const errors = await runValidation({ email: 'a@b.com', name: 'Test', gender: 'male' }, userService);
        expect(errors).toHaveLength(0);
    });
});
