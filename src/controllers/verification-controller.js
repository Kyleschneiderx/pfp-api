export default class VerificationController {
    constructor({ verificationService, userService, authService }) {
        this.verificationService = verificationService;
        this.userService = userService;
        this.authService = authService;
    }

    async handleSendOtpRoute({ req, res }) {
        const verificationCode = await this.verificationService.sendOtp(req.body.email);

        return res.status(200).json({
            msg: 'Successfully sent OTP to your email. Check your OTP to proceed with your action.',
            ...(process.env.APP_ENV !== 'production' && { code: verificationCode.code }),
        });
    }

    async handleVerifyOtp({ res }) {
        return res.status(204).json();
    }

    async handleVerifyTokenRoute({ res }) {
        return res.status(204).json();
    }

    async handleVerifyEmailExist({ req, res }) {
        const { email } = req.params;
        const isInvitedEmail = await this.userService.isInvitedEmail(email);

        const response = {
            invited_email: isInvitedEmail,
            invited_user_id: null,
            token: null,
        };

        if (isInvitedEmail) {
            const user = await this.userService.getUser({ email, withProfile: true });

            response.invited_user_id = user.id;

            if (user) {
                const token = this.authService.generateSession(user);

                response.token = token;
            }
        }

        return res.status(200).json(response);
    }

    async handleVerifySsoExist({ res }) {
        return res.status(204).send();
    }
}
