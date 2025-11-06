import emailValidation from '../common/email.js';
import { USER_ACCOUNT_TYPE_ID } from '../../../constants/index.js';

export default ({ userService }) => [
    emailValidation()
        .exists({ values: 'falsy' })
        .withMessage('Email is required.')
        .custom(async (value, { req }) => {
            try {
                req.user = await userService.getUser({
                    email: value,
                    accountTypeId: USER_ACCOUNT_TYPE_ID,
                    include: ['user_profile'],
                });
            } catch (error) {
                throw new Error(JSON.parse(error.message));
            }

            if (!req.user) {
                throw new Error('Account does not exist.');
            }

            if (req.user.google_id || req.user.apple_id) {
                const platform = req.user.google_id ? 'Google' : 'Apple';
                throw new Error(`This account was used to login using ${platform}.`);
            }

            return true;
        }),
];
