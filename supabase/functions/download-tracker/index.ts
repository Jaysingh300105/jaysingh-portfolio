import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface DownloadRequest {
  order_id: string;
  download_token: string;
}

const MAX_BODY_BYTES = 8_192;

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function consumeRateLimit(
  admin: any,
  orderId: string,
): Promise<"allowed" | "limited" | "unavailable"> {
  const bucketKey = await sha256(`tracker:download:${orderId.toLowerCase()}`);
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
        const body = JSON.parse(rawBody) as DownloadRequest;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return Response.json({ error: "Invalid request body." }, { status: 400 });
        }
        const orderId = typeof body.order_id === "string" ? body.order_id.trim() : "";
        const token = typeof body.download_token === "string" ? body.download_token.trim() : "";

        if (
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId) ||
          !/^[0-9a-f]{64}$/i.test(token)
        ) {
          return Response.json({ error: "Invalid request credentials." }, { status: 400 });
        }

        const rateLimit = await consumeRateLimit(ctx.supabaseAdmin, orderId);
        if (rateLimit === "unavailable") {
          return Response.json({ error: "Downloads are temporarily unavailable. Please try again shortly." }, { status: 503 });
        }
        if (rateLimit === "limited") {
          return Response.json(
            { error: "Too many download attempts. Please wait 15 minutes and try again." },
            { status: 429, headers: { "Retry-After": "900" } },
          );
        }

        const { data: order, error } = await ctx.supabaseAdmin
          .from("tracker_orders")
          .select("id, payment_status, download_token_hash")
          .eq("id", orderId)
          .maybeSingle();

        if (error) {
          console.error("Order lookup failed:", error.message);
          return Response.json({ error: "Unable to verify order." }, { status: 500 });
        }
        if (!order) {
          return Response.json({ error: "Invalid download credentials." }, { status: 403 });
        }
        if (order.payment_status !== "approved") {
          return Response.json({ error: "Payment is not approved yet." }, { status: 403 });
        }

        const submittedHash = await sha256(token);
        const storedHash = String(order.download_token_hash ?? "").trim().toLowerCase();
        if (!storedHash || storedHash !== submittedHash) {
          return Response.json({ error: "Invalid download credentials." }, { status: 403 });
        }

        const { data: file, error: fileError } = await ctx.supabaseAdmin.storage
          .from("Tracker Files")
          .createSignedUrl("2027 TRACKER.xlsx", 300, {
            download: "2027 TRACKER.xlsx",
          });

        if (fileError || !file?.signedUrl) {
          console.error("Storage error:", fileError?.message || "No signed URL returned");
          return Response.json({ error: "Unable to generate download link." }, { status: 500 });
        }

        return Response.json({
          success: true,
          message: "Download link generated successfully.",
          download_url: file.signedUrl,
          expires_in_seconds: 300,
        }, { headers: { "Cache-Control": "no-store" } });
      } catch (error) {
        if (error instanceof SyntaxError) {
          return Response.json({ error: "Invalid JSON request." }, { status: 400 });
        }
        console.error("Download error:", error);
        return Response.json({ error: "Unable to process this request right now." }, { status: 500 });
      }
    },
  ),
};
