export default class BaseController {
    namespace = 'main';

    socket = null;

    clients = new Map();

    constructor({ logger }) {
        this.logger = logger;
    }

    errMsg(message) {
        try {
            message = JSON.parse(message);
        } catch (error) {
            /** empty */
        }
        return { error: typeof message === 'string' ? [{ msg: message }] : [message] };
    }

    async handleOnConnect(socket) {
        const user = await this.userService.getUser({ userId: socket.auth.user_id, include: ['user_profile'] });

        if (!this.clients.has(user.id)) {
            this.clients.set(user.id, new Map());
        }

        if (!this.clients.get(user.id).has(socket.id)) {
            this.clients.get(user.id).set(socket.id, socket);
        }

        this.clients.get(user.id).set('account', user);

        this.logger.info(`Socket [${this.namespace}] ${socket?.id} [${user.email}] connected`);
    }

    handleOnDisconnect(socket) {
        this.logger.info(`Socket [${this.namespace}] ${socket?.id} disconnected`);

        const user = socket.auth;

        if (this.clients.has(user?.user_id) && this.clients.get(user?.user_id).has(socket.id)) {
            this.clients.get(user.user_id).delete(socket.id);
        }

        if (this.clients.get(user?.user_id).size <= 1) {
            this.clients.delete(user.user_id);
        }
    }

    handleOnConnectError(socket, error) {
        this.logger.info(`Socket [${this.namespace}] connection error ${error?.message}`);
    }

    handleOnError(socket, error) {
        this.logger.info(`Socket [${this.namespace}] event error ${error}`);
    }
}
