# Coding Conventions

**Analysis date:** 2025-03-08

This document summarizes coding conventions observed in the pelvic-floor-api codebase.

---

## 1. Naming

### Files

- **Controllers:** `kebab-case` with `-controller` suffix, e.g. `verification-controller.js`, `user-controller.js`, `admin/promo-code-controller.js`. Path: `src/controllers/`, `src/controllers/admin/`, `src/controllers/socket/`.
- **Services:** `kebab-case` with `-service` suffix, e.g. `verification-service.js`, `promo-code-service.js`, `user-service.js`. Path: `src/services/`.
- **Models:** kebab-case in `src/database/models/` (e.g. `user-profiles.js`).
- **Utils:** kebab-case in `src/utils/` (e.g. `query-builder.js`).
- **Exceptions:** kebab-case in `src/exceptions/` (e.g. `internal-server-error.js`, `unprocessable-entity.js`).
- **Configs:** kebab-case in `src/configs/` (e.g. `jest-env.js`, `smtp.js`).
- **Common modules:** lowercase with optional kebab (e.g. `src/common/logger/index.js`, `src/common/aws-s3/index.js`).

### Functions and variables

- **Methods:** camelCase. Controller handlers use `handle*` for route handlers (e.g. `handleSendOtpRoute`, `handleVerifyOtp`). Path example: `src/controllers/verification-controller.js`.
- **Classes:** PascalCase, matching file purpose (e.g. `VerificationService`, `VerificationController`, `InternalServerError`).
- **Constants:** UPPER_SNAKE_CASE when exported (e.g. `OTP_EXPIRATION_IN_SECONDS`, `PREMIUM_USER_TYPE_ID`). Path: `src/constants/index.js`.
- **Database/API fields:** snake_case in payloads and DB (e.g. `account_type_id`, `user_profile`, `verified_at`). ESLint has `camelcase: 'off'` so snake_case is allowed. Path: `eslint.config.js` (line 36).

---

## 2. Code style (ESLint and Prettier)

- **Config:** Flat ESLint config in `eslint.config.js` at repo root.
- **Plugins:** `@eslint/js`, `eslint-plugin-n`, `eslint-plugin-import`, `eslint-plugin-jest`, `eslint-config-prettier`, `eslint-plugin-prettier`.
- **Prettier:** Enforced via `'prettier/prettier': 'error'`. No standalone `.prettierrc`; Prettier is run through ESLint (`eslint-plugin-prettier` and `eslint-config-prettier`).
- **Language:** ES2022, `sourceType: 'module'` (ES modules). Files: `**/*.js`, `**/*.cjs`.
- **Notable rule relaxations:** `no-console`, `no-underscore-dangle`, `no-param-reassign`, `camelcase`, `no-unused-vars` (warn), `object-shorthand`, `class-methods-use-this`, `import/prefer-default-export` (warn), various `n/` and `import/` rules turned off for this project.
- **Jest files:** Extra block in `eslint.config.js` (lines 51–61) for `**/*.test.js`, `**/jest/**/*.js`, `**/configs/jest-env.js`, `**/core/app-test.js`, `**/database/factories/**`, `**/jest/mocks/**` with Jest globals and `jest/no-conditional-expect: 'off'`.
- **Lint command:** `npm run lint` (runs `eslint src`). Path: `package.json`.

---

## 3. Import organization

- **Order:** Node built-ins first, then third-party, then local (e.g. `../exceptions`, `../constants`, `../services`). Example from `src/services/verification-service.js`:

```javascript
import crypto from 'crypto';
import * as dateFns from 'date-fns';
import { Sequelize } from 'sequelize';
import * as exceptions from '../exceptions/index.js';
import { OTP_EXPIRATION_IN_SECONDS } from '../constants/index.js';
```

- **Local modules:** Explicit `.js` extension (e.g. `'../exceptions/index.js'`). Rule `import/extensions` is off but the codebase consistently uses `.js`.
- **Barrel imports:** Common for domains, e.g. `import * as exceptions from '../exceptions/index.js'`, `import * as services from '../services/index.js'`. Paths: `src/exceptions/index.js`, `src/services/index.js`, `src/controllers/index.js`.
- **Default exports:** Used for single-class modules (services, controllers, exception classes). Path examples: `src/services/verification-service.js`, `src/controllers/verification-controller.js`, `src/exceptions/internal-server-error.js`.

---

## 4. Error handling

- **Custom exceptions:** Subclasses of `Error` with `statusCode` and `isCustom: true`. Example from `src/exceptions/internal-server-error.js`:

```javascript
export default class InternalServerError extends Error {
    constructor(message, error = null) {
        super(JSON.stringify(message), { cause: error });
        this.statusCode = 500;
        this.isCustom = true;
    }
}
```

- **Exported exceptions:** `BadRequest`, `NotFound`, `InternalServerError`, `Unauthorized`, `UnprocessableEntity`, `Forbidden`, `Conflict`. Path: `src/exceptions/index.js`.
- **Service pattern:** try/catch with `this.logger.error(...)`, then rethrow domain exception (e.g. `InternalServerError`, `UnprocessableEntity`). Example from `src/services/verification-service.js`:

```javascript
try {
    verificationCode = await this.database.models.VerificationCodes.create({ ... });
} catch (error) {
    this.logger.error('Failed to generate OTP code.', error);
    throw new exceptions.InternalServerError('Failed to generate OTP code.', error);
}
```

- **Transactions:** Manual `transaction` with explicit `commit`/`rollback` in try/catch. Rollback on error, log, then rethrow. Example from `src/services/promo-code-service.js`:

```javascript
const t = await this.database.transaction();
try {
    // ... create/update with { transaction: t }
    await t.commit();
    return promoCode;
} catch (error) {
    await t.rollback();
    this.logger.error(error.message, error);
    throw new exceptions.InternalServerError('...', error);
}
```

- **Global error handler:** `src/middlewares/error-handler.js` — uses `err.statusCode`, `err.isCustom`; parses `err.message` as JSON when possible; falls back to generic message for non-custom errors and logs via `logger.error`; responds with `res.status(err.statusCode ?? 500).json({ error: [...], code: err.statusCode })`.

---

## 5. Logging (Winston)

- **Setup:** Winston used via a custom factory in `src/common/logger/index.js` (imports `createLogger`, `format`, `transports` from `winston`).
- **Creation:** `createLogger(options)` — options include `type: 'api'` and `console: false` for API-only file logging. Default level: `process.env.LOG_LEVEL || 'info'`.
- **Transports:** Console (colorized, timestamp, stack), file (combined + error), and optional API file. Path: `src/common/logger/index.js`.
- **Usage:** Logger is created in `src/core/service-container.js` and injected into services (and middleware) as `logger`. Services call `this.logger.error(message, error)` in catch blocks. Example: `src/services/verification-service.js` (e.g. lines 44, 78, 100, 121).
- **API logger:** Separate logger instance `createLogger({ type: 'api', console: false })` registered as `apiLogger` in the service container. Path: `src/core/service-container.js` (line 36).

---

## 6. Comments and JSDoc

- **Public service methods:** JSDoc with `@param`, `@returns`, and `@throws` for exceptions. Example from `src/services/verification-service.js`:

```javascript
/**
 * Send OTP email to user
 * @param {string} email User email address
 * @returns {Promise<object>} Nodemailer send object
 * @throws {InternalServerError} If failed to get pending otp
 * @throws {UnprocessableEntity} If user already have pending otp
 * ...
 */
async sendOtp(email, name = undefined) { ... }
```

- **Inline:** Minimal; empty catch bodies sometimes documented with `/* empty */` (e.g. `src/middlewares/error-handler.js`). No project-wide JSDoc on every function.

---

## 7. Function and module design

- **Services:** Stateless classes; dependencies injected via constructor (e.g. `logger`, `database`, `smtp`, `jwt`, `file`, `emailService`). All services registered and instantiated in `src/core/service-container.js`.
- **Controllers:** Thin; receive service instances via constructor (e.g. `verificationService`, `userService`, `authService`). Handlers are async methods that call services and send HTTP responses (e.g. `res.status(200).json(...)`). Path: `src/controllers/verification-controller.js`.
- **No business logic in controllers:** Controllers delegate to services; validation is done in middleware (e.g. express-validator in `src/middlewares/validations/`).
- **Single responsibility:** One class per file; one primary export (default). Barrel files re-export (e.g. `src/exceptions/index.js`, `src/controllers/index.js`).
- **Async/await:** Used consistently; no raw Promise chains in the sampled code. Express async errors are handled by `express-async-errors` (middleware), with custom exceptions flowing to the global error handler.

---

## 8. References (file paths)

| Topic              | Path(s) |
|--------------------|---------|
| ESLint/Prettier    | `eslint.config.js` |
| Logger             | `src/common/logger/index.js`, `src/core/service-container.js` |
| Exceptions         | `src/exceptions/index.js`, `src/exceptions/internal-server-error.js` |
| Error middleware   | `src/middlewares/error-handler.js` |
| Service example    | `src/services/verification-service.js`, `src/services/promo-code-service.js` |
| Controller example | `src/controllers/verification-controller.js` |
| DI / app bootstrap | `src/core/service-container.js` |
| Lint script        | `package.json` (`"lint": "eslint src"`) |
