import { Server } from 'socket.io';
import chatAi from '../routes/socket/chat-ai.js';
import * as middlewares from '../middlewares/index.js';

export default ({ server, container }) => {
    try {
        const io = new Server(server, {
            cors: {
                origin: '*',
            },
        });

        io.on('new_namespace', (namespace) => {
            namespace.use(middlewares.verifyAuthSocket({ jwt: container.jwt, userService: container.userService }));
        });

        io.on('connection', (nsocket) => {
            console.log('user connected in main', nsocket.id);
        });

        chatAi({
            socket: io,
            ...container,
        });

        return io;
    } catch (error) {
        container.logger.error('Socket Unexpected error.', error);
    }
};
