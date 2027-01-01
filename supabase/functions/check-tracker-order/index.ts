import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface OrderCheckRequest {
  order_id: string;
  email: string;
}

const MAX_BODY_BYTES = 8_192;

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function consumeRateLimit(
  admin: any,
  email: string,
): Promise<"allowed" | "limited" | "unavailable"> {
  const bucketKey = await sha256(`tracker:legacy-check:${email}`);
  const { data, error } = await admin.rpc("consume_tracker_rate_limit", {
    p_bucket_key: bucketKey,
    p_limit: 12,
    p_window_seconds: 900,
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
          { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } },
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
        const body = JSON.parse(rawBody) as OrderCheckRequest;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return Response.json({ error: "Invalid request body." }, { status: 400 });
        }
        const orderId = typeof body.order_id === "string" ? body.order_id.trim() : "";
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
          return Response.json({ error: "Enter a valid order ID." }, { status: 400 });
        }
        if (
          !email || email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
          return Response.json({ error: "Enter a valid email address." }, { status: 400 });
        }

        const rateLimit = await consumeRateLimit(ctx.supabaseAdmin, email);
        if (rateLimit === "unavailable") {
          return Response.json({ error: "Order checks are temporarily unavailable." }, { status: 503 });
        }
        if (rateLimit === "limited") {
          return Response.json(
            { error: "Too many attempts. Please wait 15 minutes and try again." },
            { status: 429, headers: { "Retry-After": "900" } },
          );
        }

        const { data: order, error } = await ctx.supabaseAdmin
          .from("tracker_orders")
          .select("id, amount, payment_status, created_at")
          .eq("id", orderId)
          .eq("customer_email", email)
          .maybeSingle();

        if (error) {
          console.error("Order check error:", error.message);
          return Response.json({ error: "Unable to check order status." }, { status: 500 });
        }
        if (!order) {
          return Response.json({ error: "No matching order found. Check your Order ID and email." }, { status: 404 });
        }

        const status = String(order.payment_status || "pending").toLowerCase();
        return Response.json({
          success: true,
          order_id: order.id,
          amount: order.amount,
          payment_status: status,
          created_at: order.created_at,
          message: status === "approved"
            ? "Payment approved. Your download is ready."
            : status === "rejected"
            ? "Payment was rejected. Please contact support."
            : "Your payment verification is pending.",
        }, { headers: { "Cache-Control": "no-store" } });
      } catch (error) {
        if (error instanceof SyntaxError) {
          return Response.json({ error: "Invalid JSON request." }, { status: 400 });
        }
        console.error("Order check error:", error);
        return Response.json({ error: "Unable to process this request right now." }, { status: 500 });
      }
    },
  ),
};
