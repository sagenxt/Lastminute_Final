import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { demoConfig, demoPersonas, validDemoMemberships, type DemoPersona } from "@/lib/qa-demo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const testerCookie = "__Host-lastminute-qa-tester";
const noStore = { "Cache-Control": "private, no-store" };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: noStore });

function client() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function authorizedTester(ids: string[]) {
  const token = (await cookies()).get(testerCookie)?.value;
  if (!token) return false;
  const { data, error } = await client().auth.getUser(token);
  return !error && !!data.user && ids.includes(data.user.id);
}

export async function GET(request: Request) {
  const config = demoConfig(process.env, request.url);
  if (!config) return reply({ enabled: false });
  try {
    const unlocked = await authorizedTester(config.testerIds);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    const canUnlock = !error && !!data.user && config.testerIds.includes(data.user.id);
    return reply({ enabled: unlocked || canUnlock, unlocked, canUnlock });
  } catch {
    console.error("QA demo status failed.");
    return reply({ error: "Could not check QA demo access." }, 503);
  }
}

export async function POST(request: Request) {
  const config = demoConfig(process.env, request.url);
  if (!config) return reply({ error: "Not available." }, 404);
  if (request.headers.get("origin") !== config.origin) return reply({ error: "Invalid request origin." }, 403);
  try {
    const body = await request.json().catch(() => null);
    const parsed = z.discriminatedUnion("action", [
      z.object({ action: z.literal("unlock") }),
      z.object({ action: z.literal("select"), persona: z.enum(Object.keys(demoPersonas) as [DemoPersona, ...DemoPersona[]]) }),
    ]).safeParse(body);
    if (!parsed.success) return reply({ error: "Invalid request." }, 400);
    const supabase = await createSupabaseServerClient();
    if (parsed.data.action === "unlock") {
      const { data: user, error } = await supabase.auth.getUser();
      if (error || !user.user || !config.testerIds.includes(user.user.id)) return reply({ error: "QA tester authorization required." }, 403);
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session.session || session.session.user.id !== user.user.id) return reply({ error: "Sign in again to unlock QA." }, 401);
      (await cookies()).set(testerCookie, session.session.access_token, {
        httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 15 * 60,
      });
      return reply({ unlocked: true });
    }
    if (!await authorizedTester(config.testerIds)) return reply({ error: "QA tester authorization expired. Sign in again." }, 403);
    const persona = parsed.data.persona;
    const identity = config.accounts[persona];
    if (!identity) return reply({ error: "This QA persona is not configured." }, 503);
    const expected = demoPersonas[persona];
    if ("email" in expected && (!("email" in identity) || identity.email.toLowerCase() !== expected.email)) {
      return reply({ error: "This QA persona is assigned to the wrong account." }, 403);
    }
    if ("phone" in expected && (!("phone" in identity) || identity.phone !== expected.phone)) {
      return reply({ error: "This QA persona is assigned to the wrong account." }, 403);
    }
    if (!("phone" in expected) && !("email" in identity)) return reply({ error: "This QA persona is misconfigured." }, 503);
    const auth = client();
    const signIn = "email" in identity
      ? await auth.auth.signInWithPassword({ email: identity.email, password: identity.password })
      : await auth.auth.signInWithPassword({ phone: identity.phone, password: identity.password });
    if (signIn.error || !signIn.data.user || !signIn.data.session || signIn.data.user.id !== identity.userId) {
      console.error("QA demo persona authentication failed", { persona });
      return reply({ error: "Could not sign in to this QA persona. Check its configuration." }, 503);
    }
    const role = await auth.rpc("get_my_persona");
    if (role.error || role.data !== demoPersonas[persona].role) return reply({ error: "This QA persona has an unexpected role." }, 403);
    if (demoPersonas[persona].role === "staff") {
      const memberships = await auth.from("business_memberships").select("branch_id,role").eq("user_id", identity.userId).eq("is_active", true);
      const branchId = "email" in identity ? identity.branchId : undefined;
      if (memberships.error || !validDemoMemberships(branchId, memberships.data ?? [])) {
        return reply({ error: "This QA persona does not have the expected branch-only access." }, 403);
      }
      const branch = await auth.from("branches").select("id").eq("id", branchId!).eq("slug", persona).maybeSingle();
      if (branch.error || !branch.data) return reply({ error: "This QA persona is assigned to the wrong branch." }, 403);
    }
    const result = await supabase.auth.setSession({
      access_token: signIn.data.session.access_token,
      refresh_token: signIn.data.session.refresh_token,
    });
    if (result.error) {
      console.error("QA demo session installation failed");
      return reply({ error: "Could not start the QA session." }, 503);
    }
    return reply({ success: true });
  } catch {
    console.error("QA demo request failed.");
    return reply({ error: "QA demo login is unavailable." }, 503);
  }
}

export async function DELETE(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ error: "Invalid request origin." }, 403);
  (await cookies()).delete(testerCookie);
  return reply({ success: true });
}
