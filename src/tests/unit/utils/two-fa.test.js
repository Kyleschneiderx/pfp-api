import * as otpauth from 'otpauth';
import TwoFA from '../../../utils/two-fa.js';

describe('TwoFA', () => {
    describe('generateSecret', () => {
        it('returns base32 string', () => {
            const secret = TwoFA.generateSecret();
            expect(typeof secret).toBe('string');
            expect(secret.length).toBeGreaterThan(0);
            expect(secret).toMatch(/^[A-Z2-7]+=*$/);
        });
    });

    describe('generateQRCodeUri', () => {
        it('returns otpauth URI string', () => {
            const secret = TwoFA.generateSecret();
            const uri = TwoFA.generateQRCodeUri(secret, 'user@example.com');
            expect(uri).toMatch(/^otpauth:\/\//);
            expect(uri).toContain('user%40example.com');
        });
        it('uses default issuer when not provided', () => {
            const secret = TwoFA.generateSecret();
            const uri = TwoFA.generateQRCodeUri(secret, 'label');
            expect(uri).toContain('PelvicFloorPro');
        });
        it('uses custom issuer when provided', () => {
            const secret = TwoFA.generateSecret();
            const uri = TwoFA.generateQRCodeUri(secret, 'label', 'CustomApp');
            expect(uri).toContain('CustomApp');
        });
    });

    describe('generateQRCodeImage', () => {
        it('returns QR code API URL with encoded URI', () => {
            const uri = 'otpauth://totp/Test?secret=ABC';
            const url = TwoFA.generateQRCodeImage(uri);
            expect(url).toContain('https://api.qrserver.com/v1/create-qr-code/');
            expect(url).toContain(encodeURIComponent(uri));
        });
    });

    describe('verifyCode', () => {
        it('returns true for valid current code', () => {
            const secret = TwoFA.generateSecret();
            const totp = new otpauth.TOTP({
                secret: otpauth.Secret.fromBase32(secret),
                algorithm: 'SHA1',
                digits: 6,
                period: 30,
            });
            const token = totp.generate();
            expect(TwoFA.verifyCode(secret, token)).toBe(true);
        });
        it('returns false for invalid code', () => {
            const secret = TwoFA.generateSecret();
            expect(TwoFA.verifyCode(secret, '000000')).toBe(false);
        });
    });
});
