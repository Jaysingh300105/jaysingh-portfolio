# Supabase Tracker Account Function

The website's email OTP account dashboard calls the `tracker-account` Edge Function.

## Deploy

This repository stores the function source at:

`supabase/functions/tracker-account/index.ts`

Deploy it to Supabase project `trdiizpdmrdubwvxbjuk` using the Supabase CLI from the repository root:

```bash
supabase functions deploy tracker-account --project-ref trdiizpdmrdubwvxbjuk
```

The Supabase Edge Function runtime must have its standard project secrets available:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Do not expose the service-role key in website JavaScript or commit it to this repository.

## Function security setting

The function validates the bearer access token itself using Supabase Auth `getUser(accessToken)`. Therefore, if deploying with Supabase Dashboard settings, turn **Verify JWT** OFF for this function only; the function still rejects missing, invalid, or expired user sessions before any privileged database query.

## Email OTP template

In Supabase Dashboard → Authentication → Email Templates, ensure the email template used for sign-in includes the numeric OTP placeholder:

`{{ .Token }}`

The frontend submits the six-digit code to the Supabase email OTP verification endpoint. If the template only contains a magic-link URL and no token, users may receive a link instead of a code.

## Expected database schema

The function expects `public.tracker_orders` to contain:
- `id` (UUID)
- `customer_name`
- `customer_email`
- `amount`
- `payment_status`
- `created_at`
- `download_token_hash`

It lists only rows for the email address authenticated by Supabase. It rotates the download-token hash only for an order owned by that authenticated email and whose payment status is `approved`.

## Payment review window

The website displays a 24-hour countdown from `created_at` for pending orders. This is a customer-facing review window only; it does not automatically approve or reject payments. Manual payment verification remains required.
