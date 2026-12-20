"use client";

import { useEffect, useState } from "react";

const personas = [
  ["admin", "Super Admin", "Platform workspace"],
  ["owner", "Bakery Owner", "Business workspace"],
  ["alkapuri", "Alkapuri", "Branch workspace"],
  ["kothapet", "Kothapet", "Branch workspace"],
  ["mansoorabad", "Mansoorabad", "Branch workspace"],
  ["uppal", "Uppal", "Branch workspace"],
  ["customer1", "Customer 1", "Order and pickup"],
  ["customer2", "Customer 2", "Order and pickup"],
] as const;

export default function QuickDemo({ open, onClose, onAvailability }: {
  open: boolean;
  onClose: () => void;
  onAvailability: (available: boolean) => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/qa-demo", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Could not check QA demo access.");
      const body = await response.json() as { enabled: boolean; unlocked?: boolean };
      if (active) {
        onAvailability(body.enabled);
        setUnlocked(Boolean(body.unlocked));
      }
    }).catch((reason: unknown) => {
      console.error("QA demo status failed", reason);
      if (active) onAvailability(false);
    });
    return () => { active = false; };
  }, [onAvailability]);

  async function submit(action: "unlock" | "select", persona?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/qa-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, persona }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "QA demo login failed.");
      if (action === "unlock") setUnlocked(true);
      else window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "QA demo login failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  return <section className="qa-demo" aria-labelledby="qa-demo-title">
    <div className="qa-demo-heading">
      <div><p className="eyebrow">Isolated QA only</p><h2 id="qa-demo-title">Quick Demo Login</h2></div>
      <button className="text-button" type="button" onClick={onClose}>Close</button>
    </div>
    {unlocked ? <>
      <p className="muted">Choose a persona. Its existing account and branch permissions apply.</p>
      <div className="qa-demo-grid">
        {personas.map(([id, label, description]) => <button key={id} type="button" disabled={busy} onClick={() => void submit("select", id)}>
          <strong>{label}</strong><span>{description}</span><b aria-hidden="true">→</b>
        </button>)}
      </div>
    </> : <>
      <p className="muted">Unlock the persona cards using your authorized QA tester account.</p>
      <button className="primary-button" type="button" disabled={busy} onClick={() => void submit("unlock")}>Unlock QA personas</button>
    </>}
    {error ? <p className="form-error" role="alert">{error}</p> : null}
  </section>;
}
