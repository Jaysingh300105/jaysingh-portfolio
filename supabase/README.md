# Supabase Tracker Order Check Function

The Self Tracker website checks a purchase using the same email address and UPI UTR / transaction ID entered at checkout. No OTP or Supabase Auth login is used.

## Deploy

Function source:

`supabase/functions/tracker-account/index.ts`

From the repository root, deploy to project `trdiizpdmrdubwvxbjuk`:

```bash
supabase functions deploy tracker-account --project-ref trdiizpdmrdubwvxbjuk
```

The Edge Function uses the standard server-side secrets:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Never expose or commit the service-role key in frontend code or this repository.

## Function security setting

In Supabase Dashboard → Edge Functions → `tracker-account`, turn **Verify JWT** OFF. This endpoint does not use OTP/Auth; it checks the exact combination of purchase email and UTR against the order record. Keep the service-role key only in the Edge Function environment.

Anyone who obtains both the customer's email and UTR may be able to check that order and retrieve its approved download. Treat UTR values as private payment references; do not publish them.

## Expected database schema

The function expects `public.tracker_orders` to contain:
- `id` (UUID)
- `customer_name`
- `customer_email`
- `utr_number`
- `amount`
- `payment_status`
- `created_at`
- `download_token_hash`

The function returns a fresh download credential only when the matching order's payment status is `approved`. The existing `download-tracker` function still validates the token and creates a short-lived signed URL.

## Payment review window

The website displays a 24-hour countdown from `created_at` for pending orders. This is informational only. It does not automatically approve or reject payments; manual payment verification remains required.
