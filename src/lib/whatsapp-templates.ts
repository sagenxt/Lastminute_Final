/**
 * WhatsApp Message Templates
 * Customer-friendly and professional message formats for pre-order notifications
 */

export interface WhatsAppTemplate {
  name: string;
  key: string;
  format: (data: Record<string, any>) => string;
  emoji?: string;
}

export const WHATSAPP_TEMPLATES = {
  quotation_ready: {
    name: "Quotation Ready",
    key: "quotation_ready",
    emoji: "📋",
    format: (data: {
      customerName: string;
      item: string;
      amount: number;
      approvalLink?: string;
      businessName?: string;
    }) => {
      return `Hi ${data.customerName},

Your quotation is ready! 📋

*Order:* ${data.item}
*Amount:* ₹${data.amount.toLocaleString('en-IN')}

${
  data.approvalLink
    ? `*View & Approve:* ${data.approvalLink}`
    : "Check the app for details and to approve your quotation."
}

This quotation is valid for 7 days. We'll prepare your order once you approve! 🙏

— ${data.businessName || 'Lastminute'}`;
    },
  },

  order_confirmed: {
    name: "Order Confirmed",
    key: "order_confirmed",
    emoji: "✅",
    format: (data: {
      customerName: string;
      item: string;
      amount: number;
      pickupDate: string;
      pickupTime: string;
      branchName: string;
      orderId: string;
      address?: string;
    }) => {
      return `Hi ${data.customerName},

Your order is confirmed! ✅

*Order:* ${data.item}
*Total Amount:* ₹${data.amount.toLocaleString('en-IN')}

📅 *Pickup Details:*
Date: ${data.pickupDate}
Time: ${data.pickupTime}
Branch: ${data.branchName}
${data.address ? `Address: ${data.address}` : ""}

*Reference ID:* ${data.orderId}

We're preparing your order! You'll receive a notification when it's ready. 🎉

— Lastminute`;
    },
  },

  ready_for_pickup: {
    name: "Ready for Pickup",
    key: "ready_for_pickup",
    emoji: "🎁",
    format: (data: {
      customerName: string;
      pickupTime: string;
      branchName: string;
      orderId?: string;
      address?: string;
    }) => {
      return `Hi ${data.customerName},

Your order is ready! 🎁

📍 *Pickup Now:*
Time: ${data.pickupTime}
Branch: ${data.branchName}
${data.address ? `Address: ${data.address}` : ""}

${data.orderId ? `*Reference ID:* ${data.orderId}` : ""}

Please pick up your order at the branch. Our team is ready to hand it over! 🙏

— Lastminute`;
    },
  },

  payment_reminder: {
    name: "Payment Reminder",
    key: "payment_reminder",
    emoji: "💳",
    format: (data: {
      customerName: string;
      balanceAmount: number;
      orderId?: string;
      pickupTime?: string;
      branchName?: string;
    }) => {
      return `Hi ${data.customerName},

Payment reminder 💳

*Balance Due:* ₹${data.balanceAmount.toLocaleString('en-IN')}

This amount is payable at pickup.

${data.orderId ? `*Reference ID:* ${data.orderId}\n` : ""}
${data.pickupTime ? `*Pickup Time:* ${data.pickupTime}\n` : ""}
${data.branchName ? `*Branch:* ${data.branchName}\n` : ""}

We accept Cash, UPI, and Card payments. See you soon! 🙏

— Lastminute`;
    },
  },

  delivery_scheduled: {
    name: "Delivery Scheduled",
    key: "delivery_scheduled",
    emoji: "🚚",
    format: (data: {
      customerName: string;
      deliveryDate: string;
      deliveryTime: string;
      orderId?: string;
    }) => {
      return `Hi ${data.customerName},

Your delivery is scheduled! 🚚

📅 *Delivery Details:*
Date: ${data.deliveryDate}
Time Window: ${data.deliveryTime}

${data.orderId ? `*Reference ID:* ${data.orderId}\n` : ""}

Our delivery partner will contact you to confirm the exact time. Stay tuned! 🙏

— Lastminute`;
    },
  },

  pickup_verification: {
    name: "Pickup Verification",
    key: "pickup_verification",
    emoji: "✔️",
    format: (data: {
      customerName: string;
      passcode?: string;
      instructions?: string;
    }) => {
      return `Hi ${data.customerName},

Your pickup verification code is here! ✔️

${
  data.passcode
    ? `*Passcode:* ${data.passcode}\n\n`
    : ""
}Show this message or enter the code at the branch to pick up your order.

${data.instructions ? `\n*Instructions:* ${data.instructions}\n` : ""}

Thank you for your order! 🙏

— Lastminute`;
    },
  },

  feedback_request: {
    name: "Feedback Request",
    key: "feedback_request",
    emoji: "⭐",
    format: (data: {
      customerName: string;
      feedbackLink?: string;
    }) => {
      return `Hi ${data.customerName},

We'd love your feedback! ⭐

Your order has been delivered. Help us improve by sharing your experience.

${
  data.feedbackLink
    ? `Tap here to share: ${data.feedbackLink}`
    : "Reply to this message with your feedback!"
}

Your review helps us serve you better! 🙏

— Lastminute`;
    },
  },
};

/**
 * Get a formatted message for a specific template
 */
export function getFormattedMessage(
  templateKey: string,
  data: Record<string, any>
): string | null {
  const template = Object.values(WHATSAPP_TEMPLATES).find(
    (t) => t.key === templateKey
  );
  if (!template) return null;
  return template.format(data);
}

/**
 * List all available templates
 */
export function listTemplates() {
  return Object.values(WHATSAPP_TEMPLATES).map((t) => ({
    key: t.key,
    name: t.name,
    emoji: t.emoji,
  }));
}
