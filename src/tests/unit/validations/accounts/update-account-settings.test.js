import updateAccountSettingsValidation from '../../../../middlewares/validations/accounts/update-account-settings.js';
import Helper from '../../../../utils/helper.js';

const runValidation = async (body) => {
    const validations = updateAccountSettingsValidation({ helper: Helper });
    const req = { body: { ...body } };
    const results = await Promise.all(validations.map((validation) => validation.run(req)));
    return { req, errors: results.flatMap((result) => result.errors) };
};

describe('updateAccountSettingsValidation', () => {
    it('passes with a valid settings payload', async () => {
        const { req, errors } = await runValidation({
            settings: JSON.stringify({
                in_person_visit: true,
            }),
        });

        expect(errors).toHaveLength(0);
        expect(req.body.settings).toEqual({ in_person_visit: true });
    });

    it('rejects non-object settings payloads', async () => {
        const { errors } = await runValidation({
            settings: JSON.stringify(['invalid']),
        });

        expect(errors.some((error) => error.msg === 'Settings should be an object.')).toBe(true);
    });

    it('rejects invalid in_person_visit values', async () => {
        const { errors } = await runValidation({
            settings: {
                in_person_visit: 'maybe',
            },
        });

        expect(errors.some((error) => error.msg === 'In-person visit should be boolean.')).toBe(true);
    });
});
