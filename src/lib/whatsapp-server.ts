import { createClient } from "@supabase/supabase-js";

type DeliveryMode = "disabled" | "test" | "live";
type Recipient = {
  recipientId: string;
  phone: string;
  branchId: string;
  brandId: string;
  brandName: string;
  message: string;
  phoneNumberId: string;
  templateName: string;
  templateLanguage: string;
};

export function whatsappConfiguration(): { mode: DeliveryMode; error: string | null; appUrl: string | null } {
  const mode = process.env.WHATSAPP_DELIVERY_MODE ?? "disabled";
  if (mode === "disabled") return { mode, error: "WhatsApp delivery is disabled on this server.", appUrl: null };
  if (mode !== "test" && mode !== "live") return { mode: "disabled", error: "Invalid WhatsApp delivery mode.", appUrl: null };
  if (mode === "live" && (process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV !== "production")) {
    return { mode: "disabled", error: "Live WhatsApp delivery is allowed only on the Vercel production deployment.", appUrl: null };
  }
  const rawUrl = process.env.WHATSAPP_APP_URL;
  let url: URL;
  try {
    if (!rawUrl) throw new Error("Missing URL");
    url = new URL(rawUrl);
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (mode === "live" && (url.protocol !== "https:" || url.hostname === "localhost" || url.hostname.endsWith(".localhost"))) ||
      (mode === "test" && !["https:", "http:"].includes(url.protocol))) throw new Error("Invalid URL");
  } catch {
    return { mode, error: "Configure a valid WhatsApp application URL.", appUrl: null };
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { mode, error: "WhatsApp delivery requires server-side Supabase credentials.", appUrl: null };
  }
  if (mode === "live" && (!process.env.WHATSAPP_META_ACCOUNTS || !/^v\d+\.\d+$/.test(process.env.WHATSAPP_META_API_VERSION ?? ""))) {
    return { mode, error: "Configure the Meta accounts and API version.", appUrl: null };
  }
  return { mode, error: null, appUrl: url.origin };
}

export function whatsappAccount(brandId: string, phoneNumberId: string): { accessToken: string } | null {
  try {
    const accounts: unknown = JSON.parse(process.env.WHATSAPP_META_ACCOUNTS ?? "{}");
    if (!accounts || typeof accounts !== "object" || Array.isArray(accounts)) return null;
    const account: unknown = Reflect.get(accounts, brandId);
    if (!account || typeof account !== "object") return null;
    const configuredId: unknown = Reflect.get(account, "phoneNumberId");
    const accessToken: unknown = Reflect.get(account, "accessToken");
    return configuredId === phoneNumberId && typeof accessToken === "string" && accessToken.length > 0 ? { accessToken } : null;
  } catch {
    return null;
  }
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server-side Supabase credentials are missing.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function deliverNextWhatsappRecipient(jobId: string): Promise<boolean> {
  const supabase = serviceClient();
  const { data, error } = await supabase.rpc("claim_whatsapp_recipient", { p_job_id: jobId });
  if (error) throw new Error("Could not claim the next WhatsApp recipient.");
  if (!data) return false;
  const recipient = data as Recipient;
  const configuration = whatsappConfiguration();
  let status: "accepted" | "failed" | "test" | "unknown" = "failed";
  let reference: string | null = null;
  let failure: string | null = null;
  if (configuration.error || !configuration.appUrl) {
    failure = configuration.error ?? "WhatsApp delivery is not configured.";
  } else if (configuration.mode === "test") {
    status = "test";
  } else if (configuration.mode === "live") {
    const account = whatsappAccount(recipient.brandId, recipient.phoneNumberId);
    if (!account) {
      const result = await supabase.rpc("finish_whatsapp_recipient", {
        p_recipient_id: recipient.recipientId, p_status: "failed", p_reference: null,
        p_error: "No Meta account is authorized for this bakery and phone number.",
      });
      if (result.error) throw new Error("Could not record the WhatsApp delivery result.");
      return true;
    }
    const link = new URL("/", configuration.appUrl);
    link.searchParams.set("view", "deals");
    link.searchParams.set("branch", recipient.branchId);
    try {
      const response = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_META_API_VERSION}/${recipient.phoneNumberId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${account.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: recipient.phone.slice(1),
          type: "template",
          template: {
            name: recipient.templateName,
            language: { code: recipient.templateLanguage },
            components: [{ type: "body", parameters: [
              { type: "text", text: recipient.brandName },
              { type: "text", text: recipient.message },
              { type: "text", text: link.toString() },
            ] }],
          },
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) {
        const payload = (await response.json()) as { messages?: { id?: string }[] };
        if (payload.messages?.[0]?.id) {
          status = "accepted";
          reference = payload.messages[0].id;
        } else {
          status = "unknown";
          failure = "Meta returned an unexpected response; delivery is unknown.";
        }
      } else {
        status = response.status >= 500 ? "unknown" : "failed";
        failure = `Meta returned HTTP ${response.status}.`;
      }
    } catch {
      status = "unknown";
      failure = "Meta request failed or timed out; delivery is unknown.";
    }
  }
  const result = await supabase.rpc("finish_whatsapp_recipient", {
    p_recipient_id: recipient.recipientId, p_status: status, p_reference: reference, p_error: failure,
  });
  if (result.error) throw new Error("Could not record the WhatsApp delivery result.");
  return true;
}
