import { jest } from '@jest/globals';

const mockHashSync = jest.fn();
const mockGenSaltSync = jest.fn();
const mockCompareSync = jest.fn();

jest.unstable_mockModule('bcryptjs', () => ({
    __esModule: true,
    default: {
        hashSync: mockHashSync,
        genSaltSync: mockGenSaltSync,
        compareSync: mockCompareSync,
    },
}));

const { default: Password } = await import('../../../utils/password.js');

describe('Password', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('generate', () => {
        it('returns hash from bcrypt.hashSync', () => {
            mockGenSaltSync.mockReturnValue('salt123');
            mockHashSync.mockReturnValue('hashed_password');
            const result = Password.generate('plain_password');
            expect(mockGenSaltSync).toHaveBeenCalled();
            expect(mockHashSync).toHaveBeenCalledWith('plain_password', 'salt123');
            expect(result).toBe('hashed_password');
        });
    });

    describe('verify', () => {
        it('returns true when bcrypt.compareSync matches', () => {
            mockCompareSync.mockReturnValue(true);
            const result = Password.verify('plain', 'hash');
            expect(mockCompareSync).toHaveBeenCalledWith('plain', 'hash');
            expect(result).toBe(true);
        });
        it('returns false when bcrypt.compareSync does not match', () => {
            mockCompareSync.mockReturnValue(false);
            const result = Password.verify('plain', 'hash');
            expect(result).toBe(false);
        });
    });
});
