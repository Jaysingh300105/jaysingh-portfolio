# Supabase Tracker Backend

This directory contains the version-controlled backend for the portfolio's Self Tracker order and download flow.

## Project

- Supabase project ref: `trdiizpdmrdubwvxbjuk`
- Region: Singapore
- Database schema: `public.tracker_orders`
- Private Storage bucket: `Tracker Files`
- Workbook object: `2027 TRACKER.xlsx` (upload separately; binary file is not stored in this repository)

## Edge Functions

| Function | Source | Deployed version audited | Purpose |
|---|---|---:|---|
| `submit-tracker-order` | `functions/submit-tracker-order/index.ts` | 4 | Validates customer details and UTR, creates a pending order, stores only a SHA-256 download-token hash |
| `tracker-account` | `functions/tracker-account/index.ts` | 3 | Checks an order using email + UTR and issues a fresh download credential after approval |
| `download-tracker` | `functions/download-tracker/index.ts` | 4 | Validates order ID + token hash and returns a 5-minute signed Storage URL |
| `check-tracker-order` | `functions/check-tracker-order/index.ts` | 1 | Legacy order-ID + email status endpoint; current frontend audit did not find a call to it |

All four function sources were copied from the deployed Supabase project and hardened on this branch. Re-check the deployed version and source before deploying changes.

## Security controls added on this branch

- Request bodies are capped at 8 KiB and parsed as JSON.
- Email, UTR, UUID and download-token inputs are validated with explicit length/format bounds.
- Public endpoints are rate-limited in Postgres: 5 submissions per email per hour; 12 account checks per email per 15 minutes; 12 download-link requests per order per 15 minutes. The legacy status endpoint has the same 12-per-15-minute email limit.
- Rate-limit identifiers are SHA-256 hashed before storage; the rate-limit table is private and its RPC is executable only by `service_role`.
- Rate limiting fails closed if its database RPC is unavailable. Apply the rate-limit migration before deploying any updated Edge Function.
- Download tokens are now created only after payment approval, rather than during order submission. The frontend's old optional token-storage branch is harmless, but no longer receives a token from order submission.
- Order and signed-download responses use `Cache-Control: no-store`; signed download URLs expire after 300 seconds.

These per-identifier limits reduce repeated guessing and automated abuse but are not a substitute for IP-level WAF/bot protection or CAPTCHA. The public endpoints remain reachable with the publishable key, as intended for this public purchase flow.

## Database migration

The migration in `migrations/` reconstructs the audited `tracker_orders` table and the private `Tracker Files` bucket configuration.

The audited table has:
- `id uuid primary key default gen_random_uuid()`
- `customer_name text not null`
- `customer_email text not null`
- `utr_number text not null unique`
- `amount integer not null default 149`
- `payment_status text not null default 'pending'`, constrained to `pending`, `approved`, or `rejected`
- `created_at timestamptz not null default now()`
- `download_token_hash text` (nullable)

RLS is enabled. The audited live table had no RLS policies and no direct grants to `anon` or `authenticated`; table access is performed by the Edge Functions through the server-side service role. Do not add public policies without a separate security review.

The migration recreates the bucket as private but does not contain or upload the workbook. Upload `2027 TRACKER.xlsx` separately through the Supabase Storage dashboard or a controlled deployment process.

**Important:** This migration is a reconstruction of the schema observed during the audit, not a production change. Review it against the target project before running it. Existing production data is not included in migrations.

## Deploying functions

Deploy an individual function from the repository root:

```bash
npx supabase functions deploy tracker-account --project-ref trdiizpdmrdubwvxbjuk
npx supabase functions deploy submit-tracker-order --project-ref trdiizpdmrdubwvxbjuk
npx supabase functions deploy download-tracker --project-ref trdiizpdmrdubwvxbjuk
npx supabase functions deploy check-tracker-order --project-ref trdiizpdmrdubwvxbjuk
```

Before deployment:
1. Confirm the target project ref.
2. Review the diff and current deployed function version.
3. Confirm required Supabase secrets are configured.
4. Test in a non-production project where possible.
5. Deploy one function at a time and verify its behaviour.

Production function deployment is now manual-only and deploys all four functions together. The workflow requires the typed confirmation `DEPLOY`, a protected GitHub `production` environment, `SUPABASE_ACCESS_TOKEN`, and `SUPABASE_DB_PASSWORD`. It applies the reviewed repository migrations with `supabase db push` before deploying the functions. Configure required reviewers on the `production` environment. This is a production database change and must only be triggered after reviewing the migration diff and confirming a restorable backup. Do not enable automatic production deployment for these functions.

## Security notes

- Never commit `SUPABASE_SERVICE_ROLE_KEY`, access tokens, customer records, UTRs, or the workbook.
- Keep the Storage bucket private.
- The functions use the publishable key for request authentication and the server-side service role for privileged database/storage operations.
- `tracker-account` has JWT verification disabled because this flow does not use Supabase Auth; it validates the email + UTR pair itself. Treat UTRs as private payment references.
- `download-tracker` validates a high-entropy token hash and creates a signed URL that expires after 300 seconds.
- The legacy `check-tracker-order` endpoint accepts order ID + email and returns order status metadata. Keep it only if a client still needs it; remove/decommission only after confirming no deployed client depends on it.
- The audit found Supabase Auth leaked-password protection disabled. Enable it in the Supabase Auth security settings if password-based Auth is used; this tracker flow currently does not use OTP/Auth login.

## Audit boundary

The source-control and hardening pass read deployed function sources and database metadata. All changes remain on a review branch. It did not modify the live database, Storage objects, Edge Functions, or production secrets.
