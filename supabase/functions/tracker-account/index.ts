import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
function makeDownloadToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
}
async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ success:false, error:"Method not allowed." },405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return jsonResponse({ success:false, error:"Server configuration is incomplete. Contact support." },500);
    const body = await request.json().catch(() => ({}));
    if (String(body.action || "") !== "check") return jsonResponse({ success:false, error:"Unsupported action." },400);
    const email = String(body.email || "").trim().toLowerCase();
    const utr = String(body.utr || "").trim();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || utr.length < 6 || utr.length > 80)
      return jsonResponse({ success:false, error:"Enter the purchase email and valid UTR / transaction ID." },400);
    const admin = createClient(url,key,{ auth:{ persistSession:false, autoRefreshToken:false } });
    const { data: order, error } = await admin.from("tracker_orders")
      .select("id, customer_email, utr_number, amount, payment_status, created_at")
      .eq("customer_email",email).eq("utr_number",utr).maybeSingle();
    if (error) {
      console.error("tracker-account lookup failed:",error.message);
      return jsonResponse({ success:false, error:"Unable to check this purchase right now. Please try again." },500);
    }
    if (!order) return jsonResponse({ success:false, error:"No purchase matched these details. Check the email and UTR entered at checkout." },404);
    const status = String(order.payment_status || "pending").toLowerCase();
    const safeOrder: Record<string,unknown> = { id:order.id, amount:order.amount, payment_status:status, created_at:order.created_at };
    if (status === "approved") {
      const token = makeDownloadToken();
      const tokenHash = await hashToken(token);
      const { data: updated, error: updateError } = await admin.from("tracker_orders")
        .update({ download_token_hash:tokenHash }).eq("id",order.id).eq("customer_email",email)
        .eq("utr_number",utr).ilike("payment_status","approved").select("id").maybeSingle();
      if (updateError || !updated) {
        console.error("tracker-account token rotation failed:",updateError?.message || "No approved row updated");
        return jsonResponse({ success:false, error:"Could not prepare the secure download. Please try again." },500);
      }
      safeOrder.download_token = token;
    }
    return jsonResponse({ success:true, order:safeOrder });
  } catch (error) {
    console.error("tracker-account unexpected error:",error);
    return jsonResponse({ success:false, error:"Unexpected server error. Please try again." },500);
  }
});
