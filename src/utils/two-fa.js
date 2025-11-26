import * as otpauth from 'otpauth';

export default class TwoFA {
    /** Generate a new secret */
    static generateSecret() {
        const secret = new otpauth.Secret();
        return secret.base32; // user-friendly secret for storage
    }

    /** Generate TOTP QR code URI for authenticator apps */
    static generateQRCodeUri(secretBase32, userLabel, issuer = 'PelvicFloorPro') {
        const totp = new otpauth.TOTP({
            issuer,
            label: userLabel,
            algorithm: 'SHA1',
            digits: 6,
            period: 30,
            secret: otpauth.Secret.fromBase32(secretBase32),
        });

        return totp.toString(); // URI that can be used in QR code generators
    }

    static generateQRCodeImage(uri) {
        return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(uri)}`;
    }

    /** Verify user-provided code */
    static verifyCode(secretBase32, token) {
        const totp = new otpauth.TOTP({
            secret: otpauth.Secret.fromBase32(secretBase32),
            algorithm: 'SHA1',
            digits: 6,
            period: 30,
        });

        // validate() returns a number (time step delta: 0=current, 1=next, -1=previous) when valid,
        // or null when invalid. We must check !== null because 0 is falsy but valid!
        const result = totp.validate({ token, window: 1 });

        return result !== null;
    }
}
