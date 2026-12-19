"use client";

import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";
import { FormEvent, useState } from "react";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setMessage("Supabase URL and anon key are required.");
      return;
    }

    setLoading(true);
    const supabase = createBrowserClient(url, key);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    setMessage(error ? error.message : "Password updated. You can now sign in with your new password.");
  }

  return (
    <main className="app-shell">
      <header className="topbar"><Link className="brand" href="/">last<span>minute</span></Link></header>
      <section className="login-layout">
        <div className="welcome"><p className="eyebrow">Account security</p><h1>Set a new<br /><em>password.</em></h1></div>
        <div className="login-card">
          <h2>Choose a password</h2>
          <p className="muted">Use at least eight characters. Your old password will stop working after the change.</p>
          <form onSubmit={updatePassword} className="form-stack">
            <label>New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            <button className="primary-button" disabled={loading}>{loading ? "Saving…" : "Update password"}</button>
          </form>
          {message ? <p className="notice" role="status">{message}</p> : null}
          <p className="muted"><Link href="/">Back to sign in</Link></p>
        </div>
      </section>
    </main>
  );
}
