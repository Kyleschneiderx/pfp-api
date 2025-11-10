export default class VerificationController {
    constructor({ verificationService, userService }) {
        this.verificationService = verificationService;
        this.userService = userService;
    }

    async handleVerifyTokenRoute({ res }) {
        return res.status(204).json();
    }
}
