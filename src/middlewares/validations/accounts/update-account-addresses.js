import { body } from 'express-validator';
import providerAddressesPayloadValidation from '../common/provider-addresses-payload.js';

export default ({ helper }) => [
    body('addresses').exists().withMessage('Addresses are required.'),
    providerAddressesPayloadValidation({ helper, field: 'addresses' }),
];
