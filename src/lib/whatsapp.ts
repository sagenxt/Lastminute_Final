/**
 * WhatsApp Business API Client
 * Handles sending messages via Meta's WhatsApp Business API
 */

interface WhatsAppMessage {
  phoneNumber: string;
  templateName: string;
  parameters?: Record<string, string>;
  bodyText?: string; // For custom text messages
}

interface WhatsAppResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

class WhatsAppClient {
  private businessAccountId: string;
  private phoneNumberId: string;
  private businessToken: string;
  private apiVersion: string = "v18.0";
  private baseUrl: string;

  constructor() {
    this.businessAccountId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || "";
    this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || "";
    this.businessToken = process.env.WHATSAPP_BUSINESS_API_TOKEN || "";
    this.baseUrl = `https://graph.instagram.com/${this.apiVersion}`;

    if (!this.businessAccountId || !this.phoneNumberId || !this.businessToken) {
      console.warn("WhatsApp credentials not fully configured");
    }
  }

  /**
   * Send a template message (pre-approved by Meta)
   */
  async sendTemplateMessage(
    phoneNumber: string,
    templateName: string,
    parameters?: string[]
  ): Promise<WhatsAppResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: "WhatsApp not configured" };
    }

    try {
      const payload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: this.formatPhoneNumber(phoneNumber),
        type: "template",
        template: {
          name: templateName,
          language: {
            code: "en_US",
          },
          ...(parameters && {
            components: [
              {
                type: "body",
                parameters: parameters.map((param) => ({ type: "text", text: param })),
              },
            ],
          }),
        },
      };

      const response = await fetch(`${this.baseUrl}/${this.phoneNumberId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.businessToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json() as any;

      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP ${response.status}`);
      }

      return {
        success: true,
        messageId: data.messages?.[0]?.id,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("WhatsApp template send error:", message);
      return { success: false, error: message };
    }
  }

  /**
   * Send a text message (requires templates in production)
   * Note: Text messages are limited in production - use templates instead
   */
  async sendTextMessage(phoneNumber: string, text: string): Promise<WhatsAppResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: "WhatsApp not configured" };
    }

    try {
      const payload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: this.formatPhoneNumber(phoneNumber),
        type: "text",
        text: {
          preview_url: false,
          body: text,
        },
      };

      const response = await fetch(`${this.baseUrl}/${this.phoneNumberId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.businessToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json() as any;

      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP ${response.status}`);
      }

      return {
        success: true,
        messageId: data.messages?.[0]?.id,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("WhatsApp text send error:", message);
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
   * Verify webhook signature (for receiving messages)
   */
  verifyWebhookSignature(
    body: string,
    signature: string | null,
    verifyToken: string
  ): boolean {
    if (!signature) return false;

    // In production, verify HMAC signature
    // For now, verify the token matches
    const expectedVerifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || "verify_token";
    return verifyToken === expectedVerifyToken;
  }

  /**
   * Parse incoming webhook message
   */
  parseIncomingMessage(webhookData: any) {
    try {
      const changes = webhookData.entry?.[0]?.changes?.[0]?.value;
      if (!changes) return null;

      const message = changes.messages?.[0];
      const contact = changes.contacts?.[0];

      if (!message || !contact) return null;

      return {
        messageId: message.id,
        fromNumber: message.from,
        customerName: contact.profile?.name,
        messageType: message.type,
        messageText: message.text?.body || null,
        timestamp: message.timestamp,
      };
    } catch (error) {
      console.error("Error parsing webhook message:", error);
      return null;
    }
  }

  /**
   * Check if WhatsApp is properly configured
   */
  private isConfigured(): boolean {
    return !!(
      this.businessAccountId &&
      this.phoneNumberId &&
      this.businessToken
    );
  }

  /**
   * Format phone number to E.164 format (+countrycode phonenumber)
   */
  private formatPhoneNumber(phoneNumber: string): string {
    // Remove all non-numeric characters
    let cleaned = phoneNumber.replace(/\D/g, "");

    // If it's 10 digits (India), add country code
    if (cleaned.length === 10) {
      cleaned = "91" + cleaned;
    }

    // Ensure it starts with +
    return cleaned.startsWith("+") ? cleaned : "+" + cleaned;
  }
}

// Export singleton instance
export const whatsappClient = new WhatsAppClient();

// Export for testing/server routes
export { WhatsAppClient };
export type { WhatsAppResponse };
