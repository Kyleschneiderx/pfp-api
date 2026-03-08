# Technology Stack

Analysis date: 2025-03-08.

## Languages

- **JavaScript** (ES modules) — primary application and test code
- **CommonJS** (`.cjs`) — used for Sequelize migrations and seeders under `src/database/migrations/`, `src/database/seeders/`

## Runtime

- **Node.js** — `>=18.18.0` (see `package.json` `engines.node`)
- Entry point: `src/index.js` (loads `dotenv/config`, `express-async-errors`, then `src/core/service-container.js`, `src/core/app.js`, `src/core/socket.js`)

## Frameworks

- **Express** — HTTP server and routing (`express` in `package.json`; app wiring in `src/core/app.js`)
- **Jest** — unit and feature tests (`jest` in `package.json`; config in `jest.config.js`, setup in `src/configs/jest-env.js`; `--experimental-vm-modules` for ESM)
- **Sequelize** — ORM and migrations (`sequelize`, `sequelize-cli`; config in `src/configs/sequelize.js`, instance in `src/common/database/sequelize.js`)
- **Socket.io** — real-time (e.g. chat, meetings); wired in `src/core/socket.js` and `src/index.js`

## Key Dependencies

From `package.json` (production):

| Category | Packages |
|----------|----------|
| HTTP / server | `express`, `express-async-errors`, `express-fileupload`, `express-validator`, `cors`, `compression`, `helmet` |
| Database | `sequelize`, `sequelize-cli`, `mysql2` |
| Auth / crypto | `bcryptjs`, `jsonwebtoken`, `crypto-js`, `otpauth` |
| Cloud / storage | `@aws-sdk/client-s3`, `@aws-sdk/client-sesv2`, `@aws-sdk/s3-request-presigner`, `@flystorage/aws-s3`, `@flystorage/file-storage` |
| External APIs | `stripe`, `twilio`, `firebase-admin`, `googleapis`, `openai`, `facebook-nodejs-business-sdk` |
| In-app purchase | `@apple/app-store-server-library` (Apple); Google via `googleapis` |
| AI / chat | `openai`, `@dqbd/tiktoken` |
| Utilities | `dotenv`, `date-fns`, `@date-fns/utc`, `date-fns-tz`, `axios`, `node-fetch`, `uuid`, `slugify`, `sharp`, `mime-types`, `fast-csv`, `p-limit`, `request-ip`, `node-cron`, `nodemailer`, `winston` |

Dev: `eslint`, `@eslint/js`, `eslint-config-prettier`, `eslint-plugin-*`, `prettier`, `jest`, `@jest/globals`, `supertest`, `nodemon`, `@faker-js/faker`, `sequelize-mock`, `globals`.

## Configuration

- **Environment** — `dotenv` loaded at app entry via `import 'dotenv/config'` in `src/index.js`; Sequelize config also uses `import 'dotenv/config'` in `src/configs/sequelize.js`. `.env` and other secret files exist but are not read here; see INTEGRATIONS.md for env var names.
- **ESLint** — flat config in `eslint.config.js` (root): `@eslint/js`, `eslint-plugin-import`, `eslint-plugin-n`, `eslint-plugin-jest`, `eslint-plugin-prettier`, `eslint-config-prettier`; Prettier as error; Jest globals for test files.
- **Jest** — `jest.config.js` at project root: `setupFiles: ['<rootDir>/src/configs/jest-env.js']`, `maxWorkers: 1`, `coverageReporters: ['text', 'text-summary', 'html', 'lcov']`. Tests run with `APP_ENV=testing` and `NODE_OPTIONS='--max-old-space-size=...'`.
- **Sequelize** — `src/configs/sequelize.js` exports DB settings (dialect, host, port, username, password, database, logging, timezone, define, seederStorage). Instance and models are initialized in `src/common/database/sequelize.js` and `src/database/models/`.

## Platform Requirements

- **Node** >= 18.18.0
- **MySQL**-compatible database (dialect driven by `DB_DIALECT`; driver is `mysql2`)
- File system for logs: `./logs/error/`, `./logs/combined/`, `./logs/api/` (see `src/common/logger/index.js`)
- Sufficient memory for tests (e.g. `--max-old-space-size=4096` or `8192` in npm scripts)
