
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface OrderCheckRequest {
  order_id: string;
  email: string;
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
        const body = await req.json() as OrderCheckRequest;

        const orderId = body.order_id?.trim();
        const email = body.email?.trim().toLowerCase();

        if (
          !orderId ||
          !/^[0-9a-f-]{36}$/i.test(orderId)
        ) {
          return Response.json(
            { error: "Enter a valid order ID." },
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

        const { data: order, error } = await ctx.supabaseAdmin
          .from("tracker_orders")
          .select("id, amount, payment_status, created_at")
          .eq("id", orderId)
          .eq("customer_email", email)
          .maybeSingle();

        if (error) {
          console.error("Order check error:", error);

          return Response.json(
            { error: "Unable to check order status." },
            { status: 500 }
          );
        }

        if (!order) {
          return Response.json(
            { error: "No matching order found. Check your Order ID and email." },
            { status: 404 }
          );
        }

        return Response.json({
          success: true,
          order_id: order.id,
          amount: order.amount,
          payment_status: order.payment_status,
          created_at: order.created_at,
          message:
            order.payment_status === "approved"
              ? "Payment approved. Your download is ready."
              : order.payment_status === "rejected"
              ? "Payment was rejected. Please contact support."
              : "Your payment verification is pending."
        });

      } catch (error) {
        console.error("Order check error:", error);

        return Response.json(
          { error: "Invalid request." },
          { status: 400 }
        );
      }
    }
  )
};
