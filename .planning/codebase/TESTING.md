# Testing Patterns

**Analysis date:** 2025-03-08

This document summarizes testing conventions and setup in the pelvic-floor-api codebase.

---

## 1. Test framework and runtime

- **Framework:** Jest.
- **Runtime:** Node with ES modules; tests run via `node --experimental-vm-modules node_modules/jest/bin/jest.js`. Path: `package.json` scripts.
- **Config:** `jest.config.js` at repo root. Contents:
  - `setupFiles: ['<rootDir>/src/configs/jest-env.js']`
  - `maxWorkers: 1`
  - `coverageReporters: ['text', 'text-summary', 'html', 'lcov']`
- **Jest env setup:** `src/configs/jest-env.js`:
  - Imports `dotenv`, `path`, `fileURLToPath`, `jest` from `@jest/globals`.
  - Sets `global.__dirname` for ESM.
  - Loads `.env.testing` with `override: true`.
  - Sets `process.env.APP_ENV = 'local'`.
  - `jest.setTimeout(1_000 * 300)` (300 seconds).
- **ESLint:** Jest globals and rules apply to `**/*.test.js`, `**/jest/**/*.js`, `**/configs/jest-env.js`, `**/core/app-test.js`, `**/database/factories/**`, `**/jest/mocks/**`. Path: `eslint.config.js` (lines 51–61).

---

## 2. Test file location and naming

- **Location:** Tests live under `src/tests/`, not alongside source files.
  - **Unit:** `src/tests/unit/` — mirrors app structure (e.g. `unit/services/`, `unit/controllers/`, `unit/middlewares/`, `unit/utils/`, `unit/validations/`, `unit/resources/`, `unit/exceptions/`).
  - **Feature:** `src/tests/feature/` — API/feature tests (e.g. `feature/users.test.js`, `feature/admin/user.test.js`, `feature/webhook.test.js`).
- **Naming:** Test files use the `*.test.js` suffix (e.g. `verification-service.test.js`, `users.test.js`).
- **Import paths:** Unit tests use relative paths to reach source (e.g. `import VerificationService from '../../../services/verification-service.js'`). Path example: `src/tests/unit/services/verification-service.test.js`.

---

## 3. Test structure (describe / it)

- **Suite:** `describe('ServiceOrModuleName', () => { ... })` or `describe('App Users Feature (v1)', () => { ... })`.
- **Groups:** Nested `describe` for method or route groups (e.g. `describe('sendOtp', () => { ... })`, `describe('POST /api/v1/users/signup', () => { ... })`).
- **Cases:** `it('expected behavior in present tense', async () => { ... })` for single expectations or small flows.
- **Async:** Feature and async unit tests use `async () => {}` and `await`; no `done` in sampled files.
- **Setup/teardown:** `beforeEach` used to clear mocks, build fakes, or reset DB; `jest.clearAllMocks()` common in unit tests. Feature tests often reset DB and create a logged-in user in `beforeEach`. Path examples: `src/tests/unit/services/verification-service.test.js`, `src/tests/feature/users.test.js`.

---

## 4. Mocking (Jest mocks)

- **Mock modules:** Centralized under `src/jest/mocks/`. Each file exports a default mock object (and sometimes named exports) built with `jest.fn()` from `@jest/globals`. Paths:
  - `src/jest/mocks/stripe.js` — Stripe client shape (customers, subscriptions, etc.).
  - `src/jest/mocks/aws-s3.js`, `src/jest/mocks/aws-ses.js`, `src/jest/mocks/aws-storage.js`.
  - `src/jest/mocks/twilio.js`, `src/jest/mocks/firebase.js`, `src/jest/mocks/openai.js`, `src/jest/mocks/nodemailer.js`, `src/jest/mocks/luma.js`.
  - `src/jest/mocks/index.js` — re-exports all mocks.
- **Usage in unit tests:** Dependencies (logger, database models, email, etc.) are passed as plain objects with `jest.fn()` methods; no `jest.mock()` required when the class is constructed in-test with fakes. Example: `src/tests/unit/services/verification-service.test.js` (logger, database.models.VerificationCodes, emailService all faked in `beforeEach`).
- **Usage in feature tests:** `jest.unstable_mockModule()` (or equivalent) used to replace real implementations (e.g. Firebase) before importing the app. Path: `src/tests/feature/users.test.js` (e.g. `jest.unstable_mockModule('../common/firebase/index.js', () => ({ ... }))`).
- **Helpers:** `src/jest/helpers/setup.js` exports `setupMocks()` (registers `jest.mock()` for stripe, aws-s3, aws-storage, twilio, firebase, openai, nodemailer) and `getAdminToken(app)` for feature tests. Feature tests that need the full app import from `src/core/app-test.js` and use the real DB after reset.

---

## 5. Fixtures and factories

- **Factories:** Live in `src/database/factories/`. Each factory is a function that receives Sequelize models and returns an object with methods (e.g. `create(count)`). Path: `src/database/factories/index.js` (re-exports and wires models).
- **Files:** `users.js`, `admin-users.js`, `bladder-diary.js`, `bowel-diary.js`, `exercises.js`, `workouts.js`, `educations.js`, `pf-plans.js`, `custom-forms.js`, plus `index.js`.
- **Data generation:** `@faker-js/faker` used in factories (e.g. `faker.internet.email()`, `faker.person.fullName()`). Password hashing via app `Password` util. Path: `src/database/factories/users.js`.
- **Usage in tests:** Feature tests import from `src/database/factories/index.js` (e.g. `userFactory.create()`) and run against the test DB after migrations/seeds and optional truncation. Path: `src/tests/feature/users.test.js`.

---

## 6. Coverage and run commands

- **Coverage:** Enabled for unit runs via `--coverage`; reporters from `jest.config.js`: `text`, `text-summary`, `html`, `lcov`.
- **Commands (from `package.json`):**
  - **Full suite (with DB reset):** `npm run test` — sets `APP_ENV=testing`, `NODE_OPTIONS='--max-old-space-size=8192'`, runs `db:reset`, then Jest with `--detectOpenHandles --runInBand` on all tests.
  - **Unit only (with coverage):** `npm run test:unit` — `APP_ENV=testing`, Jest limited to `src/tests/unit`, `--runInBand --coverage`.
  - **Feature only:** `npm run test:feature` — same env and DB reset, Jest limited to `src/tests/feature`, `--runInBand`.
  - **Fresh full run:** `npm run test:fresh` — same as `test` (DB reset + full suite).
  - **No coverage:** `npm run test:no-coverage` — full suite without coverage.
- **Run single file:** `npx jest src/tests/unit/path/to/file.test.js` (or equivalent path); project docs suggest `npx jest src/tests/unit/...` (see AGENTS.md/CLAUDE.md).
- **DB:** Tests expect a test DB; `db:reset` runs drop, create, migrate, seed before full/feature runs.

---

## 7. Path reference summary

| Item              | Path(s) |
|-------------------|---------|
| Jest config       | `jest.config.js` |
| Jest env          | `src/configs/jest-env.js` |
| Unit tests        | `src/tests/unit/` (e.g. `unit/services/`, `unit/middlewares/`, `unit/utils/`, `unit/validations/`, `unit/resources/`) |
| Feature tests     | `src/tests/feature/` (e.g. `feature/users.test.js`, `feature/admin/user.test.js`) |
| Jest mocks        | `src/jest/mocks/` (e.g. `stripe.js`, `firebase.js`, `index.js`) |
| Jest helpers      | `src/jest/helpers/setup.js` |
| Factories         | `src/database/factories/` (e.g. `users.js`, `index.js`) |
| Test app entry    | `src/core/app-test.js` (used by feature tests) |
