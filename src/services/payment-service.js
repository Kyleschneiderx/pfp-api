import * as exceptions from '../exceptions/index.js';

export default class PaymentService {
    constructor({ logger, database, helper, stripe }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.stripe = stripe;
    }

    /**
     * Create setup card intent
     *
     * @param {number} userId User id
     * @returns
     * @throws {InternalServerError} If failed to initiate card setup
     */
    async initiateSetupCard(userId) {
        try {
            const user = await this.database.models.Users.scope(['withProfile']).findOne({ where: { id: userId } });

            if (!user.stripe_id) {
                const customer = await this.stripe.customers.create({
                    email: user.email,
                    name: user.user_profile.name,
                });

                user.stripe_id = customer.id;
                await user.save();
            }

            const intent = await this.stripe.setupIntents.create({
                customer: user.stripe_id,
                payment_method_types: ['card'],
                usage: 'off_session',
            });

            return intent;
        } catch (error) {
            this.logger.error('Failed to initiate card setup.', error);

            throw new exceptions.InternalServerError('Failed to initiate card setup', error);
        }
    }

    /**
     * Set user's default payment method
     *
     * @param {number} userId User id
     * @param {string} paymentMethodId Stripe payment method id
     * @returns
     * @throws {InternalServerError} If failed to set default payment method
     */
    async updateDefaultSavedCard(userId, paymentMethodId) {
        try {
            const user = await this.database.models.Users.findOne({ where: { id: userId } });

            user.default_card_id = paymentMethodId;

            await user.save();

            const [, paymentMethod] = await Promise.all([
                this.stripe.customers.update(user.stripe_id, {
                    invoice_settings: {
                        default_payment_method: paymentMethodId,
                    },
                }),
                this.stripe.customers.retrievePaymentMethod(user.stripe_id, user.default_card_id),
            ]);

            const { card } = paymentMethod;

            return {
                id: paymentMethod.id,
                ...card,
            };
        } catch (error) {
            this.logger.error('Failed to set default payment method.', error);

            throw new exceptions.InternalServerError('Failed to set default payment method', error);
        }
    }

    /**
     * Get user's default card
     *
     * @param {number} userId User id
     * @returns
     * @throws {NotFound} If no record found
     * @throws {InternalServerError} If failed to get default payment method
     */
    async getDefaultSavedCard(userId) {
        try {
            const user = await this.database.models.Users.findOne({ where: { id: userId } });

            if (!user.stripe_id) throw new exceptions.NotFound('No record found');

            if (!user.default_card_id) throw new exceptions.NotFound('No record found');

            const paymentMethod = await this.stripe.customers.retrievePaymentMethod(user.stripe_id, user.default_card_id);

            const { card, billing_details } = paymentMethod;

            return {
                id: paymentMethod.id,
                ...card,
                billing_details: billing_details,
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error('Failed to get default payment method.', error);

            throw new exceptions.InternalServerError('Failed to get default payment method', error);
        }
    }

    /**
     * Get user's cards
     *
     * @param {number} userId User id
     * @returns
     * @throws {NotFound} If no record found
     * @throws {InternalServerError} If failed to get payment methods
     */
    async getCards(userId) {
        try {
            const user = await this.database.models.Users.findOne({ where: { id: userId } });

            if (!user.stripe_id) throw new exceptions.NotFound('No record found');

            const paymentMethods = await this.stripe.customers.listPaymentMethods(user.stripe_id, {
                limit: 100,
            });

            return {
                data: paymentMethods.data.map((paymentMethod) => ({
                    ...paymentMethod.card,
                    id: paymentMethod.id,
                    is_default: user.default_card_id === paymentMethod.id,
                    billing_details: paymentMethod.billing_details,
                })),
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error('Failed to get payment methods.', error);

            throw new exceptions.InternalServerError('Failed to get payment methods', error);
        }
    }

    /**
     * Get visit prices
     *
     * @returns
     */
    async getVisitPrices(filter) {
        try {
            const settings = this.helper.arrayToObject(await this.database.models.StripeSettings.findAll(), 'key', 'value');
            const prices = await this.stripe.prices.list({
                product: settings.visit_product_id,
                limit: 100,
                ...(filter?.is_free && { lookup_keys: ['free_discovery_call'] }),
            });

            const list = prices.data
                .filter((price) => price.lookup_key !== 'free_discovery_call' || filter?.is_free)
                .map((price) => ({
                    id: price.id,
                    price_cents: price.unit_amount,
                    price: price.unit_amount / 100,
                    lookup_key: price.lookup_key,
                    name: price.nickname,
                    metadata: price.metadata,
                }));

            return {
                data: list,
            };
        } catch (error) {
            this.logger.error('Failed to get visit pricing.', error);

            throw new exceptions.InternalServerError('Failed to get visit pricing', error);
        }
    }

    async isVisitPriceExist(priceId) {
        try {
            const price = await this.stripe.prices.retrieve(priceId);

            return price;
        } catch (error) {
            this.logger.error('Failed to get visit price.', error);

            throw new exceptions.InternalServerError('Failed to get visit price', error);
        }
    }

    async createCheckoutSession(data) {
        try {
            const user = await this.database.models.Users.findOne({ where: { id: data.user_id }, include: [{ association: 'user_profile' }] });

            if (!user.stripe_id) {
                const customer = await this.stripe.customers.create({
                    email: user.email,
                    name: user.user_profile.name,
                });

                user.stripe_id = customer.id;
                await user.save();
            }

            const product = await this.stripe.products.retrieve(data.product_id);

            const { metadata: productMetadata } = product;

            if (!product) {
                throw new exceptions.UnprocessableEntity('Selected product does not exist.');
            }

            const allowedCountries = ['US'];

            const metadata = {
                user_id: String(user.id),
                product_id: product.id,
            };

            const session = await this.stripe.checkout.sessions.create({
                mode: 'payment',
                customer: user.stripe_id,
                payment_method_types: ['card'],
                billing_address_collection: 'required',
                ...(Number(productMetadata?.required_shipping_address ?? 0) && {
                    shipping_address_collection: {
                        allowed_countries: allowedCountries,
                    },
                }),
                payment_intent_data: {
                    setup_future_usage: 'off_session',
                    metadata: metadata,
                    description: `Pelvic Floor Pro Package Payment - ${product.name}`,
                },
                line_items: [
                    {
                        price: product.default_price,
                        quantity: 1,
                    },
                ],
                customer_update: {
                    shipping: 'auto',
                },
                success_url: data.success_id ?? `${process.env.WEB_URL}/stripe/success?session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: data.cancel_url ?? `${process.env.WEB_URL}/stripe/cancel`,
                metadata: metadata,
            });

            return {
                id: session.id,
                url: session.url,
            };
        } catch (error) {
            if (error?.isCustom) throw error;

            this.logger.error('Failed to create checkout session.', error);

            throw new exceptions.InternalServerError('Failed to create checkout session', error);
        }
    }

    async getProducts() {
        try {
            const productList = await this.stripe.products.list({
                active: true,
                limit: 100,
                expand: ['data.default_price'],
            });

            return productList.data.filter((item) => Boolean(item.metadata?.for_checkout) && item.active);
        } catch (error) {
            if (error?.isCustom) throw error;

            this.logger.error('Failed to get products.', error);

            throw new exceptions.InternalServerError('Failed to get products', error);
        }
    }
}
