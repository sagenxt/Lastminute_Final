import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const branch = new URL(request.url).searchParams.get("branchId");
  if (branch !== null && !z.string().uuid().safeParse(branch).success) {
    return NextResponse.json({ error: "Select a valid branch." }, { status: 400 });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to view the team menu." }, { status: 401 });
    const result = branch === null
      ? await supabase.rpc("team_menu_branches")
      : await supabase.rpc("team_branch_menu", { p_branch_id: branch });
    if (result.error) {
      if (result.error.code === "PGRST202") return NextResponse.json({ error: "The team menu requires a database update." }, { status: 503 });
      if (result.error.code === "42501") return NextResponse.json({ error: "You do not have access to this branch." }, { status: 403 });
      if (result.error.code === "22023") return NextResponse.json({ error: result.error.message }, { status: 409 });
      console.error("Team menu query failed", result.error);
      return NextResponse.json({ error: "Could not load the team menu." }, { status: 500 });
    }
    return NextResponse.json(branch === null ? { branches: result.data } : result.data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Team menu request failed", error);
    return NextResponse.json({ error: "The team menu service is unavailable." }, { status: 503 });
  }
}
