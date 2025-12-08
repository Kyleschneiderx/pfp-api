import { body, check } from 'express-validator';
import * as constants from '../../../constants/index.js';

export default ({ userService, password, authService }) => [
    body('email')
        .trim()
        .if(body('google_token').not().exists({ values: 'falsy' }))
        .if(body('apple_token').not().exists({ values: 'falsy' }))
        .exists({ values: 'falsy' })
        .withMessage('Email is required.')
        .isString()
        .withMessage('Email should be string.')
        .isEmail()
        .withMessage('Invalid email.')
        .isLength({ max: 150 })
        .withMessage('Email should not exceed 150 characters.')
        .customSanitizer(async (value, { req }) => {
            req.user = await userService.getUser({
                email: value,
                accountTypeId: constants.ADMIN_ACCOUNT_TYPE_ID,
                include: ['user_profile'],
            });

            return value;
        })
        .custom(async (value, { req }) => {
            if (!req.user) {
                throw new Error('Incorrect email or password.');
            }

            return true;
        }),
    body('password')
        .trim()
        .if(body('google_token').not().exists({ values: 'falsy' }))
        .if(body('apple_token').not().exists({ values: 'falsy' }))
        .exists({ values: 'falsy' })
        .withMessage('Password is required.')
        .isString()
        .withMessage('Password should be string.')
        .custom(async (value, { req }) => {
            if (req.user.google_id || req.user.apple_id) {
                const platform = req.user.google_id ? 'Google' : 'Apple';
                throw new Error(`This account was used to login using ${platform}.`);
            }

            if (!req.user.password) {
                throw new Error('No password set for this account.');
            }

            if (!password.verify(value, req.user.password)) {
                throw new Error('Incorrect email or password.');
            }

            return true;
        }),
    check('twofa_code')
        .if(check('twofa_code').exists({ values: 'falsy' }))
        .if(check('twofa_code').custom((value, { req }) => req.user.twofa_secret))
        .trim()
        .exists({ values: 'falsy' })
        .withMessage('Two-factor authentication code is required.')
        .isString()
        .withMessage('Two-factor authentication code should be string.')
        .isLength({ min: 6, max: 6 })
        .withMessage('Two-factor authentication code should be 6 digits.')
        .custom(async (value, { req }) => {
            if (!(process.env.APP_ENV === 'production' || process.env.APP_ENV === 'testing')) return true;

            if (!req.user.twofa_secret) {
                throw new Error('Two-factor authentication is not enabled for this account.');
            }

            const isVerified = await authService.verifyTwoFactorAuthentication(req.user, value);
            if (!isVerified) {
                throw new Error('Invalid two-factor authentication code.');
            }

            return true;
        }),
];
