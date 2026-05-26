import { body } from 'express-validator';

export default ({ helper, field = 'addresses' }) =>
    body(field)
        .customSanitizer((value) => helper.parseJsonValue(value))
        .isArray({ max: 20 })
        .withMessage('Addresses should be an array with a maximum of 20 items.')
        .custom((addresses) => {
            addresses.forEach((address, index) => {
                if (!helper.isPlainObject(address)) {
                    throw new Error(`Address ${index + 1} should be an object.`);
                }

                helper.validateOptionalString(address.line1, { label: 'Address line 1', maxLength: 255 });
                helper.validateOptionalString(address.line2, { label: 'Address line 2', maxLength: 255 });
                helper.validateOptionalString(address.city, { label: 'City', maxLength: 150 });
                helper.validateOptionalString(address.state, { label: 'State', maxLength: 150 });
                helper.validateOptionalString(address.postal_code, { label: 'Postal code', maxLength: 50 });
                helper.validateOptionalString(address.country, { label: 'Country', maxLength: 150 });

                const latitude = helper.parseCoordinateValue(address.latitude);
                const longitude = helper.parseCoordinateValue(address.longitude);

                if ((latitude === null) !== (longitude === null)) {
                    throw new Error(`Address ${index + 1} latitude and longitude are required together.`);
                }

                if (latitude !== null && (Number.isNaN(latitude) || latitude < -90 || latitude > 90)) {
                    throw new Error(`Address ${index + 1} latitude should be between -90 and 90.`);
                }

                if (longitude !== null && (Number.isNaN(longitude) || longitude < -180 || longitude > 180)) {
                    throw new Error(`Address ${index + 1} longitude should be between -180 and 180.`);
                }
            });

            return true;
        });
