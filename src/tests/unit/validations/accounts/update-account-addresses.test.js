import updateAccountAddressesValidation from '../../../../middlewares/validations/accounts/update-account-addresses.js';
import Helper from '../../../../utils/helper.js';

const runValidation = async (body) => {
    const validations = updateAccountAddressesValidation({ helper: Helper });
    const req = { body: { ...body } };
    const results = await Promise.all(validations.map((validation) => validation.run(req)));
    return { req, errors: results.flatMap((result) => result.errors) };
};

describe('updateAccountAddressesValidation', () => {
    it('passes with valid addresses payload', async () => {
        const { req, errors } = await runValidation({
            addresses: JSON.stringify([
                {
                    line1: '123 Main St',
                    city: 'Dallas',
                    state: 'TX',
                    postal_code: '75001',
                    country: 'USA',
                    latitude: 32.7767,
                    longitude: -96.797,
                },
            ]),
        });

        expect(errors).toHaveLength(0);
        expect(Array.isArray(req.body.addresses)).toBe(true);
    });

    it('rejects when addresses is not an array', async () => {
        const { errors } = await runValidation({
            addresses: JSON.stringify({ line1: '123 Main St' }),
        });

        expect(errors.some((error) => error.msg === 'Addresses should be an array with a maximum of 20 items.')).toBe(true);
    });

    it('rejects when latitude is provided without longitude', async () => {
        const { errors } = await runValidation({
            addresses: [
                {
                    line1: '123 Main St',
                    latitude: 32.7767,
                },
            ],
        });

        expect(errors.some((error) => error.msg === 'Address 1 latitude and longitude are required together.')).toBe(true);
    });
});
