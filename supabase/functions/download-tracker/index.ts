
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface DownloadRequest {
  order_id: string;
  download_token: string;
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);

  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default {
  fetch: withSupabase(
    { auth: ["publishable"] },
    async (req, ctx) => {
      if (req.method !== "POST") {
        return Response.json(
          { error: "Method not allowed" },
          { status: 405 }
        );
      }

      try {
        const body = await req.json() as DownloadRequest;

        const orderId = body.order_id?.trim();
        const token = body.download_token?.trim();

        if (
          !orderId ||
          !/^[0-9a-f-]{36}$/i.test(orderId) ||
          !token ||
          !/^[0-9a-f]{64}$/i.test(token)
        ) {
          return Response.json(
            { error: "Invalid request credentials." },
            { status: 400 }
          );
        }

        const { data: order, error } = await ctx.supabaseAdmin
          .from("tracker_orders")
          .select("id, payment_status, download_token_hash")
          .eq("id", orderId)
          .maybeSingle();

        if (error) {
          console.error("Order lookup failed:", error);
          return Response.json(
            { error: "Unable to verify order." },
            { status: 500 }
          );
        }

        if (!order) {
          return Response.json(
            { error: "Order not found." },
            { status: 404 }
          );
        }

        if (order.payment_status !== "approved") {
          return Response.json(
            { error: "Payment is not approved yet." },
            { status: 403 }
          );
        }

        const submittedHash = await sha256(token);
        const storedHash = String(
          order.download_token_hash ?? ""
        ).trim().toLowerCase();

        if (
          !storedHash ||
          storedHash !== submittedHash
        ) {
          return Response.json(
            { error: "Invalid download credentials." },
            { status: 403 }
          );
        }

        const { data: file, error: fileError } =
          await ctx.supabaseAdmin.storage
            .from("Tracker Files")
            .createSignedUrl(
              "2027 TRACKER.xlsx",
              300,
              { download: "2027 TRACKER.xlsx" }
            );

        if (fileError || !file?.signedUrl) {
          console.error("Storage error:", fileError);
          return Response.json(
            { error: "Unable to generate download link." },
            { status: 500 }
          );
        }

        return Response.json({
          success: true,
          message: "Download link generated successfully.",
          download_url: file.signedUrl,
          expires_in_seconds: 300
        });

      } catch (error) {
        console.error("Download error:", error);
        return Response.json(
          { error: "Invalid request." },
          { status: 400 }
        );
      }
    }
  )
};
