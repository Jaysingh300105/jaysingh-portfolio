
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface OrderPayload {
  name: string;
  email: string;
  utr: string;
}

// Generate a secure 32-byte random token (64 hexadecimal characters).
function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// Convert the original token into its SHA-256 hexadecimal hash.
async function hashToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", bytes);

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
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
        const body = await req.json() as OrderPayload;

        const name = body.name?.trim();
        const email = body.email?.trim().toLowerCase();
        const utr = body.utr?.trim();

        // Validate customer details.
        if (!name || name.length < 2 || name.length > 80) {
          return Response.json(
            { error: "Enter a valid name." },
            { status: 400 }
          );
        }

        if (
          !email ||
          email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
          return Response.json(
            { error: "Enter a valid email address." },
            { status: 400 }
          );
        }

        if (!utr || utr.length < 6 || utr.length > 40) {
          return Response.json(
            { error: "Enter a valid transaction reference." },
            { status: 400 }
          );
        }

        // Generate token and hash separately.
        const downloadToken = generateToken();
        const downloadTokenHash = await hashToken(downloadToken);

        // Save ONLY the hash, never the original token.
        const { data, error } = await ctx.supabaseAdmin
          .from("tracker_orders")
          .insert({
            customer_name: name,
            customer_email: email,
            utr_number: utr,
            amount: 149,
            payment_status: "pending",
            download_token_hash: downloadTokenHash,
          })
          .select("id, payment_status, download_token_hash")
          .single();

        if (error) {
          console.error("Order insert error:", error);

          if (error.code === "23505") {
            return Response.json(
              {
                error: "This transaction reference has already been submitted."
              },
              { status: 409 }
            );
          }

          return Response.json(
            { error: "Unable to submit your order." },
            { status: 500 }
          );
        }

        // Verify the database returned the exact SHA-256 hash.
        const storedHash = String(
          data.download_token_hash ?? ""
        ).trim().toLowerCase();

        if (
          storedHash.length !== 64 ||
          storedHash !== downloadTokenHash
        ) {
          console.error("Token integrity verification failed:", {
            orderId: data.id,
            hashLength: storedHash.length,
            hashMatches: storedHash === downloadTokenHash,
          });

          return Response.json(
            {
              error: "Order created, but token verification failed. Contact support.",
              order_id: data.id,
            },
            { status: 500 }
          );
        }

        // Return the original token only to the customer.
        return Response.json({
          success: true,
          message: "Order submitted. Payment verification is pending.",
          order_id: data.id,
          download_token: downloadToken,
          status: data.payment_status,
        });

      } catch (error) {
        console.error("Submit order error:", error);

        return Response.json(
          { error: "Invalid request." },
          { status: 400 }
        );
      }
    }
  ),
};
