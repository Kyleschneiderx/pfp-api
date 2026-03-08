# Architecture

**Analysis date:** 2025-03-08

## Pattern

Layered **REST API** with a **service container** for dependency injection. The app is an Express server with:

- **HTTP API** under `/api` (versioned as `/api/v1/...`) and **admin** under `/api/admin`
- **Webhooks** under `/webhook` (e.g. Stripe)
- **Socket.io** for real-time (chat, meetings) attached to the same HTTP server
- **Scheduled tasks** (scheduler runs after server listen)

Flow: **Request → Middleware (auth, validation) → Route → Controller → Service → DB/External**. Controllers are thin; business logic and transactions live in services. All wiring is done in `src/core/service-container.js`.

## Layers

| Layer | Location | Role |
|-------|----------|------|
| **Entry** | `src/index.js` | Boot: load env, build container, create HTTP server, mount app, attach Socket.io, start scheduler |
| **App** | `src/core/app.js` | Express setup: CORS, helmet, compression, file upload, body parsers, mount `/webhook`, `/api`, global error handler |
| **Routes** | `src/routes/api.js`, `src/routes/v1/*.js`, `src/routes/admin/*.js` | Mount versioned and admin routers; apply auth (verifyAuth, verifyUser, verifyAdmin, verifyPremiumUser) and pass container |
| **Controllers** | `src/controllers/*.js`, `src/controllers/admin/*.js`, `src/controllers/socket/*.js` | HTTP/socket handlers; receive services via constructor; delegate to services, return responses |
| **Services** | `src/services/*.js` | Stateless business logic, Sequelize transactions, external APIs (Stripe, Firebase, etc.); throw domain exceptions |
| **Middlewares** | `src/middlewares/*.js`, `src/middlewares/validations/**/*.js` | Auth, validation (express-validator), API logging, error handling |
| **Models** | `src/database/models/*.js` | Sequelize models (DB schema); used by services and repositories |
| **Repositories** | `src/database/repositories/*.js` | Firestore access (chat/rooms, AI); invoked by services |
| **Resources** | `src/resources/*.js` | Response shaping (e.g. for API payloads) |
| **Exceptions** | `src/exceptions/*.js` | Custom errors with `statusCode` and `isCustom` for error handler |

## Data Flow (HTTP)

1. **Entry:** `src/index.js` → `serviceContainer()` → `app({ serviceContainer })` → `createServer(app)` → `socket({ server, container })` → `server.listen()` → `container.scheduler.run(tasks(container))`.
2. **App:** `src/core/app.js` applies global middleware, then `app.use('/api', apiRoute(serviceContainer))` and `app.use(errorHandler({ logger }))`.
3. **API router:** `src/routes/api.js` builds `verifyAuth` (with route `'app'` and exceptions), `verifyUser`, `verifyAdmin`, `verifyPremiumUser`; mounts `/assets`, `/email-assets`, v1 and admin routers; many v1 routes sit behind `router.use(verifyAuth)`.
4. **Per-route:** Route files (e.g. `src/routes/v1/users.js`) use `routeResolver.create(controller)`, then chain `.validate(...).resolve('methodName')` (and optionally `.middleware(...)`). This yields a pipeline: **resolve URL params → run validation → run controller method**.
5. **RouteResolver** (`src/utils/route-resolver.js`): On `resolve(method)` it (a) runs `resourceResolver` for each param name present in `req.params` (e.g. `user`, `exercise`), (b) runs attached validation/middleware, (c) calls `controller[method]({ req, res, next, ...resolvedResources })`. Resolved resources are passed as named args (e.g. `user`) to the controller.
6. **ResourceResolver** (`src/utils/resource-resolver.js`): Maps param names to Sequelize models, loads entity by `req.params` or `req.body`, throws `NotFound` if missing. Used for “load by ID” and authorization context.
7. **Controller:** Receives `req`, `res`, `next`, and resolved resources; calls one or more services; sends response (e.g. `res.status(201).json(...)`). No direct DB access except when using a model instance that was resolved from the route (e.g. `user.reload(...)`).
8. **Service:** Uses injected `database`, `logger`, and other services/utils; runs Sequelize transactions where needed; throws exceptions from `src/exceptions/` (BadRequest, NotFound, Unauthorized, etc.).
9. **Error handling:** `src/middlewares/error-handler.js` is the last middleware. It expects errors with `statusCode` and `isCustom`. If `isCustom` is false/undefined, it logs and replaces message with a generic one; responds with `res.status(err.statusCode ?? 500).json({ error: [...], code: err.statusCode })`.

## Key Abstractions

- **Service container** (`src/core/service-container.js`): Async factory that builds a single object holding logger, DB (Sequelize), Firestore, third-party clients (Stripe, Twilio, Firebase, S3, etc.), utils (Jwt, Password, File, Storage, QueryBuilder, etc.), **ResourceResolver**, **RouteResolver**, then all **services** (injection from container), then all **controllers** (admin, app, socket). One container per process.
- **ResourceResolver** (`src/utils/resource-resolver.js`): Resolves route/body params to Sequelize model instances (e.g. `user`, `exercise`, `pfPlan`). Used by RouteResolver so controllers get loaded entities.
- **RouteResolver** (`src/utils/route-resolver.js`): Static `init({ resourceResolver })`, then `create(controller)` per router. Fluent API: `.validate(schema)`, `.middleware(fn)`, `.resolve(methodName)` to register param resolution, validation, and controller method in one route chain.
- **QueryBuilder** (from `src/utils/`): Used by services for pagination, sorting, filtering (referenced in AGENTS.md/CLAUDE.md).
- **Scheduler** (`utils.Scheduler`): Runs cron-like tasks (e.g. `src/tasks/index.js`: deactivate accounts, reminders, encrypt key rotation, cleanup).

## Entry Points

- **Process:** `src/index.js` — loads `dotenv/config`, `express-async-errors`, builds container, creates HTTP server from `app()`, attaches Socket.io, listens on `APP_PORT`, starts scheduler with `tasks(container)`.
- **Express app:** `src/core/app.js` — returns the Express app (no listen); used by `createServer(app(...))`.
- **API:** `src/routes/api.js` — main API router mounted at `/api`; includes v1 and admin sub-routers.
- **Webhooks:** `src/routes/webhook.js` — mounted at `/webhook` (e.g. Stripe).
- **Socket:** `src/core/socket.js` — attaches Socket.io to the HTTP server, uses `verifyAuthSocket`, mounts namespaces for chat-ai, chat-provider, chat-group, meeting.

## Error Handling

- **Custom exceptions** (`src/exceptions/*.js`): Extend `Error`, set `statusCode` (400, 401, 403, 404, 409, 422, 500) and `isCustom = true`; message is often `JSON.stringify(message)` for structured errors.
- **Error handler** (`src/middlewares/error-handler.js`): Four-argument middleware `(err, req, res, next)`. Parses `err.message` as JSON if possible; if not custom, logs and overwrites message; responds with `status(err.statusCode ?? 500)` and body `{ error: [...], code: err.statusCode }`.
- **Async errors:** `express-async-errors` is loaded in `src/index.js` and `src/core/app.js`, so rejected promises in route handlers are passed to the error handler.

## Cross-Cutting Concerns

- **Auth:** `verifyAuth` (JWT, route-specific: `app` vs `admin`), `verifyUser` (user must exist/active), `verifyAdmin`, `verifyPremiumUser`; Socket: `verifyAuthSocket`. Implementations in `src/middlewares/verify-auth.js`, etc.
- **Validation:** express-validator schemas in `src/middlewares/validations/` (per feature, e.g. `users/`, `user-form-answers/`); applied via RouteResolver `.validate(schema)` or standalone `validateInput(validations)`.
- **Logging:** `container.logger` (general), `container.apiLogger` (API); created in service container via `src/common/logger/index.js`.
- **Transactions:** Handled inside services (Sequelize `transaction`) for multi-step writes.
- **File upload:** `express-fileupload` in `app.js`; Stripe webhook uses `express.raw({ type: 'application/json' })` on `/webhook/stripe`.
- **CORS / Helmet / Compression:** Configured in `src/core/app.js`.
