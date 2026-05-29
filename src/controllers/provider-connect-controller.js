export default class ProviderConnectController {
    constructor({ providerConnectService }) {
        this.providerConnectService = providerConnectService;
    }

    async handleCreateAccountRoute({ req, res }) {
        const account = await this.providerConnectService.createAccount(req.auth.user_id);

        return res.status(201).json(account);
    }

    async handleGetAccountRoute({ req, res }) {
        const account = await this.providerConnectService.getAccountStatus(req.auth.user_id);

        return res.json(account);
    }

    async handleOnboardingLinkRoute({ req, res }) {
        const link = await this.providerConnectService.createOnboardingLink(req.auth.user_id, {
            return_url: req.body.return_url,
            refresh_url: req.body.refresh_url,
        });

        return res.status(201).json(link);
    }

    async handleDashboardLinkRoute({ req, res }) {
        const link = await this.providerConnectService.createDashboardLink(req.auth.user_id);

        return res.status(201).json(link);
    }
}
