import Stripe from 'stripe';
import config from '../../configs/stripe.js';

const client = new Stripe(config.secret_key);

export default client;
