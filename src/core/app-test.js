// eslint-disable-next-line node/no-unpublished-import
import request from 'supertest';
import app from './app.js';
import serviceContainer from './service-container.js';

const container = await serviceContainer();

export const { database } = container;

export default request(
    app({
        serviceContainer: container,
    }),
);
