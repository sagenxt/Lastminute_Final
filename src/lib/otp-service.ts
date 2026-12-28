/**
 * OTP Service with WhatsApp 360dialog Integration
 * Handles OTP generation, delivery, verification, and rate limiting
 * Falls back to in-memory storage in development if database table doesn't exist
 */

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { whatsappClient } from "./whatsapp";

interface OTPRecord {
  id: string;
  phone_number: string;
  otp_code: string;
  channel: string;
  created_at: string;
  expires_at: string;
  verified_at?: string;
  attempts: number;
  status: "pending" | "verified" | "expired" | "failed";
}

interface OTPResponse {
  success: boolean;
  message?: string;
  error?: string;
  phone?: string;
  expiresIn?: number;
  code?: string;
  isDevelopment?: boolean;
}

// Constants
const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 3;
const MAX_RESENDS_PER_HOUR = 3;
const RESEND_COOLDOWN_SECONDS = 60;

// In-memory OTP storage for development (fallback when DB not available)
const inMemoryOTPs = new Map<string, OTPRecord>();

class OTPService {
  /**
   * Clean up expired OTPs from in-memory storage
   */
  private cleanupExpiredOTPs(): void {
    const now = new Date();
    for (const [phone, otp] of inMemoryOTPs.entries()) {
      if (new Date(otp.expires_at).getTime() < now.getTime()) {
        inMemoryOTPs.delete(phone);
      }
    }
  }

  /**
   * Generate a random 6-digit OTP
   */
  private generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Validate phone number format (India: 10 digits or +91 format)
   */
  private isValidPhoneNumber(phoneNumber: string): boolean {
    const cleaned = phoneNumber.replace(/[\s\-()]/g, "");
    if (/^\d{10}$/.test(cleaned)) return true; // 9876543210
    if (/^91\d{10}$/.test(cleaned)) return true; // 919876543210
    if (/^\+91\d{10}$/.test(cleaned)) return true; // +919876543210
    return false;
  }

  /**
   * Format phone number to 91XXXXXXXXXX format
   */
  private formatPhoneNumber(phoneNumber: string): string {
    const cleaned = phoneNumber.replace(/\D/g, "");
    if (cleaned.length === 10) return `91${cleaned}`;
    if (cleaned.length === 12 && cleaned.startsWith("91")) return cleaned;
    return cleaned;
  }

  /**
   * Check if phone number is rate limited
   */
  private async isRateLimited(
    phoneNumber: string
  ): Promise<{ limited: boolean; reason?: string }> {
    // Clean up expired OTPs first
    this.cleanupExpiredOTPs();

    const supabase = await createSupabaseServerClient();
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    // Try database first
    const { data: recentAttempts, error } = await supabase
      .from("otp_requests")
      .select("id, created_at")
      .eq("phone_number", phoneNumber)
      .eq("status", "pending")
      .gte("created_at", oneHourAgo)
      .order("created_at", { ascending: false });

    // If DB table doesn't exist, check in-memory storage
    if (error?.code === "PGRST205") {
      const recentOTPs = Array.from(inMemoryOTPs.values())
        .filter((otp) => {
          return (
            otp.phone_number === phoneNumber &&
            otp.status === "pending" &&
            new Date(otp.created_at).getTime() > new Date(oneHourAgo).getTime()
          );
        })
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      if (recentOTPs.length >= MAX_RESENDS_PER_HOUR) {
        return {
          limited: true,
          reason: `Too many OTP requests. Maximum ${MAX_RESENDS_PER_HOUR} per hour.`,
        };
      }

      // Check cooldown between requests (only count unverified OTPs)
      const lastUnverifiedOTP = recentOTPs.find((otp) => otp.status === "pending");
      if (lastUnverifiedOTP) {
        const secondsSinceLastOTP = Math.floor(
          (Date.now() - new Date(lastUnverifiedOTP.created_at).getTime()) / 1000
        );
        if (secondsSinceLastOTP < RESEND_COOLDOWN_SECONDS) {
          return {
            limited: true,
            reason: `Please wait ${RESEND_COOLDOWN_SECONDS - secondsSinceLastOTP} seconds before requesting another OTP.`,
          };
        }
      }

      return { limited: false };
    }

    if ((recentAttempts?.length ?? 0) >= MAX_RESENDS_PER_HOUR) {
      return {
        limited: true,
        reason: `Too many OTP requests. Maximum ${MAX_RESENDS_PER_HOUR} per hour.`,
      };
    }

    // Check cooldown: get the most recent pending OTP
    const lastPendingOTP = recentAttempts && recentAttempts.length > 0 ? recentAttempts[0] : null;
    if (lastPendingOTP) {
      const secondsSinceLastOTP = Math.floor(
        (Date.now() - new Date(lastPendingOTP.created_at).getTime()) / 1000
      );
      if (secondsSinceLastOTP < RESEND_COOLDOWN_SECONDS) {
        return {
          limited: true,
          reason: `Please wait ${RESEND_COOLDOWN_SECONDS - secondsSinceLastOTP} seconds before requesting another OTP.`,
        };
      }
    }

    return { limited: false };
  }

  /**
   * Request OTP for phone number
   */
  async requestOTP(phoneNumber: string, isDev: boolean = false): Promise<OTPResponse> {
    // Validate phone number format
    if (!this.isValidPhoneNumber(phoneNumber)) {
      return { success: false, error: "Invalid phone number format" };
    }

    const formattedPhone = this.formatPhoneNumber(phoneNumber);

    // Check rate limiting
    const rateLimitCheck = await this.isRateLimited(formattedPhone);
    if (rateLimitCheck.limited) {
      return { success: false, error: rateLimitCheck.reason };
    }

    try {
      const otp = this.generateOTP();
      const supabase = await createSupabaseServerClient();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

      const otpData = {
        phone_number: formattedPhone,
        otp_code: otp,
        channel: "whatsapp",
        created_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        attempts: 0,
        status: "pending" as const,
      };

      // Try database first
      let otpRecord = null;
      const { data: dbRecord, error: insertError } = await supabase
        .from("otp_requests")
        .insert([otpData])
        .select()
        .single();

      // If DB table doesn't exist, use in-memory storage (development fallback)
      if (insertError?.code === "PGRST205") {
        console.log(
          `📱 Database not ready, using in-memory storage (fallback mode)`
        );
        const id = `dev-${Date.now()}-${Math.random().toString(36)}`;
        otpRecord = { id, ...otpData } as OTPRecord;
        inMemoryOTPs.set(formattedPhone, otpRecord);
      } else if (insertError) {
        console.error("Database insert error:", insertError);
        return { success: false, error: "Failed to save OTP record" };
      } else if (dbRecord) {
        otpRecord = dbRecord;
      } else {
        return { success: false, error: "Failed to generate OTP" };
      }

      // Log OTP in development mode
      if (isDev) {
        console.log(`🔐 OTP for ${formattedPhone}: ${otp}`);
      }

      // Send via WhatsApp (non-blocking)
      whatsappClient
        .sendOTP(formattedPhone, otp)
        .catch((err) =>
          console.error(`Failed to send OTP to ${formattedPhone}:`, err)
        );

      return {
        success: true,
        message: "OTP sent successfully",
        phone: formattedPhone,
        expiresIn: OTP_EXPIRY_MINUTES * 60,
        isDevelopment: isDev,
        code: isDev ? otp : undefined,
      };
    } catch (error) {
      console.error("OTP request error:", error);
      return { success: false, error: "Failed to generate OTP" };
    }
  }

  /**
   * Verify OTP code
   */
  async verifyOTP(phoneNumber: string, otp: string): Promise<OTPResponse> {
    const formattedPhone = this.formatPhoneNumber(phoneNumber);

    try {
      const supabase = await createSupabaseServerClient();
      const now = new Date();

      // Try database first
      let otpRecord = null;
      const { data: dbRecord, error: dbError } = await supabase
        .from("otp_requests")
        .select("*")
        .eq("phone_number", formattedPhone)
        .eq("otp_code", otp)
        .eq("status", "pending")
        .gt("expires_at", now.toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      // If DB table doesn't exist, check in-memory storage
      if (dbError?.code === "PGRST205") {
        otpRecord = Array.from(inMemoryOTPs.values()).find(
          (record) =>
            record.phone_number === formattedPhone &&
            record.otp_code === otp &&
            record.status === "pending" &&
            new Date(record.expires_at).getTime() > now.getTime()
        ) || null;
      } else {
        otpRecord = dbRecord;
      }

      if (!otpRecord) {
        return { success: false, error: "Invalid or expired OTP" };
      }

      // Check attempts
      if ((otpRecord.attempts ?? 0) >= MAX_ATTEMPTS) {
        return { success: false, error: "Max verification attempts exceeded" };
      }

      // Update verification status in database
      if (!dbError?.code) {
        await supabase
          .from("otp_requests")
          .update({
            status: "verified",
            verified_at: now.toISOString(),
          })
          .eq("id", otpRecord.id);
      }

      // Update in-memory storage
      if (inMemoryOTPs.has(formattedPhone)) {
        const record = inMemoryOTPs.get(formattedPhone)!;
        record.status = "verified";
        record.verified_at = now.toISOString();
      }

      return {
        success: true,
        message: "OTP verified successfully",
        phone: formattedPhone,
      };
    } catch (error) {
      console.error("OTP verification error:", error);
      return { success: false, error: "Verification failed" };
    }
  }
}

export const otpService = new OTPService();
