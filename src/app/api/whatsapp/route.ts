import { NextResponse } from "next/server";
import { z } from "zod";
import { start } from "workflow/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { whatsappAccount, whatsappConfiguration } from "@/lib/whatsapp-server";
import { sendWhatsappDeal } from "@/workflows/whatsapp";

const uuid = z.string().uuid();
const accountScope = z.object({ brandId: uuid, phoneNumberId: z.string().regex(/^[0-9]+$/) });
const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("platform"), enabled: z.boolean() }),
  z.object({
    action: z.literal("brand"), brandId: uuid, enabled: z.boolean(),
    phoneNumberId: z.string().max(30), templateName: z.string().max(100),
    templateLanguage: z.string().max(6), estimatedRatePaise: z.number().int().min(0).max(1_000_000).nullable(),
  }),
  z.object({
    action: z.literal("preview"), branchId: z.union([uuid, z.literal("all")]), variantId: uuid,
    endsAt: z.string().datetime({ offset: true }), discountType: z.enum(["price", "percent"]),
    discountValue: z.number().int().positive().max(2_000_000_000),
  }),
  z.object({ action: z.literal("prepare"), offerId: uuid.nullable(), campaignId: uuid.nullable(), message: z.string().trim().min(1).max(500) }),
  z.object({ action: z.literal("confirm"), jobId: uuid, recipientCount: z.number().int().positive(), estimatedCostPaise: z.number().int().nonnegative() }),
  z.object({ action: z.literal("resume"), jobId: uuid }),
  z.object({ action: z.literal("consent"), branchId: uuid, optedIn: z.boolean() }),
]);

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to manage WhatsApp." }, { status: 401 });
    const jobId = new URL(request.url).searchParams.get("jobId");
    const consentBranchId = new URL(request.url).searchParams.get("consentBranchId");
    if (jobId && !uuid.safeParse(jobId).success) return NextResponse.json({ error: "Invalid notification." }, { status: 400 });
    if (consentBranchId && !uuid.safeParse(consentBranchId).success) return NextResponse.json({ error: "Invalid branch." }, { status: 400 });
    const result = consentBranchId
      ? await supabase.rpc("my_whatsapp_consent", { p_branch_id: consentBranchId })
      : jobId
      ? await supabase.rpc("whatsapp_job_status", { p_job_id: jobId })
      : await supabase.rpc("whatsapp_settings");
    if (result.error) {
      if (result.error.code === "PGRST202") return NextResponse.json({ error: "WhatsApp requires a database update." }, { status: 503 });
      return NextResponse.json({ error: result.error.message }, { status: result.error.code === "42501" ? 403 : 409 });
    }
    const configuration = whatsappConfiguration();
    return NextResponse.json({ data: result.data, mode: configuration.mode, configurationError: configuration.error, appUrl: configuration.appUrl }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("WhatsApp settings request failed", error);
    return NextResponse.json({ error: "Could not load WhatsApp settings." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "WhatsApp details are invalid." }, { status: 400 });
  const body = parsed.data;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to manage WhatsApp." }, { status: 401 });
    let result;
    switch (body.action) {
      case "platform":
        result = await supabase.rpc("set_whatsapp_platform", { p_enabled: body.enabled });
        break;
      case "brand":
        result = await supabase.rpc("set_whatsapp_brand", {
          p_brand_id: body.brandId, p_enabled: body.enabled, p_phone_number_id: body.phoneNumberId,
          p_template_name: body.templateName, p_template_language: body.templateLanguage,
          p_estimated_rate_paise: body.estimatedRatePaise,
        });
        break;
      case "preview":
        result = await supabase.rpc("whatsapp_preview", {
          p_branch_id: body.branchId === "all" ? null : body.branchId, p_variant_id: body.variantId,
          p_ends_at: body.endsAt, p_discount_type: body.discountType, p_discount_value: body.discountValue,
        });
        break;
      case "prepare":
        result = await supabase.rpc("prepare_whatsapp_job", {
          p_offer_id: body.offerId, p_all_deal_id: body.campaignId, p_message: body.message,
        });
        break;
      case "confirm":
      case "resume": {
        const configuration = whatsappConfiguration();
        if (configuration.error) return NextResponse.json({ error: configuration.error }, { status: 503 });
        const job = await supabase.rpc("whatsapp_job_status", { p_job_id: body.jobId });
        if (job.error) return NextResponse.json({ error: job.error.message }, { status: 403 });
        const scope = accountScope.extend({ status: z.string() }).safeParse(job.data);
        if (!scope.success) return NextResponse.json({ error: "Could not verify notification status." }, { status: 503 });
        if (configuration.mode === "live" && !whatsappAccount(scope.data.brandId, scope.data.phoneNumberId)) {
          return NextResponse.json({ error: "No Meta account is authorized for this bakery and phone number." }, { status: 503 });
        }
        if (body.action === "confirm") {
          result = await supabase.rpc("confirm_whatsapp_job", {
            p_job_id: body.jobId, p_recipient_count: body.recipientCount, p_estimated_cost: body.estimatedCostPaise,
          });
        } else {
          if (!["queued", "running"].includes(scope.data.status)) {
            return NextResponse.json({ error: "This notification cannot be resumed; check its current status." }, { status: 409 });
          }
          result = job;
        }
        if (!result.error) {
          try {
            await start(sendWhatsappDeal, [body.jobId]);
          } catch (error) {
            console.error("Could not start WhatsApp workflow", error);
            return NextResponse.json({ error: "The deal was published, but notification scheduling could not be confirmed.", jobId: body.jobId, schedulingUnknown: true }, { status: 503 });
          }
        }
        break;
      }
      case "consent":
        result = await supabase.rpc("set_my_whatsapp_consent", { p_branch_id: body.branchId, p_opted_in: body.optedIn });
        break;
    }
    if (result.error) {
      if (result.error.code === "PGRST202") return NextResponse.json({ error: "WhatsApp requires a database update." }, { status: 503 });
      return NextResponse.json({ error: result.error.message }, { status: result.error.code === "42501" ? 403 : 409 });
    }
    const configuration = whatsappConfiguration();
    const scope = body.action === "preview" ? accountScope.safeParse(result.data) : null;
    const accountError = configuration.mode === "live" && scope &&
      (!scope.success || !whatsappAccount(scope.data.brandId, scope.data.phoneNumberId))
      ? "No Meta account is authorized for this bakery and phone number." : null;
    return NextResponse.json({ data: result.data, mode: configuration.mode, configurationError: configuration.error ?? accountError, appUrl: configuration.appUrl });
  } catch (error) {
    console.error("WhatsApp request failed", error);
    return NextResponse.json({ error: "WhatsApp service is unavailable." }, { status: 503 });
  }
}
