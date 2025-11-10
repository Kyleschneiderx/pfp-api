export default class VerificationController {
    constructor({ verificationService, userService }) {
        this.verificationService = verificationService;
        this.userService = userService;
    }

    async handleSendOtpRoute({ req, res }) {
        const verificationCode = await this.verificationService.sendOtp(req.body.email);

        return res.status(200).json({
            msg: 'Successfully sent OTP to your email. Check your OTP to proceed with your action.',
            ...(process.env.APP_ENV !== 'production' && { code: verificationCode.code }),
        });
    }

    async handleVerifyOtp({ res }) {
        await this.verificationService.verifyAccount(req.auth.user_id, req.body.email);
        return res.status(204).json();
    }

    async handleVerifyTokenRoute({ res }) {
        return res.status(204).json();
    }

    async handleVerifyEmailExist({ res }) {
        return res.status(204).send();
    }

    async handleVerifySsoExist({ res }) {
        return res.status(204).send();
    }
}
