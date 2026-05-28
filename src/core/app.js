import 'express-async-errors';
import cors from 'cors';
import helmet from 'helmet';
import fileUpload from 'express-fileupload';
import express from 'express';
import compression from 'compression';
import errorHandler from '../middlewares/error-handler.js';
import apiRoute from '../routes/api.js';
import webhookRoute from '../routes/webhook.js';
import callbacksRoute from '../routes/callbacks.js';
import opengraphRoute from '../routes/opengraph.js';

export default ({ serviceContainer }) => {
    const app = express();

    app.set('trust proxy', 1);

    app.use(
        cors({
            origin: true,
            methods: ['GET', 'POST', 'PUT', 'DELETE'],
            optionsSuccessStatus: 200,
        }),
    );

    app.disable('x-powered-by');

    app.use(
        helmet({
            ...(process.env.APP_ENV !== 'production'
                ? {
                      strictTransportSecurity: false,
                      contentSecurityPolicy: false,
                  }
                : {}),
            crossOriginResourcePolicy: {
                policy: 'cross-origin',
            },
        }),
    );

    app.use(compression());

    app.use(
        fileUpload({
            limits: { fieldSize: 15 * 1024 * 1024 },
        }),
    );

    app.use('/webhook/stripe', express.raw({ type: 'application/json' }));

    app.use(
        express.json({
            limit: '15mb',
        }),
    );

    app.use(
        express.urlencoded({
            extended: true,
            limit: '15mb',
        }),
    );

    app.use('/webhook', webhookRoute(serviceContainer));

    app.use('/callbacks', callbacksRoute(serviceContainer));

    app.use('/opengraph', opengraphRoute(serviceContainer));

    app.use('/api', apiRoute(serviceContainer));

    app.use(errorHandler({ logger: serviceContainer.logger }));

    app.get('/chat-demo', (req, res) => {
        const contents = fs.readFileSync('./src/templates/chat-demo.html', { encoding: 'utf8' });

        res.send(contents);
    });

    app.get('/', (req, res) => {
        res.send('Hello');
    });

    return app;
};
