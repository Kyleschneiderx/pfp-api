import { jest } from '@jest/globals';
import mockStripe from '../mocks/stripe.js';
import mockS3Client, { mockS3, mockS3PreSigner } from '../mocks/aws-s3.js';
import mockAwsStorage from '../mocks/aws-storage.js';
import mockTwilio from '../mocks/twilio.js';
import mockFirebase from '../mocks/firebase.js';
import mockOpenAI from '../mocks/openai.js';
import mockNodemailer from '../mocks/nodemailer.js';

export const setupMocks = () => {
    jest.mock('../../common/stripe/index.js', () => ({
        __esModule: true,
        default: mockStripe,
    }));

    jest.mock('../../common/aws-s3/index.js', () => ({
        __esModule: true,
        default: mockS3Client,
        s3: mockS3,
        s3PreSigner: mockS3PreSigner,
    }));

    jest.mock('../../common/aws-storage/index.js', () => ({
        __esModule: true,
        default: mockAwsStorage,
    }));

    jest.mock('../../common/twilio/index.js', () => ({
        __esModule: true,
        default: mockTwilio,
    }));

    jest.mock('../../common/firebase/index.js', () => ({
        __esModule: true,
        default: mockFirebase,
    }));

    jest.mock('../../common/openai/index.js', () => ({
        __esModule: true,
        default: mockOpenAI,
    }));

    jest.mock('nodemailer', () => ({
        __esModule: true,
        default: mockNodemailer,
    }));
};

export const getAdminToken = async (app) => {
    const loginRes = await app.post('/api/admin/auths/login').send({
        email: 'admin@lakecitypt.com',
        password: 'password1W!',
    });

    if (loginRes.statusCode === 200 && loginRes.body.token) {
        return loginRes.body.token.access;
    }

    throw new Error('Failed to get admin token');
};
