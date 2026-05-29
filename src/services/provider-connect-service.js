import * as exceptions from '../exceptions/index.js';

export default class ProviderConnectService {
    constructor({ logger, database, helper, stripe }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.stripe = stripe;
    }

    /**
     * Map a Stripe Express account onto the status shape returned to the client.
     *
     * @param {object} account Stripe Account object
     * @returns {{ account_id: string, charges_enabled: boolean, payouts_enabled: boolean, onboarding_completed: boolean, requirements_due: string[] }}
     */
    _toStatus(account) {
        const requirementsDue = account.requirements?.currently_due ?? [];

        return {
            account_id: account.id,
            charges_enabled: Boolean(account.charges_enabled),
            payouts_enabled: Boolean(account.payouts_enabled),
            onboarding_completed: Boolean(account.details_submitted),
            requirements_due: requirementsDue,
        };
    }

    /**
     * Persist the cached Connect status columns on the provider's user record.
     *
     * @param {Users} user User model instance
     * @param {object} account Stripe Account object
     * @returns {Promise<void>}
     */
    async _syncUserFromAccount(user, account) {
        user.stripe_account_id = account.id;
        user.stripe_charges_enabled = Boolean(account.charges_enabled);
        user.stripe_payouts_enabled = Boolean(account.payouts_enabled);
        user.stripe_requirements = account.requirements ?? null;

        if (account.details_submitted && !user.stripe_onboarded_at) {
            user.stripe_onboarded_at = new Date();
        }

        await user.save();
    }

    /**
     * Create (or return the existing) Stripe Express connected account for a provider.
     *
     * @param {number} userId Provider user id
     * @returns {Promise<object>} Connect account status
     * @throws {InternalServerError} If failed to create the connected account
     */
    async createAccount(userId) {
        try {
            const user = await this.database.models.Users.scope(['withProfile']).findOne({ where: { id: userId } });

            if (user.stripe_account_id) {
                const existing = await this.stripe.accounts.retrieve(user.stripe_account_id);

                await this._syncUserFromAccount(user, existing);

                return this._toStatus(existing);
            }

            const account = await this.stripe.accounts.create({
                type: 'express',
                email: user.email,
                business_type: 'individual',
                capabilities: {
                    transfers: { requested: true },
                    card_payments: { requested: true },
                },
                business_profile: {
                    name: user.user_profile?.name,
                },
                metadata: {
                    user_id: String(user.id),
                },
            });

            await this._syncUserFromAccount(user, account);

            return this._toStatus(account);
        } catch (error) {
            this.logger.error('Failed to create connected account.', error);

            throw new exceptions.InternalServerError('Failed to create connected account', error);
        }
    }

    /**
     * Create a hosted onboarding Account Link for the provider to complete enrollment.
     *
     * @param {number} userId Provider user id
     * @param {object} [data] Optional override URLs
     * @param {string} [data.return_url] URL Stripe redirects to when onboarding finishes
     * @param {string} [data.refresh_url] URL Stripe redirects to if the link expires
     * @returns {Promise<{ url: string, expires_at: number }>}
     * @throws {UnprocessableEntity} If the provider has no connected account yet
     * @throws {InternalServerError} If failed to create the onboarding link
     */
    async createOnboardingLink(userId, data = {}) {
        try {
            const user = await this.database.models.Users.findOne({ where: { id: userId } });

            if (!user.stripe_account_id) {
                throw new exceptions.UnprocessableEntity('Create a connected account before requesting an onboarding link.');
            }

            const accountLink = await this.stripe.accountLinks.create({
                account: user.stripe_account_id,
                type: 'account_onboarding',
                return_url: data.return_url ?? `${process.env.WEB_URL}/provider/payments/onboarding/complete`,
                refresh_url: data.refresh_url ?? `${process.env.WEB_URL}/provider/payments/onboarding/refresh`,
            });

            return {
                url: accountLink.url,
                expires_at: accountLink.expires_at,
            };
        } catch (error) {
            if (error?.isCustom) throw error;

            this.logger.error('Failed to create onboarding link.', error);

            throw new exceptions.InternalServerError('Failed to create onboarding link', error);
        }
    }

    /**
     * Fetch the provider's current Connect status from Stripe and refresh the cached columns.
     *
     * @param {number} userId Provider user id
     * @returns {Promise<object>} Connect account status
     * @throws {NotFound} If the provider has no connected account yet
     * @throws {InternalServerError} If failed to retrieve the connected account
     */
    async getAccountStatus(userId) {
        try {
            const user = await this.database.models.Users.findOne({ where: { id: userId } });

            if (!user.stripe_account_id) throw new exceptions.NotFound('No connected account found');

            const account = await this.stripe.accounts.retrieve(user.stripe_account_id);

            await this._syncUserFromAccount(user, account);

            return this._toStatus(account);
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error('Failed to get connected account status.', error);

            throw new exceptions.InternalServerError('Failed to get connected account status', error);
        }
    }

    /**
     * Create a single-use login link to the provider's Stripe Express dashboard.
     *
     * @param {number} userId Provider user id
     * @returns {Promise<{ url: string }>}
     * @throws {UnprocessableEntity} If the provider has not finished onboarding
     * @throws {InternalServerError} If failed to create the dashboard link
     */
    async createDashboardLink(userId) {
        try {
            const user = await this.database.models.Users.findOne({ where: { id: userId } });

            if (!user.stripe_account_id) {
                throw new exceptions.UnprocessableEntity('Create a connected account before accessing the dashboard.');
            }

            const loginLink = await this.stripe.accounts.createLoginLink(user.stripe_account_id);

            return { url: loginLink.url };
        } catch (error) {
            if (error?.isCustom) throw error;

            this.logger.error('Failed to create dashboard login link.', error);

            throw new exceptions.InternalServerError('Failed to create dashboard login link', error);
        }
    }

    /**
     * Reconcile cached Connect columns from an `account.updated` webhook event.
     *
     * @param {object} account Stripe Account object from the webhook payload
     * @returns {Promise<void>}
     */
    async syncAccountFromWebhook(account) {
        const user = await this.database.models.Users.findOne({ where: { stripe_account_id: account.id } });

        if (!user) {
            this.logger.warn(`Received account.updated for unknown connected account ${account.id}.`);
            return;
        }

        await this._syncUserFromAccount(user, account);
    }
}
