import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateSchema = z.object({
  productId: z.string().uuid(),
  foodType: z.enum(["unknown", "veg", "non_veg", "egg"]),
});

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to manage food types." }, { status: 401 });
    }
    const { data: persona, error: personaError } = await supabase.rpc("get_my_persona");
    if (personaError) {
      console.error("Food type authorization failed", personaError);
      return NextResponse.json({ error: "Could not verify access." }, { status: 500 });
    }
    if (persona !== "owner" && persona !== "admin") {
      return NextResponse.json({ error: "Owner or Admin permission required." }, { status: 403 });
    }
    const { data, error } = await supabase.rpc("managed_food_products");
    if (error) {
      if (error.code === "PGRST202") {
        return NextResponse.json({ error: "Food type management requires a database update." }, { status: 503 });
      }
      console.error("Food type products query failed", error);
      return NextResponse.json({ error: "Could not load products." }, { status: 500 });
    }
    return NextResponse.json({ products: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Food type request failed", error);
    return NextResponse.json({ error: "Food type service is not configured." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const body = updateSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Food type details are invalid." }, { status: 400 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return NextResponse.json({ error: "Sign in to manage food types." }, { status: 401 });
    }
    const { error } = await supabase.rpc("set_product_food_type", {
      p_product_id: body.data.productId,
      p_food_type: body.data.foodType,
    });
    if (error) {
      console.error("Food type update failed", error);
      if (error.code === "PGRST202") {
        return NextResponse.json({ error: "Food type management requires a database update." }, { status: 503 });
      }
      return NextResponse.json(
        { error: error.code === "42501" ? "Owner or Admin permission required." : "Could not save food type." },
        { status: error.code === "42501" ? 403 : 500 },
      );
    }
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Food type update request failed", error);
    return NextResponse.json({ error: "Food type service is not configured." }, { status: 503 });
  }
}
