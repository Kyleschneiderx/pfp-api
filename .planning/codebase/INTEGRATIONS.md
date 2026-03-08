# External Integrations

Analysis date: 2025-03-08.

## Databases

- **Sequelize + MySQL** — Primary data store. Config: `src/configs/sequelize.js` (uses `DB_DIALECT`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_DATABASE`). Instance: `src/common/database/sequelize.js`. Models and associations: `src/database/models/`, repositories: `src/database/repositories/`. Migrations and seeders: `src/database/migrations/`, `src/database/seeders/`.

## Authentication & Identity

- **Firebase Auth** — SSO (e.g. Google/Apple) and token verification. Config: `src/configs/firebase.js` (FIREBASE_TYPE, FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY_ID, FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL, FIREBASE_CLIENT_ID, FIREBASE_AUTH_URI, FIREBASE_TOKEN_URI, FIREBASE_AUTH_PROVIDER_X509_CERT_URL, FIREBASE_CLIENT_X509_CERT_URL). Injected as `ssoAuthentication` (Firebase Auth) in `src/core/service-container.js`; used by `AuthService`.
- **JWT** — Custom API auth (e.g. `utils.Jwt`); secret from `JWT_SECRET`, algorithm from `JWT_ALGORITHM`. Verification: `src/middlewares/verify-auth.js`.
- **Two-factor** — `utils.TwoFA` (e.g. `otpauth`) in service container.

## Payments & Billing

- **Stripe** — Payments and subscriptions. Config: `src/configs/stripe.js` (STRIPE_PUBLISHABLE_KEY, STRIPE_SECRET_KEY). Client: `src/common/stripe/index.js`. Webhook secret: `STRIPE_WEBHOOK_SECRET` (e.g. `src/controllers/miscellaneous-controller.js`). Used by PaymentService, InviteService, UserService, MeetingService, MiscellaneousService, etc.
- **RevenueCat** — Subscription/entitlement checks. Config: `src/configs/revenuecat.js` (REVENUECAT_APIKEY, REVENUECAT_PROJECT_ID, REVENUECAT_ENVIRONMENT). Client: `src/common/revenuecat/index.js`.
- **Apple App Store** — In-app purchase server API. Config: `src/configs/apple-app-store.js` (APPLE_APP_STORE_ISSUER_ID, APPLE_APP_STORE_KEY_ID, APPLE_APP_STORE_BUNDLE_ID, APPLE_APP_STORE_SECRET). Client: `src/common/apple-app-store/index.js`; used via `utils.InAppPurchase` in service container.
- **Google Play** — In-app purchase (Google API client). Config: `src/configs/googleapis.js` (GOOGLE_PAY_CLIENT_EMAIL, GOOGLE_PAY_SECRET). Client: `src/common/googleapis/index.js`; used via `utils.InAppPurchase`.

## Storage & File Handling

- **AWS S3** — Primary object storage. Config: `src/configs/aws-s3.js` (S3_REGION, S3_BUCKET_NAME, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY). S3 client and presigner: `src/common/aws-s3/index.js`. App also uses `utils.Storage` (driver from S3) and `src/common/aws-storage/index.js` (Flystorage-based `@flystorage/aws-s3`). Bucket/region referenced in `src/constants/index.js`, `src/services/user-service.js`, `src/services/pf-plan-service.js`, `src/tasks/image-optimization.js`, `src/utils/helper.js`.
- **Firebase** — Firestore and possibly other products; Firestore used for chat/realtime data. Config: `src/configs/firebase.js`. Initialization: `src/common/firebase/index.js`. In service container: `fireStore`, `ssoAuthentication`, `pushNotification` (Firebase Auth, FCM).

## Email & SMS

- **SMTP / Nodemailer** — Config: `src/configs/smtp.js`. Two modes: `standard` (SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS) and `ses` (SMTP_REGION, SMTP_USER, SMTP_PASSWORD). Selected by `SMTP_TYPE`. Used by `utils.Smtp` in service container; EmailService uses `SMTP_SENDER_NAME`, `SMTP_SENDER_EMAIL`, `APP_NAME`.
- **AWS SES** — Available via `@aws-sdk/client-sesv2`; SES can be used as SMTP backend when `SMTP_TYPE` is `ses`.
- **Twilio** — SMS/voice. Config: `src/configs/twilio.js` (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN). Client: `src/common/twilio/index.js`; used by MeetingService.

## AI & Chat

- **OpenAI** — Direct API for transcription (and possibly other features). Config: `src/configs/openai.js` (OPENAI_API_KEY, OPENAI_TRANSCRIPTION_MODEL). Client: `src/common/openai/index.js`. Referenced in MeetingService (e.g. `src/services/meeting-service.js`) for transcription.
- **Open Router** — Chat/completion API. Config: `src/configs/open-router.js` (OPEN_ROUTER_BASE_URL, OPEN_ROUTER_API_KEY, OPEN_ROUTER_MODEL). Client: `src/common/open-router/index.js`; used by ChatAiService. Token counting: `@dqbd/tiktoken`.

## Events & Marketing

- **Luma** — Events. Config: `src/configs/luma.js` (LUMA_API_KEY, LUMA_BASE_URL). Client: `src/common/luma/index.js`; used by EventService.
- **Facebook Conversion API / Pixel** — Config: `src/configs/facebook-business.js` (FB_CONVERSION_API_ACCESS_TOKEN, FB_CONVERSION_API_PIXEL_ID). Client: `src/common/facebook-business/index.js`; used by EmailService, UserService, MiscellaneousService.

## Monitoring & Logging

- **Winston** — Application and API logging. Logger created in `src/common/logger/index.js`; log level from `LOG_LEVEL`; file transports under `./logs/error/`, `./logs/combined/`, `./logs/api/`. No separate external monitoring service identified in this mapping.

## Environment Variables (Summary)

Variables referenced in configs and code (values not read; secret files not read):

- **App**: APP_ENV, APP_PORT, APP_URL, APP_NAME, WEB_URL, MOBILE_URL, LOG_LEVEL
- **Database**: DB_DIALECT, DB_HOST, DB_PORT, DB_USER, DB_PASS, DB_DATABASE
- **Auth**: JWT_SECRET, JWT_ALGORITHM; Firebase (see Authentication above)
- **Stripe**: STRIPE_PUBLISHABLE_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
- **AWS S3**: S3_REGION, S3_BUCKET_NAME, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY
- **SMTP**: SMTP_TYPE, SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_REGION, SMTP_PASSWORD, SMTP_SENDER_NAME, SMTP_SENDER_EMAIL
- **Twilio**: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN
- **OpenAI**: OPENAI_API_KEY, OPENAI_TRANSCRIPTION_MODEL
- **Open Router**: OPEN_ROUTER_BASE_URL, OPEN_ROUTER_API_KEY, OPEN_ROUTER_MODEL
- **Firebase**: (see Authentication above)
- **Apple App Store**: APPLE_APP_STORE_ISSUER_ID, APPLE_APP_STORE_KEY_ID, APPLE_APP_STORE_BUNDLE_ID, APPLE_APP_STORE_SECRET
- **Google Pay**: GOOGLE_PAY_CLIENT_EMAIL, GOOGLE_PAY_SECRET
- **RevenueCat**: REVENUECAT_APIKEY, REVENUECAT_PROJECT_ID, REVENUECAT_ENVIRONMENT
- **Facebook**: FB_CONVERSION_API_ACCESS_TOKEN, FB_CONVERSION_API_PIXEL_ID
- **Luma**: LUMA_API_KEY, LUMA_BASE_URL
- **Support**: SUPPORT_NAME, SUPPORT_EMAIL

(.env and other secret files are present; only names/code paths are documented here.)
