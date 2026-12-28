import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendTestMessage } from "@/lib/whatsapp-service";

const testMessageSchema = z.object({
  phone_number: z.string().min(10, "Invalid phone number"),
});

export async function POST(request: Request) {
  try {
    // Parse and validate request
    const body = await request.json().catch(() => null);
    const validation = testMessageSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request",
          details: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    // Verify user is authenticated and is admin
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Check if user is admin or has testing permission
    const { data: userData } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (userData?.role !== "admin" && userData?.role !== "manager") {
      return NextResponse.json(
        { error: "Permission denied. Only admins can send test messages." },
        { status: 403 }
      );
    }

    // Send test message
    const result = await sendTestMessage(validation.data.phone_number);

    console.log(
      `WhatsApp test message sent to ${validation.data.phone_number}:`,
      result
    );

    return NextResponse.json(
      {
        success: result.success,
        message_id: result.message_id,
        status: result.status,
        message: result.error || "Test message queued successfully",
      },
      { status: result.success ? 200 : 400 }
    );
  } catch (error) {
    console.error("WhatsApp test endpoint error:", error);
    return NextResponse.json(
      {
        error: "Failed to send test message",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
