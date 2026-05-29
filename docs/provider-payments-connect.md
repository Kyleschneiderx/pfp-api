# Provider Payments — Stripe Connect (Express) Integration Guide

This document is the contract for wiring up **provider payment enrollment** and
understanding how provider payouts work. It is written for the frontend that
consumes this API (`pfp-web`).

The backend for this is **already implemented** in this repo (`pfp-api`). Nothing
on the API side needs to change for the frontend to integrate — this doc describes
what exists and how to call it.

---

## 1. The model in one paragraph

Providers (physical therapists) are paid through **Stripe Connect using Express
accounts** — the Uber/Lyft model. Each provider gets a Stripe-hosted onboarding
flow (identity, bank, tax/KYC) and a Stripe-hosted **Express dashboard** to manage
their own payouts. When a telehealth visit is **completed** (after the patient
checks in), the patient's card is charged and the money is split automatically:
**70% goes to the provider, 30% is the platform fee.** The split happens via a
Stripe *destination charge* at completion time — the frontend does not implement
the split; it just needs to get providers **enrolled** so they're eligible to be
paid.

---

## 2. What the frontend needs to build

1. A **"Set up payments"** entry point in the provider area.
2. A flow that: creates the connected account → fetches a hosted onboarding link →
   sends the provider to Stripe → handles their return → shows status.
3. Two **return routes** Stripe redirects back to (see §6).
4. A **"Manage payments"** button that opens the Express dashboard.
5. Status-driven gating (e.g. "you can't accept visits until payouts are enabled").

---

## 3. Authentication & authorization

- All endpoints below require the standard app auth header:
  `Authorization: Bearer <access_token>` (same token flow as the rest of `/api/v1`).
- The user **must have the Provider role**. Non-providers get `403`.
- Base URL: the frontend's `NEXT_PUBLIC_API_BASE_URL` already includes `/api/v1`,
  so call these with paths like `/provider/connect/account` (matching the existing
  `apiClient` usage for `/payments/...`).

---

## 4. Endpoint reference

All routes are under `/api/v1/provider/connect`.

### `POST /provider/connect/account`
Create the provider's Stripe Express account (idempotent — calling again returns
the existing account's status).

- Request body: _none_
- Response `201`:
```json
{
  "account_id": "acct_123",
  "charges_enabled": false,
  "payouts_enabled": false,
  "onboarding_completed": false,
  "requirements_due": ["external_account", "individual.verification.document"]
}
```

### `GET /provider/connect/account`
Fetch the provider's **current** Connect status (re-fetched live from Stripe and
cached on the backend each call). Use this to drive UI gating and to refresh after
the provider returns from onboarding.

- Response `200`: same shape as above.
- Response `404`: `{ "error": [{ "msg": "No connected account found" }], "code": 404 }`
  → the provider has not created an account yet. Treat this as "not enrolled".

### `POST /provider/connect/onboarding-link`
Get a **single-use, expiring** Stripe-hosted onboarding URL. Open it (redirect or
in-app browser). Requires an account to exist first (`POST .../account`).

- Request body (optional — backend has sensible defaults):
```json
{
  "return_url": "https://app.example.com/provider/payments/onboarding/complete",
  "refresh_url": "https://app.example.com/provider/payments/onboarding/refresh"
}
```
- Response `201`:
```json
{ "url": "https://connect.stripe.com/setup/...", "expires_at": 1893456000 }
```
- Response `422` if no account exists yet.

### `POST /provider/connect/dashboard-link`
Get a single-use login link to the provider's **Stripe Express dashboard** (where
they view payouts, update their bank account, etc.). This is the "Manage payments"
button.

- Request body: _none_
- Response `201`: `{ "url": "https://connect.stripe.com/express/..." }`
- Response `422` if no account exists yet.

---

## 5. Recommended enrollment flow (sequence)

```
Provider taps "Set up payments"
        │
        ├─ GET /provider/connect/account
        │     ├─ 404  → not enrolled yet
        │     │         └─ POST /provider/connect/account      (create it)
        │     └─ 200  → already has an account, read status
        │
        ├─ POST /provider/connect/onboarding-link
        │     └─ open returned `url` (Stripe hosted onboarding)
        │
        ├─ Stripe redirects to your return_url  (onboarding done or paused)
        │     └─ GET /provider/connect/account   (re-fetch fresh status)
        │
        └─ If payouts_enabled === true  → enrolled ✅  (show "Manage payments")
           else → show remaining `requirements_due`, offer onboarding link again
```

Notes:
- The onboarding link is **single-use and expires** (`expires_at`, unix seconds).
  Always request a fresh one right before redirecting; never cache it.
- Onboarding can be multi-step / paused. The provider may return without finishing
  (`payouts_enabled` still `false`, `requirements_due` non-empty). Re-issue an
  onboarding link to let them continue.

---

## 6. Return routes the frontend must implement

Stripe redirects the provider back to these after onboarding. Defaults the backend
uses if you don't pass overrides (you can override per `onboarding-link` call):

| Purpose      | Default URL (relative to `WEB_URL`)                 |
|--------------|-----------------------------------------------------|
| `return_url` | `/provider/payments/onboarding/complete`            |
| `refresh_url`| `/provider/payments/onboarding/refresh`             |

- **return_url** — Stripe sends the provider here when they finish (or exit) the
  flow. This page should call `GET /provider/connect/account` to show fresh status.
  ⚠️ Reaching `return_url` does **not** guarantee onboarding is complete — always
  verify via the status endpoint.
- **refresh_url** — Stripe sends the provider here if the link expired or errored.
  This page should immediately request a **new** onboarding link and redirect again.

If your routes differ from the defaults, pass `return_url`/`refresh_url` in the
`POST /provider/connect/onboarding-link` body.

---

## 7. Status fields → UI gating

From the account status object:

| Field                  | Meaning / use                                                       |
|------------------------|---------------------------------------------------------------------|
| `account_id`           | Stripe account id (`acct_...`). Mostly informational.               |
| `charges_enabled`      | Stripe can create charges against the account.                      |
| `payouts_enabled`      | **The gate.** `true` = provider is fully enrolled and can be paid.  |
| `onboarding_completed` | Provider submitted all onboarding details (Stripe `details_submitted`). |
| `requirements_due`     | Array of Stripe requirement keys still outstanding. Show as a checklist / prompt to finish. |

Rule of thumb: treat **`payouts_enabled === true`** as "enrolled". Until then,
surface that the provider must finish payment setup.

---

## 8. Important: enrollment gates booking & payment

These are enforced **server-side** — the frontend should reflect them to avoid
confusing errors:

- **Booking a visit** with a provider who is not payout-enabled returns `422`:
  `"This provider is not yet able to accept paid visits."`
  → Don't show/allow booking for providers who haven't enrolled.
- **Completing a visit** (which is when the charge + 70/30 split happens) requires
  the provider to be payout-enabled, and the patient to have checked in. If the
  provider isn't enrolled at completion, completion returns `422`:
  `"Provider has not completed payment onboarding and cannot be paid for this visit."`

So: get providers enrolled **before** they're bookable. The payout itself is
automatic at visit completion — there is no frontend action for the split.

---

## 8a. Refunding a visit (admin)

Refunds are an **admin** action (not provider-facing):

### `PUT /admin/meetings/:meeting/refund`
Refunds a completed visit's charge. Because the visit was paid via a Connect
destination charge, this automatically **reverses the provider's transfer** and
**refunds the platform fee** proportionally.

- Request body (optional): `{ "amount": 5000 }` — partial refund in cents; omit for a full refund.
- Response `200`: `{ "msg": "Successfully refunded visit.", "refund_id": "re_...", "amount": 5000, "status": "succeeded" }`
- Response `422` if the visit has no payment to refund.

The meeting's `amount_paid` / `amount_refunded` columns are reconciled by the
`charge.refunded` webhook, so they may update momentarily after the call returns.

## 9. Webhooks (backend-only, FYI)

The backend listens for Stripe `account.updated` events and keeps each provider's
cached status (`payouts_enabled`, `requirements_due`, etc.) in sync. The frontend
does **not** handle webhooks. Because of webhook timing, always re-fetch
`GET /provider/connect/account` when the provider returns from Stripe rather than
assuming the prior status.

---

## 10. Error response shape

All errors from this API use:
```json
{ "error": [{ "msg": "human readable message" }], "code": 422 }
```
Relevant codes here: `401` (no/invalid token), `403` (not a provider),
`404` (no connected account yet), `422` (account missing for link, or visit
booking/completion blocked by enrollment), `500` (unexpected).

---

## 11. Quick reference (copy/paste)

| Method | Path                                   | Purpose                          | Success |
|--------|----------------------------------------|----------------------------------|---------|
| POST   | `/provider/connect/account`            | Create/return Express account    | `201`   |
| GET    | `/provider/connect/account`            | Live status (gating)             | `200`   |
| POST   | `/provider/connect/onboarding-link`    | Hosted onboarding URL            | `201`   |
| POST   | `/provider/connect/dashboard-link`     | Express dashboard URL            | `201`   |

Backend env required (already configured on API side): `WEB_URL`,
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (with **Connect events enabled** on
the Stripe webhook endpoint).
