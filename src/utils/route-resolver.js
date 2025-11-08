import * as exceptions from '../exceptions/index.js';

export default class RouteResolver {
    constructor({ resourceResolver, controller }) {
        this.resourceResolver = resourceResolver;
        this._controller = controller;
        this._middlewares = [];
        this._resources = {};
    }

    static init({ resourceResolver }) {
        this.resourceResolver = resourceResolver;

        return this;
    }

    static create(controller) {
        return new this({ resourceResolver: this.resourceResolver, controller });
    }

    validate(schema) {
        this._middlewares = [
            ...this._middlewares,
            async (req, _, next) => {
                if (schema === undefined || schema.length === 0) throw new exceptions.InternalServerError('No validations rules passed');

                // eslint-disable-next-line no-restricted-syntax
                for (const validation of [...(Array.isArray(schema) ? schema : [schema])]) {
                    // eslint-disable-next-line no-await-in-loop
                    const result = await validation.run(req);

                    if (result.errors.length) {
                        if (result.errors[0].nestedErrors !== undefined && result.errors[0].nestedErrors.length !== 0) {
                            throw new exceptions.BadRequest(result.errors[0].nestedErrors[0][0]);
                        }
                        throw new exceptions.BadRequest(result.errors[0]);
                    }
                }

                return next();
            },
        ];

        return this;
    }

    middleware(callbacks) {
        this._middlewares = [...this._middlewares, ...(Array.isArray(callbacks) ? callbacks : [callbacks])];
        return this;
    }

    resolve(method) {
        const middlewares = this._middlewares;
        this._middlewares = [];
        return [
            async (req, _, next) => {
                this._resources = await Promise.all(
                    Object.keys(req.params)
                        .filter((param) => param in this.resourceResolver)
                        .map((param) => this.resourceResolver[param](req)),
                );
                next();
            },
            ...middlewares,
            async (req, res, next) => {
                try {
                    await this._controller[method].call(this._controller, { req, res, next, ...Object.fromEntries(this._resources) });
                } catch (err) {
                    next(err);
                }
            },
        ];
    }
}
