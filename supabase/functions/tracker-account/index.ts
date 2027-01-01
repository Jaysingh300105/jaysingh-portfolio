import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function makeDownloadToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse({
        success: false,
        error: "Server configuration is incomplete. Contact support.",
      }, 500);
    }

    const authorization = request.headers.get("Authorization") || "";
    const accessToken = authorization.replace(/^Bearer\s+/i, "").trim();
    if (!accessToken) {
      return jsonResponse({ success: false, error: "Please sign in again." }, 401);
    }

    // Validate the caller's OTP-authenticated access token with Supabase Auth.
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
    const verifiedEmail = authData.user?.email?.trim().toLowerCase();
    if (authError || !verifiedEmail) {
      return jsonResponse({ success: false, error: "Your login session expired. Please sign in again." }, 401);
    }

    // Service role is used only server-side, after identity verification.
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "list") {
      const { data, error } = await admin
        .from("tracker_orders")
        .select("id, customer_name, customer_email, amount, payment_status, created_at")
        .eq("customer_email", verifiedEmail)
        .order("created_at", { ascending: false })
        .limit(25);
      if (error) {
        console.error("tracker-account list query failed:", error.message);
        return jsonResponse({ success: false, error: "Unable to load purchases right now." }, 500);
      }
      return jsonResponse({ success: true, orders: data || [] });
    }

    if (action === "recover") {
      const orderId = String(body.order_id || "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
        return jsonResponse({ success: false, error: "Invalid order reference." }, 400);
      }

      const { data: order, error: orderError } = await admin
        .from("tracker_orders")
        .select("id, customer_email, payment_status")
        .eq("id", orderId)
        .maybeSingle();

      if (orderError) {
        console.error("tracker-account order lookup failed:", orderError.message);
        return jsonResponse({ success: false, error: "Unable to verify this purchase." }, 500);
      }
      if (!order || String(order.customer_email || "").trim().toLowerCase() !== verifiedEmail) {
        return jsonResponse({ success: false, error: "This purchase is not linked to the signed-in email." }, 404);
      }
      if (String(order.payment_status || "").toLowerCase() !== "approved") {
        return jsonResponse({ success: false, error: "Download becomes available only after payment approval." }, 403);
      }

      // Rotate the previous credential. The raw token is returned only once to this verified session.
      const downloadToken = makeDownloadToken();
      const downloadTokenHash = await hashToken(downloadToken);
      const { error: updateError } = await admin
        .from("tracker_orders")
        .update({ download_token_hash: downloadTokenHash })
        .eq("id", orderId)
        .eq("customer_email", verifiedEmail)
        .eq("payment_status", "approved");

      if (updateError) {
        console.error("tracker-account token rotation failed:", updateError.message);
        return jsonResponse({ success: false, error: "Could not prepare the secure download. Please try again." }, 500);
      }
      return jsonResponse({ success: true, download_token: downloadToken });
    }

    return jsonResponse({ success: false, error: "Unsupported account action." }, 400);
  } catch (error) {
    console.error("tracker-account unexpected error:", error);
    return jsonResponse({ success: false, error: "Unexpected server error. Please try again." }, 500);
  }
});
