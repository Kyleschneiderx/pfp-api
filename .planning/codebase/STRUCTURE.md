# Directory Structure

**Analysis date:** 2025-03-08

## Tree-style layout (key paths)

```
pelvic-floor-api/
├── src/
│   ├── index.js                    # Entry: container, server, socket, scheduler
│   ├── core/
│   │   ├── app.js                  # Express app, middleware, /api, /webhook, error handler
│   │   ├── service-container.js    # DI: infra, services, controllers
│   │   └── socket.js               # Socket.io server, namespaces
│   ├── routes/
│   │   ├── api.js                  # Main API router (v1 + admin, auth, assets)
│   │   ├── webhook.js              # Webhook router (e.g. Stripe)
│   │   ├── assets.js               # Asset serving
│   │   ├── scripts.js              # Scripts (e.g. admin)
│   │   ├── v1/                     # Versioned app routes (auth, users, workouts, ...)
│   │   ├── admin/                  # Admin routes (index + per-resource)
│   │   └── socket/                 # Socket.io namespaces (chat-ai, chat-provider, chat-group, meeting)
│   ├── controllers/
│   │   ├── index.js                # Exports app controllers + admin + socket
│   │   ├── *.js                    # App controllers (auth, user, workout, ...)
│   │   ├── admin/
│   │   │   ├── index.js
│   │   │   └── *.js                # Admin controllers
│   │   └── socket/
│   │       └── *.js                # Socket controllers (chat-ai, chat-provider, chat-group, meeting)
│   ├── services/
│   │   ├── index.js                # Export all services
│   │   └── *-service.js            # Business logic (user, auth, workout, ...)
│   ├── middlewares/
│   │   ├── index.js                # Exports: apiLogger, errorHandler, validateInput, verifyAuth, verifyAdmin, verifyUser, verifyPremiumUser
│   │   ├── error-handler.js
│   │   ├── validate-input.js
│   │   ├── verify-auth.js
│   │   ├── verify-admin.js
│   │   ├── verify-user.js
│   │   ├── verify-premium-user.js
│   │   ├── api-logger.js
│   │   └── validations/            # Per-feature validation (express-validator)
│   │       ├── users/
│   │       ├── common/
│   │       ├── user-form-answers/
│   │       ├── promo-codes/
│   │       └── ...
│   ├── database/
│   │   ├── models/
│   │   │   ├── index.js            # Export Sequelize models
│   │   │   └── *.js                # Sequelize model definitions
│   │   ├── migrations/             # *.cjs migrations
│   │   ├── seeders/                # *.cjs seeders
│   │   ├── factories/              # Test data factories
│   │   └── repositories/          # Firestore repos (rooms, messages, ai-rooms, ai-room-messages)
│   │       ├── index.js
│   │       └── *.js
│   ├── utils/
│   │   ├── index.js
│   │   ├── resource-resolver.js    # Param → model instance
│   │   ├── route-resolver.js       # validate/middleware/resolve chain
│   │   ├── query-builder.js
│   │   └── ...                     # Jwt, Password, File, Storage, Helper, Scheduler, etc.
│   ├── resources/                  # Response shape (e.g. API payloads)
│   │   ├── base-resource.js
│   │   └── *-resource.js
│   ├── exceptions/
│   │   ├── index.js
│   │   └── *.js                    # BadRequest, NotFound, Unauthorized, Forbidden, Conflict, UnprocessableEntity, InternalServerError
│   ├── configs/                    # App/config for external services (smtp, sequelize, stripe, firebase, ...)
│   ├── constants/                  # index.js with app constants (IDs, URLs, paths)
│   ├── common/                     # Shared infra clients
│   │   ├── database/sequelize.js
│   │   ├── logger/
│   │   ├── firebase/
│   │   ├── stripe/
│   │   ├── twilio/
│   │   ├── aws-s3/
│   │   ├── openai/
│   │   └── ...
│   ├── tasks/                      # Scheduler jobs (reminders, cleanup, key rotation, ...)
│   │   ├── index.js
│   │   └── *.js
│   ├── templates/                  # Email HTML templates
│   └── tests/                      # Jest tests (feature, unit, validations)
│       ├── feature/
│       ├── unit/
│       └── ...
├── .planning/
│   └── codebase/
│       ├── ARCHITECTURE.md
│       └── STRUCTURE.md
├── package.json
├── README.md
└── ...
```

## Directory purposes

| Directory | Purpose |
|-----------|---------|
| `src/` | Application source root |
| `src/core/` | App factory, service container, Socket.io setup |
| `src/routes/` | HTTP and Socket route definitions; mounts controllers and auth |
| `src/controllers/` | Request/socket handlers; thin layer delegating to services |
| `src/services/` | Business logic, transactions, external integrations |
| `src/middlewares/` | Auth, validation, logging, error handling |
| `src/database/models/` | Sequelize models |
| `src/database/migrations/` | Schema migrations (run from project root) |
| `src/database/seeders/` | Seed data |
| `src/database/factories/` | Test data factories |
| `src/database/repositories/` | Firestore repositories (chat/AI) |
| `src/utils/` | Shared utilities; includes ResourceResolver, RouteResolver, QueryBuilder |
| `src/resources/` | Response DTOs/shaping |
| `src/exceptions/` | Custom HTTP-style errors |
| `src/configs/` | Configuration for DB, Stripe, Firebase, SMTP, etc. |
| `src/constants/` | Central constants (IDs, URLs, paths) |
| `src/common/` | Third-party/client wrappers (Sequelize, logger, Firebase, Stripe, S3, etc.) |
| `src/tasks/` | Scheduler task definitions |
| `src/templates/` | Email templates |
| `src/tests/` | Jest tests (feature, unit) |

## Key file locations

| Concern | Path |
|---------|------|
| Process entry | `src/index.js` |
| Express app | `src/core/app.js` |
| Dependency injection | `src/core/service-container.js` |
| Socket.io | `src/core/socket.js` |
| API router | `src/routes/api.js` |
| App (v1) routes | `src/routes/v1/*.js` |
| Admin routes | `src/routes/admin/index.js`, `src/routes/admin/*.js` |
| Webhooks | `src/routes/webhook.js` |
| Global error handler | `src/middlewares/error-handler.js` |
| Auth middlewares | `src/middlewares/verify-auth.js`, `verify-user.js`, `verify-admin.js`, `verify-premium-user.js` |
| Resource resolution | `src/utils/resource-resolver.js` |
| Route + validation chain | `src/utils/route-resolver.js` |
| Sequelize instance | `src/common/database/sequelize.js` |
| DB config | `src/configs/sequelize.js` |
| Scheduler tasks | `src/tasks/index.js` |

## Naming conventions

- **Controllers:** `*-controller.js` (e.g. `user-controller.js`); admin: `src/controllers/admin/*-controller.js`.
- **Services:** `*-service.js` (e.g. `user-service.js`).
- **Models:** Singular/camelCase filenames (e.g. `users.js` → `Users` model).
- **Routes:** kebab-case files in `routes/v1/` and `routes/admin/` (e.g. `user-form-answers.js`, `pf-plans.js`).
- **Validations:** Under `middlewares/validations/<feature>/` with index and per-action files (e.g. `create-user.js`, `update-user.js`).
- **Migrations/seeders:** Timestamp or dated prefix (e.g. `20260218133445-create-user-form-answers-table.cjs`).
- **Exceptions:** Lowercase with hyphen (e.g. `bad-request.js`, `not-found.js`); class names PascalCase (e.g. `BadRequest`, `NotFound`).
- **Tests:** Colocated under `src/tests/` with `feature/`, `unit/`, and subdirs mirroring source (e.g. `unit/services/`, `unit/middlewares/validations/`).

## Where to add new code

- **New API resource (e.g. “reports”):**  
  - Service: `src/services/report-service.js` + export in `src/services/index.js`.  
  - Controller: `src/controllers/report-controller.js` (or admin) + export in `src/controllers/index.js`.  
  - Wire service and controller in `src/core/service-container.js`.  
  - Routes: `src/routes/v1/reports.js` (and/or `src/routes/admin/reports.js`), mount in `src/routes/api.js` or `src/routes/admin/index.js`.  
  - Validation: `src/middlewares/validations/reports/` and use in route via `routeResolver.validate(...)` or `validateInput(...)`.

- **New route param resolution (e.g. `:report`):**  
  - Add method (e.g. `report(req)`) in `src/utils/resource-resolver.js` mapping param to model; use param name in route (e.g. `/:report`).

- **New scheduled task:**  
  - Add task in `src/tasks/` and register in `src/tasks/index.js`; scheduler is started in `src/index.js`.

- **New middleware:**  
  - Implement in `src/middlewares/`, export from `src/middlewares/index.js` if shared; use in routes or in RouteResolver `.middleware()`.

- **New model/table:**  
  - Add Sequelize model in `src/database/models/`, export from `src/database/models/index.js`; add migration in `src/database/migrations/`.

- **New Firestore collection access:**  
  - Add repository in `src/database/repositories/`, export from `src/database/repositories/index.js`; inject and use in services.

- **New exception type:**  
  - Add class in `src/exceptions/` (with `statusCode`, `isCustom = true`), export from `src/exceptions/index.js`; throw from services.

- **Tests:**  
  - Feature tests: `src/tests/feature/` (and `src/tests/feature/admin/` for admin).  
  - Unit tests: `src/tests/unit/` mirroring structure (e.g. `unit/services/report-service.test.js`).
