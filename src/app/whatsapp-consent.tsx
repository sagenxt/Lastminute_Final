"use client";

import { useEffect, useState } from "react";

export default function WhatsAppConsent({ branchId, branchName }: { branchId: string; branchName: string }) {
  const [optedIn, setOptedIn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/whatsapp?consentBranchId=${branchId}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { data?: boolean; error?: string };
        if (!response.ok || typeof payload.data !== "boolean") throw new Error(payload.error ?? "Could not load preference.");
        if (!controller.signal.aborted) { setOptedIn(payload.data); setMessage(""); }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) { setOptedIn(null); setMessage(reason instanceof Error ? reason.message : "Could not load preference."); }
      });
    return () => controller.abort();
  }, [branchId]);

  async function changePreference(next: boolean) {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/whatsapp", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "consent", branchId, optedIn: next }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not update preference.");
      setOptedIn(next);
      setMessage(next ? "WhatsApp offers enabled for this branch." : "WhatsApp offers disabled for this branch.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not update preference.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="whatsapp-consent">
    <strong>WhatsApp offers</strong>
    <span>Receive promotional offers from {branchName} on your verified mobile number. You can turn this off anytime.</span>
    <label className="whatsapp-check"><input type="checkbox" checked={optedIn === true} disabled={saving || optedIn === null} onChange={(event) => void changePreference(event.target.checked)} /> Allow WhatsApp offers</label>
    {message ? <span role="status">{message}</span> : null}
  </div>;
}
