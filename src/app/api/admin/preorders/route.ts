import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check admin/manager role and get branch
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("role, branch_id")
      .eq("id", user.id)
      .single();

    if (userError || !userData || (userData.role !== "admin" && userData.role !== "manager")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const branchId = searchParams.get("branch_id") || userData.branch_id;

    let query = supabase.from("preorders").select("*");

    if (branchId) {
      query = query.eq("branch_id", branchId);
    }

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch preorders:", error);
    return NextResponse.json(
      { error: "Failed to fetch preorders" },
      { status: 500 }
    );
  }
}
