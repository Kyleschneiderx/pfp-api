import twilio from 'twilio';
import config from '../../configs/twilio.js';

const client = twilio(config.account_sid, config.auth_token);

export default client;
