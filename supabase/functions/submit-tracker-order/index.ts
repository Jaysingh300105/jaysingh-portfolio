import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface OrderPayload {
  name: string;
  email: string;
  utr: string;
}

const MAX_BODY_BYTES = 8_192;

async function hashRateKey(scope: string, identifier: string): Promise<string> {
  const value = new TextEncoder().encode(`tracker:${scope}:${identifier}`);
  const digest = await crypto.subtle.digest("SHA-256", value);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function consumeRateLimit(
  admin: any,
  scope: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
): Promise<"allowed" | "limited" | "unavailable"> {
  const bucketKey = await hashRateKey(scope, identifier);
  const { data, error } = await admin.rpc("consume_tracker_rate_limit", {
    p_bucket_key: bucketKey,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("Rate-limit check failed:", error.message);
    return "unavailable";
  }
  return data === true ? "allowed" : "limited";
}

export default {
  fetch: withSupabase(
    { auth: ["publishable"] },
    async (req, ctx) => {
      if (req.method !== "POST") {
        return Response.json(
          { error: "Method not allowed" },
          { status: 405, headers: { Allow: "POST" } },
        );
      }

      if (Number(req.headers.get("content-length") || 0) > MAX_BODY_BYTES) {
        return Response.json({ error: "Request is too large." }, { status: 413 });
      }

      try {
        const rawBody = await req.text();
        if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
          return Response.json({ error: "Request is too large." }, { status: 413 });
        }

        const body = JSON.parse(rawBody) as OrderPayload;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return Response.json({ error: "Invalid request body." }, { status: 400 });
        }
        const name = typeof body.name === "string" ? body.name.trim() : "";
        const email = typeof body.email === "string"
          ? body.email.trim().toLowerCase()
          : "";
        const utr = typeof body.utr === "string" ? body.utr.trim() : "";

        if (!name || name.length < 2 || name.length > 80) {
          return Response.json({ error: "Enter a valid name." }, { status: 400 });
        }
        if (
          !email || email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
          return Response.json({ error: "Enter a valid email address." }, { status: 400 });
        }
        if (!utr || utr.length < 6 || utr.length > 80 || /[\r\n]/.test(utr)) {
          return Response.json({ error: "Enter a valid transaction reference." }, { status: 400 });
        }

        const rateLimit = await consumeRateLimit(
          ctx.supabaseAdmin,
          "submit",
          email,
          5,
          3600,
        );
        if (rateLimit === "unavailable") {
          return Response.json(
            { error: "Order submission is temporarily unavailable. Please try again shortly." },
            { status: 503 },
          );
        }
        if (rateLimit === "limited") {
          return Response.json(
            { error: "Too many submission attempts. Please try again in an hour." },
            { status: 429, headers: { "Retry-After": "3600" } },
          );
        }

        // No download credential is created before approval. tracker-account
        // issues a fresh one only after the payment status is approved.
        const { data, error } = await ctx.supabaseAdmin
          .from("tracker_orders")
          .insert({
            customer_name: name,
            customer_email: email,
            utr_number: utr,
            amount: 149,
            payment_status: "pending",
            download_token_hash: null,
          })
          .select("id, payment_status")
          .single();

        if (error) {
          console.error("Order insert error:", error.message);
          if (error.code === "23505") {
            return Response.json(
              { error: "This transaction reference has already been submitted." },
              { status: 409 },
            );
          }
          return Response.json(
            { error: "Unable to submit your order." },
            { status: 500 },
          );
        }

        return Response.json({
          success: true,
          message: "Order submitted. Payment verification is pending.",
          order_id: data.id,
          status: data.payment_status,
        });
      } catch (error) {
        if (error instanceof SyntaxError) {
          return Response.json({ error: "Invalid JSON request." }, { status: 400 });
        }
        console.error("Submit order error:", error);
        return Response.json(
          { error: "Unable to process this request right now." },
          { status: 500 },
        );
      }
    },
  ),
};
