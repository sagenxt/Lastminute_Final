import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9-]+$/),
  address: z.string().trim().min(1).max(300),
  phone: z.string().trim().max(30).nullable(),
  opensAt: z.string().regex(/^\d{2}:\d{2}$/),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/),
  isOrderingOpen: z.boolean(),
  status: z.enum(["draft", "published", "paused", "archived"]),
});

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    const { data: persona } = userData.user && !authError
      ? await supabase.rpc("get_my_persona")
      : { data: null };
    const isAdmin = persona === "admin";
    const query = supabase
      .from("branches")
      .select("id,name,slug,address,phone,opens_at,closes_at,is_ordering_open,status")
      .order("name");
    if (!isAdmin) query.eq("status", "published");
    const { data, error } = await query;
    if (error) {
      console.error("Branch list query failed", error);
      return NextResponse.json({ error: "Could not load branches." }, { status: 500 });
    }
    return NextResponse.json({ branches: data ?? [] }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Branch settings request failed", error);
    return NextResponse.json({ error: "Branch service is not configured." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const body = updateSchema.safeParse(await request.json().catch(() => null));
  if (!body.success || body.success && body.data.opensAt >= body.data.closesAt) {
    return NextResponse.json({ error: "Branch settings are invalid. Opening time must precede closing time." }, { status: 400 });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to update branch settings." }, { status: 401 });
    }
    const { data: persona } = await supabase.rpc("get_my_persona");
    if (persona !== "admin") {
      return NextResponse.json({ error: "Only an Admin can manage branches." }, { status: 403 });
    }
    const { id, ...branch } = body.data;
    const { data, error } = await supabase
      .from("branches")
      .update({
        name: branch.name,
        slug: branch.slug,
        address: branch.address,
        phone: branch.phone || null,
        opens_at: branch.opensAt,
        closes_at: branch.closesAt,
        is_ordering_open: branch.isOrderingOpen,
        status: branch.status,
      })
      .eq("id", id)
      .select("id,name,slug,address,phone,opens_at,closes_at,is_ordering_open,status")
      .single();
    if (error) {
      console.error("Branch update failed", error);
      return NextResponse.json({ error: "Could not save branch settings. Check for a duplicate branch name or slug." }, { status: 409 });
    }
    return NextResponse.json({ branch: data });
  } catch (error) {
    console.error("Branch update request failed", error);
    return NextResponse.json({ error: "Branch service is not configured." }, { status: 503 });
  }
}
