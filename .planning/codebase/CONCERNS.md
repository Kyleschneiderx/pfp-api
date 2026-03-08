# Codebase concerns

Analysis date: 2025-03-08.

---

## Tech Debt

- **Deprecated code still in use**
  - `src/services/user-service.js`: multiple `@deprecated` methods (e.g. lines 349, 568, 847).
  - `src/services/pf-plan-service.js`: multiple `@deprecated` methods (e.g. 308, 644, 870, 1212, 1335, 1666).
  - `src/services/meeting-service.js`, `src/services/workout-service.js`, `src/services/education-service.js`, `src/services/selection-service.js`: various `@deprecated` methods.
  - `src/controllers/admin/schedule-controller.js`: deprecated handlers (lines 30, 46).
  - `src/controllers/user-controller.js`: `handleGetUserPfPlanProgressRouteDeprecated` and route in `src/routes/v1/users.js` (line 59).
  - `src/database/models/user-survey-question-answer-scores.js`: model marked DEPRECATED in favor of `UserSurveyQuestionAnswers.scores` JSON column; still referenced in `src/routes/scripts.js` (e.g. `SurveyQuestionAnswerScores.findAll` in `/recompute-score`).

- **Legacy migration and script endpoints**
  - `src/routes/scripts.js`: legacy migration `/migrate-user-survey-answers-encrypt`, `/seed-legacy-message`, and other admin-only script routes. Consider moving one-off migrations out of the app or guarding with a feature flag / removal plan.

- **Exception class naming bug**
  - `src/exceptions/conflict.js`: exports a class named `UnprocessableEntity` but sets `statusCode = 409` (Conflict). Should be named `Conflict` for consistency with status and to avoid confusion with `src/exceptions/unprocessable-entity.js`.

- **Very large service files (maintainability / cohesion)**
  - `src/services/pf-plan-service.js` (~2429 lines), `src/services/user-service.js` (~1379), `src/services/miscellaneous-service.js` (~1365), `src/services/meeting-service.js` (~1046), `src/services/workout-service.js` (~889), `src/services/education-service.js` (~864). Consider splitting by domain or feature.

- **Typo in user-facing error message**
  - `src/middlewares/error-handler.js`: "An error occured" → "An error occurred".

- **TODO/FIXME/HACK in `src`**
  - None detected.

---

## Security Considerations

- **No rate limiting**: No `rateLimit`, `rate-limit`, or `throttle` usage found. API is exposed to brute-force and abuse; consider adding rate limiting for auth, sensitive, and public endpoints.

- **CORS**: `src/core/app.js` uses `cors({ origin: true })`, allowing any origin. Acceptable for public/mobile APIs but may need tightening if web origins are known.

- **Large request body limits**: `express.json({ limit: '100mb' })` and `express.urlencoded({ limit: '100mb' })` in `src/core/app.js`; `fileUpload({ limits: { fieldSize: 1100 * 1024 * 1024 } })` (~1.1 GB). Large limits increase DoS and resource exhaustion risk; consider lower limits and separate upload endpoints with explicit limits.

- **Stripe webhook**: Signature verification uses `process.env.STRIPE_WEBHOOK_SECRET` in `src/controllers/miscellaneous-controller.js`; ensure secret is set in production.

- **Secrets and config**: JWT, DB, S3, Firebase, and other secrets read from `process.env`; no `.env` files read in this analysis. Ensure envs are not committed and that production uses a secure secret store.

- **Validation**: Express-validator and custom sanitizers used widely; see Fragile Areas for `JSON.parse` in validators.

---

## Performance Bottlenecks

- **Scripts doing bulk work in memory**
  - `src/routes/scripts.js`: `/recompute-score` loads all users and runs per-user DB work inside `Promise.all(users.map(...))` (N+1-style). `/migrate-user-survey-answers-encrypt` uses `Promise.all(legacy.map(...))` with no batching. For large datasets this can cause memory and connection pressure; consider batching, cursors, or background jobs.

- **Sequelize `separate: true`**
  - Used in `src/routes/scripts.js` and `src/services/pf-plan-service.js` (and elsewhere). Causes additional queries per parent row; acceptable for small result sets but can become a bottleneck at scale.

- **No caching observed**: No in-memory or external cache for frequently read data (e.g. selections, config). May be acceptable; add if read load grows.

---

## Fragile Areas

- **Error handler assumes message shape**
  - `src/middlewares/error-handler.js`: `message = JSON.parse(message)` in a try/catch; non-JSON messages leave `message` unchanged. Custom exceptions use `JSON.stringify(message)` in `src/exceptions/*.js`, so parsing is consistent for custom errors. Non-custom errors with JSON-like messages could be parsed unintentionally; behavior is currently safe but tied to convention.

- **JSON.parse in validation sanitizers**
  - Several validators use `JSON.parse(value)` in sanitizers or custom validators without try/catch. Invalid JSON can throw and surface as 500 or unhandled rejection. Affected files include:
    - `src/middlewares/validations/pf-plans/create-pf-plan.js` (e.g. line 24), `src/middlewares/validations/pf-plans/update-pf-plan.js`
    - `src/middlewares/validations/educations/create-education.js`, `src/middlewares/validations/educations/update-education.js`
    - `src/middlewares/validations/workouts/create-workout.js`, `src/middlewares/validations/workouts/update-workout.js`
    - `src/middlewares/validations/custom-forms/create-custom-form.js`, `src/middlewares/validations/custom-forms/update-custom-form.js`
    - `src/middlewares/validations/users/update-user.js`, `src/middlewares/validations/common/create-user.js`
    - `src/middlewares/validations/accounts/create-account.js`, `src/middlewares/validations/accounts/update-account.js`
    - `src/middlewares/validations/common/pf-plan-id.js` (query), `src/middlewares/validations/pf-plans/update-pf-plan-progress.js`
  - Recommendation: wrap in try/catch and throw validation errors (e.g. "Invalid JSON for field X") instead of letting SyntaxError propagate.

- **Tight coupling to deprecated model**
  - `src/routes/scripts.js` still uses `SurveyQuestionAnswerScores` in `/recompute-score`. Deprecated model is retained in `src/database/models/user-survey-question-answer-scores.js`. Any schema or model removal will break this script until it is refactored to use `UserSurveyQuestionAnswers.scores` only.

- **Environment-dependent behavior**
  - `process.env.APP_ENV` used for logging, CORS, and feature behavior (e.g. `src/routes/api.js` line 183, `src/services/miscellaneous-service.js` line 995). Ensure all environments set `APP_ENV` correctly to avoid unintended behavior.

---

## Test Coverage Gaps

- **Services without unit tests (in `src/tests/unit/services/`)**
  - Unit tests exist for: `verification-service`, `stats-service`, `schedule-service`, `promo-code-service`, `practice-service`, `custom-form-service`, `user-tools-service`, `settings-service`, `logger-service`, `bladder-diary-service`, `bowel-diary-service`, `auth-service`, `account-service`.
  - No unit tests found for: `user-service`, `pf-plan-service`, `meeting-service`, `miscellaneous-service`, `workout-service`, `education-service`, `selection-service`, `chat-service`, `chat-ai-service`, `notification-service`, `payment-service`, `email-service`, `exercise-service`, `event-service`, `invite-service`, `user-form-answers-service`.

- **Large, critical services**
  - `pf-plan-service.js` and `user-service.js` are among the largest and have no dedicated unit test files; business logic and edge cases there are only exercised by feature/integration tests if at all.

- **Scripts and one-off routes**
  - `src/routes/scripts.js` (admin-only script endpoints) has no tests referenced in this review; risk is limited by admin-only access but migrations and recompute logic are critical.

---

## Other

- **Known bugs**: None identified from comments or TODO/FIXME/HACK.
- **Scaling limits**: Not explicitly documented; bulk scripts and N+1-style patterns in scripts are the main scaling concerns noted above.
- **Dependencies at risk**: Not assessed (e.g. `npm audit` not run). Node >=18.18.0, Sequelize ^6, Express ^4. Consider running `npm audit` and keeping dependencies updated.
