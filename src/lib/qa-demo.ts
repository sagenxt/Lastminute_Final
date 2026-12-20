import { z } from "zod";

export const demoPersonas = {
  admin: { label: "Super Admin", role: "admin" },
  owner: { label: "Bakery Owner", role: "owner" },
  alkapuri: { label: "Alkapuri", role: "staff", email: "staff4@lastminute.local" },
  kothapet: { label: "Kothapet", role: "staff", email: "staff3@lastminute.local" },
  mansoorabad: { label: "Mansoorabad", role: "staff", email: "staff2@lastminute.local" },
  uppal: { label: "Uppal", role: "staff", email: "staff1@lastminute.local" },
  customer1: { label: "Customer 1", role: "customer", phone: "+919000000001" },
  customer2: { label: "Customer 2", role: "customer", phone: "+919000000002" },
} as const;

export type DemoPersona = keyof typeof demoPersonas;
const uuid = z.string().uuid();
const account = z.union([
  z.object({ method: z.literal("password"), email: z.string().email(), password: z.string().min(1), userId: uuid, branchId: uuid.optional() }),
  z.object({ method: z.literal("password"), phone: z.string().regex(/^\+[1-9]\d{7,14}$/), password: z.string().min(1), userId: uuid }),
]);

export function demoConfig(env: NodeJS.ProcessEnv, requestUrl: string) {
  if (env.VERCEL_ENV !== "preview" || env.QA_DEMO_ENABLED !== "true") return null;
  try {
    const app = new URL(env.QA_DEMO_ORIGIN ?? "");
    const request = new URL(requestUrl);
    const supabase = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    const expected = new URL(env.QA_DEMO_SUPABASE_URL ?? "");
    if (app.protocol !== "https:" || app.origin !== app.href.replace(/\/$/, "") ||
        request.origin !== app.origin || supabase.protocol !== "https:" || supabase.href !== `${supabase.origin}/` ||
        !supabase.hostname.endsWith(".supabase.co") || supabase.href !== expected.href ||
        !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
    const testerIds = z.array(uuid).min(1).parse(JSON.parse(env.QA_DEMO_TESTER_IDS ?? "null"));
    const accounts = z.partialRecord(z.enum(Object.keys(demoPersonas) as [DemoPersona, ...DemoPersona[]]), account)
      .parse(JSON.parse(env.QA_DEMO_ACCOUNTS ?? "{}"));
    return { origin: app.origin, testerIds, accounts };
  } catch {
    return null;
  }
}

export function validDemoMemberships(branchId: string | undefined, memberships: { branch_id: string | null; role: string }[]) {
  return Boolean(branchId && memberships.length && memberships.every(
    (membership) => membership.branch_id === branchId && membership.role === "staff",
  ));
}
