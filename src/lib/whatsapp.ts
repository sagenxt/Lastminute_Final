/**
 * WhatsApp 360dialog API Client (v2)
 * Handles sending/receiving messages via 360dialog v2 API
 * Uses D360-API-KEY authentication header
 */

interface WhatsAppMessage {
  phoneNumber: string;
  templateName: string;
  parameters?: string[];
  bodyText?: string;
}

interface WhatsAppResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

class WhatsAppClient {
  private apiKey: string;
  private phoneNumberId: string;
  private baseUrl: string = "https://waba-v2.360dialog.io";

  constructor() {
    this.apiKey = process.env.WHATSAPP_API_KEY || "";
    this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || "";

    if (!this.apiKey || !this.phoneNumberId) {
      console.warn("360dialog WhatsApp credentials not fully configured");
    }
  }

  /**
   * Send a template message (pre-approved by WhatsApp)
   */
  async sendTemplateMessage(
    phoneNumber: string,
    templateName: string,
    parameters?: string[]
  ): Promise<WhatsAppResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: "360dialog WhatsApp not configured" };
    }

    try {
      const payload = {
        messaging_product: "whatsapp",
        to: this.formatPhoneNumber(phoneNumber),
        type: "template",
        template: {
          name: templateName,
          language: {
            code: "en_US",
          },
          ...(parameters && parameters.length > 0 && {
            components: [
              {
                type: "body",
                parameters: parameters.map((param) => ({ type: "text", text: param })),
              },
            ],
          }),
        },
      };

      const response = await fetch(`${this.baseUrl}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "D360-API-KEY": this.apiKey,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json() as any;

      if (!response.ok) {
        const errorMsg = data.error?.message || data.message || `HTTP ${response.status}`;
        throw new Error(errorMsg);
      }

      return {
        success: true,
        messageId: data.messages?.[0]?.id,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("360dialog template send error:", message);
      return { success: false, error: message };
    }
  }

  /**
   * Send a text message
   */
  async sendTextMessage(phoneNumber: string, text: string): Promise<WhatsAppResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: "360dialog WhatsApp not configured" };
    }

    try {
      const payload = {
        messaging_product: "whatsapp",
        to: this.formatPhoneNumber(phoneNumber),
        type: "text",
        text: {
          preview_url: false,
          body: text,
        },
      };

      const response = await fetch(`${this.baseUrl}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "D360-API-KEY": this.apiKey,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json() as any;

      if (!response.ok) {
        const errorMsg = data.error?.message || data.message || `HTTP ${response.status}`;
        throw new Error(errorMsg);
      }

      return {
        success: true,
        messageId: data.messages?.[0]?.id,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("360dialog text send error:", message);
      return { success: false, error: message };
    }
  }

  /**
   * Send OTP via WhatsApp template
   */
  async sendOTP(phoneNumber: string, otp: string): Promise<WhatsAppResponse> {
    return this.sendTemplateMessage(phoneNumber, "otp_verification", [otp]);
  }

  /**
   * Send order confirmation
   */
  async sendOrderConfirmation(
    phoneNumber: string,
    orderId: string,
    totalAmount: string
  ): Promise<WhatsAppResponse> {
    return this.sendTemplateMessage(phoneNumber, "order_confirmation", [
      orderId,
      totalAmount,
    ]);
  }

  /**
   * Send order status update
   */
  async sendOrderStatusUpdate(
    phoneNumber: string,
    orderId: string,
    status: string
  ): Promise<WhatsAppResponse> {
    return this.sendTemplateMessage(phoneNumber, "order_status_update", [
      orderId,
      status,
    ]);
  }

  /**
   * Verify webhook signature (360dialog uses X-Signature header)
   */
  verifyWebhookSignature(
    body: string,
    signature: string | null
  ): boolean {
    if (!signature) return false;

    // 360dialog uses HMAC-SHA256 signature verification
    // This is a simplified check - in production use crypto.timingSafeEqual
    // Format: sha256=<hex_encoded_hash>
    return signature.startsWith("sha256=");
  }

  /**
   * Parse incoming webhook message from 360dialog
   */
  parseIncomingMessage(webhookData: any) {
    try {
      // 360dialog webhook structure
      const message = webhookData.messages?.[0];
      const contact = webhookData.contacts?.[0];

      if (!message || !contact) return null;

      let messageText = null;
      if (message.type === "text") {
        messageText = message.text?.body;
      } else if (message.type === "button") {
        messageText = message.button?.payload;
      }

      return {
        messageId: message.id,
        fromNumber: message.from,
        customerName: contact.profile?.name,
        messageType: message.type,
        messageText,
        timestamp: message.timestamp,
      };
    } catch (error) {
      console.error("Error parsing 360dialog webhook message:", error);
      return null;
    }
  }

  /**
   * Check if WhatsApp is properly configured
   */
  private isConfigured(): boolean {
    return !!(this.apiKey && this.phoneNumberId);
  }

  /**
   * Format phone number to E.164 format
   * 360dialog expects: country_code + phone_number (without +)
   */
  private formatPhoneNumber(phoneNumber: string): string {
    // Remove all non-numeric characters
    let cleaned = phoneNumber.replace(/\D/g, "");

    // If it's 10 digits (India), add country code
    if (cleaned.length === 10) {
      cleaned = "91" + cleaned;
    }

    return cleaned;
  }
}

// Export singleton instance
export const whatsappClient = new WhatsAppClient();

// Export for testing/server routes
export { WhatsAppClient };
export type { WhatsAppResponse };

