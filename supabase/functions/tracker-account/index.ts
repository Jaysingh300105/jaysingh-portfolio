import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

const MAX_BODY_BYTES = 8_192;

async function hashRateKey(scope: string, identifier: string): Promise<string> {
  const value = new TextEncoder().encode(`tracker:${scope}:${identifier}`);
  const digest = await crypto.subtle.digest("SHA-256", value);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function consumeRateLimit(
  admin: ReturnType<typeof createClient>,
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

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed." }, 405, { Allow: "POST" });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ success: false, error: "Request is too large." }, 413);
  }

  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ success: false, error: "Request is too large." }, 413);
    }

    const body = JSON.parse(rawBody);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ success: false, error: "Invalid request body." }, 400);
    }
    if (String(body.action || "") !== "check") {
      return jsonResponse({ success: false, error: "Unsupported action." }, 400);
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const utr = typeof body.utr === "string" ? body.utr.trim() : "";
    if (
      !email || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      utr.length < 6 || utr.length > 80 || /[\r\n]/.test(utr)
    ) {
      return jsonResponse({ success: false, error: "Enter the purchase email and valid UTR / transaction ID." }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) {
      console.error("Required Supabase server environment variables are missing.");
      return jsonResponse({ success: false, error: "Server configuration is incomplete. Contact support." }, 500);
    }

    const admin = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const rateLimit = await consumeRateLimit(admin, "account-check", email, 12, 900);
    if (rateLimit === "unavailable") {
      return jsonResponse({ success: false, error: "Status checking is temporarily unavailable. Please try again shortly." }, 503);
    }
    if (rateLimit === "limited") {
      return jsonResponse(
        { success: false, error: "Too many attempts. Please wait 15 minutes and try again." },
        429,
        { "Retry-After": "900" },
      );
    }

    const { data: order, error } = await admin.from("tracker_orders")
      .select("id, customer_email, utr_number, amount, payment_status, created_at")
      .eq("customer_email", email)
      .eq("utr_number", utr)
      .maybeSingle();

    if (error) {
      console.error("tracker-account lookup failed:", error.message);
      return jsonResponse({ success: false, error: "Unable to check this purchase right now. Please try again." }, 500);
    }
    if (!order) {
      return jsonResponse({ success: false, error: "No purchase matched these details. Check the email and UTR entered at checkout." }, 404);
    }

    const status = String(order.payment_status || "pending").toLowerCase();
    const safeOrder: Record<string, unknown> = {
      id: order.id,
      amount: order.amount,
      payment_status: status,
      created_at: order.created_at,
    };

    if (status === "approved") {
      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, "0")).join("");
      const tokenHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const tokenHashHex = Array.from(new Uint8Array(tokenHash), (b) => b.toString(16).padStart(2, "0")).join("");

      const { data: updated, error: updateError } = await admin.from("tracker_orders")
        .update({ download_token_hash: tokenHashHex })
        .eq("id", order.id)
        .eq("customer_email", email)
        .eq("utr_number", utr)
        .eq("payment_status", "approved")
        .select("id")
        .maybeSingle();

      if (updateError || !updated) {
        console.error("tracker-account token rotation failed:", updateError?.message || "No approved row updated");
        return jsonResponse({ success: false, error: "Could not prepare the secure download. Please try again." }, 500);
      }
      safeOrder.download_token = token;
    }

    return jsonResponse({ success: true, order: safeOrder });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonResponse({ success: false, error: "Invalid JSON request." }, 400);
    }
    console.error("tracker-account unexpected error:", error);
    return jsonResponse({ success: false, error: "Unexpected server error. Please try again." }, 500);
  }
});
