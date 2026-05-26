import { body } from 'express-validator';
import providerSettingsPayloadValidation from '../common/provider-settings-payload.js';

export default ({ helper }) => [
    body('settings').exists().withMessage('Settings are required.'),
    providerSettingsPayloadValidation({ helper, field: 'settings' }),
];
