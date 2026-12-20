import { deliverNextWhatsappRecipient } from "@/lib/whatsapp-server";

async function deliverNext(jobId: string): Promise<boolean> {
  "use step";
  return deliverNextWhatsappRecipient(jobId);
}

export async function sendWhatsappDeal(jobId: string) {
  "use workflow";
  while (await deliverNext(jobId)) {
    // Each recipient is a separate durable step.
  }
}
