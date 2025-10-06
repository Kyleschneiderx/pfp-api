import { Server } from 'socket.io';
import chatAi from '../routes/socket/chat-ai.js';
import chatProvider from '../routes/socket/chat-provider.js';
import chatGroup from '../routes/socket/chat-group.js';
import meeting from '../routes/socket/meeting.js';
import * as middlewares from '../middlewares/index.js';

export default ({ server, container }) => {
    const io = new Server(server, {
        cors: {
            origin: '*',
        },
        pingInterval: 60000,
        pingTimeout: 60000,
        maxHttpBufferSize: 30e8,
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

    chatProvider({
        socket: io,
        ...container,
    });

    chatGroup({
        socket: io,
        ...container,
    });

    meeting({
        socket: io,
        ...container,
    });

    return io;
};
