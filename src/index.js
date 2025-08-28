/* eslint-disable no-use-before-define */
import 'dotenv/config';
import 'express-async-errors';
import path from 'path';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import serviceContainer from './core/service-container.js';
import tasks from './tasks/index.js';
import app from './core/app.js';
import socket from './core/socket.js';

global.__dirname = path.dirname(fileURLToPath(import.meta.url));

(async () => {
    const container = await serviceContainer();

    const server = createServer(
        app({
            serviceContainer: container,
        }),
    );

    const io = socket({ server, container });

    server.listen(process.env.APP_PORT, () => {
        container.scheduler.run(
            tasks({
                logger: container.logger,
                userService: container.userService,
                pfPlanService: container.pfPlanService,
                notificationService: container.notificationService,
                miscellaneousService: container.miscellaneousService,
                database: container.database,
                storage: container.storage,
                file: container.file,
                keyManager: container.keyManager,
            }),
        );

        container.logger.info(`App is running at: ${process.env.APP_URL}`);
    });
})();
