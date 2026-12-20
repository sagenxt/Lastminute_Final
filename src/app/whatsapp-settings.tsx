"use client";

import { FormEvent, useEffect, useState } from "react";

type BrandSettings = {
  id: string;
  name: string;
  enabled: boolean;
  phoneNumberId: string;
  templateName: string;
  templateLanguage: string;
  estimatedRatePaise: number | null;
};
type Settings = { platformEnabled: boolean; isAdmin: boolean; brands: BrandSettings[] };
type SettingsPayload = { data?: Settings; mode?: string; configurationError?: string | null; error?: string };

async function updateSettings(body: object) {
  const response = await fetch("/api/whatsapp", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const payload = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "Could not save WhatsApp settings.");
}

async function fetchSettings(signal?: AbortSignal) {
  const response = await fetch("/api/whatsapp", { cache: "no-store", signal });
  const payload = (await response.json()) as SettingsPayload;
  if (!response.ok || !payload.data) throw new Error(payload.error ?? "Could not load WhatsApp settings.");
  return payload;
}

function BrandForm({ brand, onSaved }: { brand: BrandSettings; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(brand.enabled);
  const [phoneNumberId, setPhoneNumberId] = useState(brand.phoneNumberId);
  const [templateName, setTemplateName] = useState(brand.templateName);
  const [templateLanguage, setTemplateLanguage] = useState(brand.templateLanguage);
  const [rate, setRate] = useState(brand.estimatedRatePaise === null ? "" : (brand.estimatedRatePaise / 100).toFixed(2));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (rate && !/^\d+(?:\.\d{1,2})?$/.test(rate)) {
      setMessage("Enter an estimated rate with up to two decimal places.");
      return;
    }
    const estimatedRatePaise = rate ? Math.round(Number(rate) * 100) : null;
    if (estimatedRatePaise !== null && (!Number.isSafeInteger(estimatedRatePaise) || estimatedRatePaise > 1_000_000)) {
      setMessage("Enter an estimated rate no higher than ₹10,000.");
      return;
    }
    setSaving(true);
    try {
      await updateSettings({ action: "brand", brandId: brand.id, enabled, phoneNumberId: phoneNumberId.trim(),
        templateName: templateName.trim(), templateLanguage: templateLanguage.trim(), estimatedRatePaise });
      setMessage("Settings saved.");
      onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save WhatsApp settings.");
    } finally {
      setSaving(false);
    }
  }

  return <form className="deal-form whatsapp-settings-card" onSubmit={save}>
    <h3>{brand.name}</h3>
    <label className="whatsapp-check"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Enable WhatsApp notifications for this bakery</label>
    <label>Meta phone number ID<input value={phoneNumberId} onChange={(event) => setPhoneNumberId(event.target.value)} inputMode="numeric" /></label>
    <label>Approved template name<input value={templateName} onChange={(event) => setTemplateName(event.target.value)} /></label>
    <label>Template language code<input value={templateLanguage} onChange={(event) => setTemplateLanguage(event.target.value)} placeholder="en" /></label>
    <label>Estimated cost per message (₹)<input type="number" min="0" max="10000" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} /></label>
    <p className="muted">The estimate uses this rate for every recipient; Meta&apos;s actual charges may differ. The access token stays in server configuration.</p>
    {message ? <p role="status" className="muted">{message}</p> : null}
    <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save bakery settings"}</button>
  </form>;
}

export default function WhatsAppSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [mode, setMode] = useState("");
  const [configurationError, setConfigurationError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function applySettings(payload: SettingsPayload) {
    if (!payload.data) return;
    setSettings(payload.data);
    setMode(payload.mode ?? "disabled");
    setConfigurationError(payload.configurationError ?? "");
  }

  async function load(signal?: AbortSignal) {
    applySettings(await fetchSettings(signal));
  }

  useEffect(() => {
    const controller = new AbortController();
    void fetchSettings(controller.signal)
      .then((payload) => { if (!controller.signal.aborted) applySettings(payload); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load WhatsApp settings.");
      });
    return () => controller.abort();
  }, []);

  async function setPlatform(enabled: boolean) {
    setSaving(true);
    setError("");
    try {
      await updateSettings({ action: "platform", enabled });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update platform settings.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="deal-manager">
    <div><p className="eyebrow">Owner / Admin</p><h2>WhatsApp settings</h2><p className="muted">Use an approved Meta marketing template. Customer consent and deal availability are checked before sending.</p></div>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    <p className="notice" role="status">{mode === "test" ? "Test mode: no real WhatsApp messages will be sent." : mode === "live" ? "Live delivery mode." : "Delivery is disabled."} {configurationError}</p>
    {settings?.isAdmin ? <label className="whatsapp-check"><input type="checkbox" disabled={saving} checked={settings.platformEnabled} onChange={(event) => void setPlatform(event.target.checked)} /> Enable WhatsApp notifications platform-wide</label> : null}
    {settings && !settings.platformEnabled ? <p className="muted">A Super Admin must enable WhatsApp platform-wide before notifications can be sent.</p> : null}
    {settings?.brands.map((brand) => <BrandForm key={brand.id} brand={brand} onSaved={() => { void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not reload settings.")); }} />)}
  </section>;
}
