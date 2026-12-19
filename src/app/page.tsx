"use client";

import Image from "next/image";
import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

const statusLabels: Record<string, string> = {
  submitted: "Submitted",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "Ready for pickup",
  collected: "Collected",
  rejected: "Rejected",
};
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};
type BranchOption = { id: string; name: string };

function getInstalledSnapshot() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  );
}

function subscribeToInstallStatus(onChange: () => void) {
  const displayMode = window.matchMedia("(display-mode: standalone)");
  displayMode.addEventListener("change", onChange);
  window.addEventListener("appinstalled", onChange);
  return () => {
    displayMode.removeEventListener("change", onChange);
    window.removeEventListener("appinstalled", onChange);
  };
}

function isAppleMobileBrowser() {
  return typeof navigator !== "undefined" &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
}

type MenuProduct = {
  id: string;
  name: string;
  image_path: string | null;
  categories: { name: string; sort_order: number } | null;
  product_variants: Array<{ id: string; name: string; price_paise: number; available: boolean }>;
};
type Order = {
  id: string;
  status: string;
  total_paise: number;
  created_at: string;
  customer_name: string;
  order_lines: Array<{ quantity: number; product_name_snapshot: string; variant_name_snapshot: string }>;
};
type PickupSlot = { id: string; starts_at: string; ends_at: string; custom_lead_available: boolean };
type BranchSettings = {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string | null;
  opens_at: string;
  closes_at: string;
  is_ordering_open: boolean;
  status: "draft" | "published" | "paused" | "archived";
};

function BranchEditor({
  branch,
  onSave,
}: {
  branch: BranchSettings;
  onSave: (branch: BranchSettings) => Promise<void>;
}) {
  const [values, setValues] = useState({
    ...branch,
    opens_at: branch.opens_at.slice(0, 5),
    closes_at: branch.closes_at.slice(0, 5),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(values);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save branch.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="branch-editor" onSubmit={submit}>
      <div className="branch-editor-heading"><div><p className="eyebrow">{values.slug}</p><h3>{values.name}</h3></div><span className={`status status-${values.status}`}>{values.status}</span></div>
      <div className="branch-fields">
        <label>Branch name<input required value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} /></label>
        <label>Slug<input required pattern="[a-z0-9-]+" value={values.slug} onChange={(event) => setValues({ ...values, slug: event.target.value })} /></label>
        <label className="branch-address">Address<input required value={values.address} onChange={(event) => setValues({ ...values, address: event.target.value })} /></label>
        <label>Contact phone<input value={values.phone ?? ""} onChange={(event) => setValues({ ...values, phone: event.target.value || null })} /></label>
        <label>Opens<input required type="time" value={values.opens_at} onChange={(event) => setValues({ ...values, opens_at: event.target.value })} /></label>
        <label>Closes<input required type="time" value={values.closes_at} onChange={(event) => setValues({ ...values, closes_at: event.target.value })} /></label>
        <label>Branch status<select value={values.status} onChange={(event) => setValues({ ...values, status: event.target.value as BranchSettings["status"] })}><option value="draft">Draft</option><option value="published">Published</option><option value="paused">Paused</option><option value="archived">Archived</option></select></label>
        <label className="ordering-toggle"><input type="checkbox" checked={values.is_ordering_open} onChange={(event) => setValues({ ...values, is_ordering_open: event.target.checked })} /> Accepting orders</label>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button className="secondary-button" disabled={saving}>{saving ? "Saving…" : "Save branch settings"}</button>
    </form>
  );
}

function getClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase URL and anon key are missing. Copy .env.example to .env.local.");
  return createBrowserClient(url, key);
}

function rupees(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    paise / 100,
  );
}

function getLoginErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return "Can't reach the sign-in service. Start local Supabase with `npx supabase start`, check `.env.local`, then create the local accounts with `npm run db:reset` and `npm run db:seed-demo`.";
  }
  if (/invalid login credentials/i.test(message)) {
    return "Sign-in wasn't accepted. Check the phone/email and password, and make sure the local demo accounts have been seeded.";
  }
  if (/otp|sms|phone/i.test(message) && /disabled|not enabled/i.test(message)) {
    return "Phone sign-in is not enabled in this Supabase project. Enable the SMS provider in the local Supabase Auth settings.";
  }
  return message || "Sign-in failed. Please try again.";
}

function isPhoneLogin(value: string) {
  return /^\+?[\d\s()-]+$/.test(value.trim()) && value.replace(/\D/g, "").length >= 10;
}

export default function Home() {
  const [{ supabase, initializationError }] = useState(() => {
    try {
      return { supabase: getClient(), initializationError: "" };
    } catch (error) {
      return {
        supabase: null,
        initializationError: error instanceof Error ? error.message : "App configuration error.",
      };
    }
  });
  const [user, setUser] = useState<{ id: string; email?: string; phone?: string; displayName?: string } | null>(null);
  const [persona, setPersona] = useState("customer");
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [passwordStep, setPasswordStep] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [branchId, setBranchId] = useState("");
  const [products, setProducts] = useState<MenuProduct[]>([]);
  const [pickupSlots, setPickupSlots] = useState<PickupSlot[]>([]);
  const [selectedPickupSlotId, setSelectedPickupSlotId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customCake, setCustomCake] = useState(false);
  const [cakeWeights, setCakeWeights] = useState<Record<string, number>>({});
  const [paymentMethods, setPaymentMethods] = useState<Record<string, "cash" | "upi">>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [branchSettings, setBranchSettings] = useState<BranchSettings[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [menuLoading, setMenuLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [view, setView] = useState<"menu" | "orders" | "branches">("menu");
  const [forgotPassword, setForgotPassword] = useState(false);
  const pendingOrder = useRef<{ signature: string; key: string } | null>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installHelp, setInstallHelp] = useState<"ios" | "browser" | null>(null);
  const [installAccepted, setInstallAccepted] = useState(false);
  const isInstalled = useSyncExternalStore(subscribeToInstallStatus, getInstalledSnapshot, () => false);
  const isIOS = isAppleMobileBrowser();

  const loadOrders = useCallback(async () => {
    const response = await fetch("/api/orders", { cache: "no-store" });
    if (response.ok) {
      const payload = (await response.json()) as { orders: Order[] };
      setOrders(payload.orders);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      setUser({
        id: data.user.id,
        email: data.user.email,
        phone: data.user.phone,
        displayName: data.user.user_metadata.display_name,
      });
      setCustomerName(data.user.user_metadata.display_name ?? "");
      const { data: role, error } = await supabase.rpc("get_my_persona");
      if (!error) {
        setPersona(role);
        const branchesResponse = await fetch("/api/branches", { cache: "no-store" });
        const branchPayload = (await branchesResponse.json()) as { branches?: BranchSettings[]; error?: string };
        if (branchesResponse.ok) {
          setBranches(branchPayload.branches ?? []);
          const preferredBranch = window.localStorage.getItem("lastminute.branch");
          const availableBranches = branchPayload.branches ?? [];
          setBranchId(
            availableBranches.some((branch) => branch.id === preferredBranch)
              ? preferredBranch!
              : availableBranches[0]?.id ?? "",
          );
          if (role === "customer" && availableBranches.length === 0) {
            setMessage("No pickup locations are currently available.");
            setMenuLoading(false);
          }
        } else {
          setMessage(branchPayload.error ?? "Could not load branches.");
        }
      }
      await loadOrders();
    });
  }, [supabase, loadOrders]);

  useEffect(() => {
    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallAccepted(true);
      setInstallPrompt(null);
      setInstallHelp(null);
    };
    window.addEventListener("beforeinstallprompt", handleInstallAvailable);
    window.addEventListener("appinstalled", handleInstalled);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Service worker registration failed", error);
      });
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallAvailable);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (!user || !supabase) return;
    const channel = supabase
      .channel(`orders-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => void loadOrders())
      .subscribe();
    const timer = window.setInterval(() => void loadOrders(), 15000);
    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [user, supabase, loadOrders]);

  useEffect(() => {
    if (!user || persona !== "customer" || !branchId) return;
    const controller = new AbortController();
    void fetch(`/api/menu?branchId=${branchId}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { products?: MenuProduct[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load menu.");
        setProducts(payload.products ?? []);
        setMenuLoading(false);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== "AbortError") setMessage(error.message);
      })
      .finally(() => setMenuLoading(false));
    return () => controller.abort();
  }, [branchId, user, persona]);

  useEffect(() => {
    if (!user || persona !== "customer" || !branchId) return;
    void fetch(`/api/pickup-slots?branchId=${branchId}`)
      .then(async (response) => {
        const payload = (await response.json()) as { slots?: PickupSlot[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load pickup times.");
        setPickupSlots(payload.slots ?? []);
      })
      .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not load pickup times."));
  }, [branchId, user, persona]);

  const cartTotal = useMemo(
    () =>
      products.reduce(
        (sum, product) =>
          sum +
          product.product_variants.reduce(
            (lineSum, variant) => lineSum + (cart[variant.id] ?? 0) * variant.price_paise,
            0,
          ),
        0,
      ),
    [cart, products],
  );

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setMessage("");
    try {
      if (isPhoneLogin(login)) {
        const cleanedLogin = login.replace(/[^\d+]/g, "");
        const phone = cleanedLogin.startsWith("+") ? cleanedLogin : `+91${cleanedLogin}`;
        if (!otpSent) {
          const { error } = await supabase.auth.signInWithOtp({
            phone,
            options: { shouldCreateUser: process.env.NEXT_PUBLIC_ALLOW_QA_SIGNUPS === "true" },
          });
          if (error) throw error;
          setOtpSent(true);
          setMessage("Enter the one-time code sent to your phone.");
        } else {
          const { error } = await supabase.auth.verifyOtp({ phone, token: otp, type: "sms" });
          if (error) throw error;
          window.location.reload();
        }
      } else if (!passwordStep) {
        setPasswordStep(true);
        setMessage("Enter your work account password to continue.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: login.trim(), password });
        if (error) throw error;
        window.location.reload();
      }
    } catch (error) {
      setMessage(getLoginErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setOrders([]);
  }

  async function loadBranchSettings() {
    const response = await fetch("/api/branches", { cache: "no-store" });
    const payload = (await response.json()) as { branches?: BranchSettings[]; error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Could not load branch settings.");
    setBranchSettings(payload.branches ?? []);
  }

  async function installApp() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstallAccepted(true);
      setInstallPrompt(null);
      return;
    }
    setInstallHelp(isIOS ? "ios" : "browser");
  }

  async function saveBranchSettings(branch: BranchSettings) {
    const response = await fetch("/api/branches", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: branch.id,
        name: branch.name,
        slug: branch.slug,
        address: branch.address,
        phone: branch.phone,
        opensAt: branch.opens_at,
        closesAt: branch.closes_at,
        isOrderingOpen: branch.is_ordering_open,
        status: branch.status,
      }),
    });
    const payload = (await response.json()) as { branch?: BranchSettings; error?: string };
    if (!response.ok || !payload.branch) throw new Error(payload.error ?? "Could not save branch settings.");
    setBranchSettings((current) => current.map((item) => item.id === payload.branch?.id ? payload.branch : item));
    setMessage(`${payload.branch.name} settings saved.`);
  }

  async function placeOrder() {
    const lines = Object.entries(cart)
      .filter(([, quantity]) => quantity > 0)
      .map(([variantId, quantity]) => {
        const product = products.find((item) => item.product_variants.some((variant) => variant.id === variantId));
        return {
          variantId,
          quantity,
          ...(product?.categories?.name === "Cakes" && customCake ? { customizations: { custom_cake: true } } : {}),
        };
      });
    if (lines.length === 0) return;
    const requestBody = {
      branchId,
      customerName: customerName.trim(),
      pickupSlotId: selectedPickupSlotId || null,
      lines,
    };
    const signature = JSON.stringify(requestBody);
    if (pendingOrder.current?.signature !== signature) {
      pendingOrder.current = { signature, key: crypto.randomUUID() };
    }
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...requestBody, idempotencyKey: pendingOrder.current.key }),
      });
      const payload = (await response.json()) as { error?: string; orderId?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not place order.");
      pendingOrder.current = null;
      setCart({});
      setMessage(`Order ${payload.orderId?.slice(0, 8)} placed. Pay at the counter when you collect.`);
      setView("orders");
      await loadOrders();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not place order.");
    } finally {
      setLoading(false);
    }
  }

  async function sendPasswordReset() {
    if (!supabase || !login.includes("@")) {
      setMessage("Enter your staff email address first.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(login.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);
    setMessage(error ? error.message : "Password reset instructions sent. Check the local email inbox in Supabase Studio.");
  }

  async function advanceOrder(order: Order) {
    const next: Record<string, string> = {
      submitted: "accepted",
      accepted: "preparing",
      preparing: "ready",
      ready: "collected",
    };
    const status = next[order.status];
    if (!status) return;
    const body: Record<string, string | number> = { status };
    if (status === "accepted") body.etaMinutes = 30;
    if (status === "collected") {
      body.paymentMethod = paymentMethods[order.id] ?? "cash";
      body.idempotencyKey = crypto.randomUUID();
    }
    const response = await fetch(`/api/orders/${order.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setMessage(payload.error ?? "Could not update order.");
      return;
    }
    await loadOrders();
  }

  const selectedBranchName = branches.find((branch) => branch.id === branchId)?.name ?? "Choose a branch";

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="header-brand-group">
          <Link className="brand" href="/">last<span>minute</span></Link>
          {user && persona === "customer" && branches.length > 0 ? (
            <label className="header-location">
              <span>Pickup at</span>
              <select aria-label="Pickup location" value={branchId} onChange={(event) => {
                setBranchId(event.target.value);
                window.localStorage.setItem("lastminute.branch", event.target.value);
                setCart({});
                setSelectedPickupSlotId("");
              }}>
                {branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        <div className="header-actions">
          {!isInstalled && !installAccepted ? <button className="install-button" onClick={() => void installApp()}>Install app</button> : null}
          {user ? <div className="account">
            <span className="persona">{persona}</span>
            <span className="account-id">{user.phone ?? user.email}</span>
            <button className="text-button" onClick={signOut}>Sign out</button>
          </div> : null}
        </div>
      </header>

      {message || initializationError ? <p className="notice" role="status">{message || initializationError}</p> : null}
      {installHelp ? (
        <div className="install-help-backdrop" onClick={() => setInstallHelp(null)}>
          <section className="install-help" role="dialog" aria-modal="true" aria-labelledby="install-help-title" onClick={(event) => event.stopPropagation()}>
            <button className="install-help-close" aria-label="Close install instructions" onClick={() => setInstallHelp(null)}>×</button>
            <p className="eyebrow">Take LastMinute with you</p>
            <h2 id="install-help-title">Install the app</h2>
            {isIOS ? (
              <ol><li>Tap the <b>Share</b> button in Safari.</li><li>Scroll and choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b> to finish.</li></ol>
            ) : (
              <p>Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>. The exact wording depends on your browser.</p>
            )}
            {installPrompt ? <button className="primary-button" onClick={() => void installApp()}>Continue to install</button> : null}
          </section>
        </div>
      ) : null}
      {!user ? (
        <section className="login-layout">
          <div className="welcome">
            <p className="eyebrow">Freshly baked. Right on time.</p>
            <h1>Good things<br />happen <em>last minute.</em></h1>
            <p>Order from your neighbourhood Maama Bakers, or sign in to manage your store.</p>
            <div className="feature-points"><span>01 / Made fresh</span><span>02 / Ready for pickup</span></div>
          </div>
          <div className="login-card">
            <p className="eyebrow">Your account</p>
            <h2>Welcome back</h2>
            <p className="muted">Customers sign in with mobile OTP. Store teams use their work email.</p>
            {!forgotPassword ? <form onSubmit={handleLogin} className="form-stack">
              <label>
                Mobile number or work email
                <input required autoComplete="username" value={login} onChange={(event) => {
                  setLogin(event.target.value);
                  setOtpSent(false);
                  setOtp("");
                  setPasswordStep(false);
                  setPassword("");
                }} placeholder="+91 90000 00001" />
              </label>
              {otpSent ? (
                <label>One-time code<input required inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value)} /></label>
              ) : null}
              {passwordStep && !isPhoneLogin(login) ? (
                <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
              ) : null}
              <button className="primary-button" disabled={loading || !supabase}>
                {loading ? <><span className="spinner" /> Please wait</> : otpSent ? "Verify and sign in" : passwordStep ? "Sign in" : "Continue"}
              </button>
            </form> : (
              <div className="form-stack">
                <p className="muted">We will email a secure password reset link to the staff address above.</p>
                <button className="primary-button" disabled={loading} onClick={() => void sendPasswordReset()}>{loading ? "Sending…" : "Send reset link"}</button>
              </div>
            )}
            {passwordStep && login.includes("@") && !forgotPassword ? (
              <button className="text-button forgot-link" onClick={() => setForgotPassword(true)}>Forgot password?</button>
            ) : null}
            {forgotPassword ? <button className="text-button forgot-link" onClick={() => setForgotPassword(false)}>Back to sign in</button> : null}
          </div>
        </section>
      ) : (
        <section className="dashboard">
          <div className="dashboard-heading">
            <div><p className="eyebrow">{persona} workspace</p><h1>{persona === "customer" ? "Order something good." : "Your store, in sync."}</h1></div>
            {persona === "customer" ? <p className="branch-summary">{selectedBranchName} · pickup location</p> : null}
          </div>
          <nav className="tabs" aria-label="Workspace sections">
            {persona === "customer" ? <button className={view === "menu" ? "active" : ""} onClick={() => setView("menu")}>Menu</button> : null}
            <button className={view === "orders" ? "active" : ""} onClick={() => setView("orders")}>Orders <span>{orders.length}</span></button>
            {persona === "admin" ? <button className={view === "branches" ? "active" : ""} onClick={() => {
              setView("branches");
              void loadBranchSettings().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not load branch settings."));
            }}>Branches</button> : null}
          </nav>
          {view === "branches" && persona === "admin" ? (
            <section className="branch-list">
              <p className="muted">Confirm address, contact and hours before publishing. Pausing ordering keeps the branch visible but prevents new orders.</p>
              {branchSettings.map((branch) => <BranchEditor key={branch.id} branch={branch} onSave={saveBranchSettings} />)}
            </section>
          ) : view === "menu" && persona === "customer" ? (
            <div className="product-layout">
              <section className="product-grid">
                {menuLoading && products.length === 0 ? <p className="muted">Loading the branch menu…</p> : null}
                {!menuLoading && products.length === 0 ? <p className="muted">No products available for this branch yet.</p> : null}
                {products.map((product) => {
                  const isCake = product.categories?.name === "Cakes";
                  const selectedIndex = Math.min(cakeWeights[product.id] ?? 0, product.product_variants.length - 1);
                  const selectedVariant = product.product_variants[selectedIndex];
                  return (
                  <article className="product-card" key={product.id}>
                    {product.image_path ? <Image src={product.image_path} alt={product.name} width={600} height={400} /> : <div className="image-placeholder">Maama Bakers</div>}
                    <div className="product-info">
                      <span className="category">{product.categories?.name}</span><h3>{product.name}</h3>
                      {isCake && selectedVariant ? (
                        <>
                          <div className="weight-picker">
                            <span>Cake weight</span>
                            <div className="stepper">
                              <button aria-label={`Decrease ${product.name} weight`} disabled={selectedIndex <= 0} onClick={() => setCakeWeights((weights) => ({ ...weights, [product.id]: Math.max(0, selectedIndex - 1) }))}>−</button>
                              <b>{selectedVariant.name}</b>
                              <button aria-label={`Increase ${product.name} weight`} disabled={selectedIndex >= product.product_variants.length - 1} onClick={() => setCakeWeights((weights) => ({ ...weights, [product.id]: Math.min(product.product_variants.length - 1, selectedIndex + 1) }))}>+</button>
                            </div>
                          </div>
                          <div className="variant-row">
                            <span>Price<b>{rupees(selectedVariant.price_paise)}</b></span>
                            {selectedVariant.available ? (
                              <div className="stepper">
                                <button aria-label={`Remove one ${product.name}`} onClick={() => setCart((items) => ({ ...items, [selectedVariant.id]: Math.max(0, (items[selectedVariant.id] ?? 0) - 1) }))}>−</button>
                                <span>{cart[selectedVariant.id] ?? 0}</span>
                                <button aria-label={`Add one ${product.name}`} onClick={() => setCart((items) => ({ ...items, [selectedVariant.id]: Math.min(100, (items[selectedVariant.id] ?? 0) + 1) }))}>+</button>
                              </div>
                            ) : <small className="sold-out">Sold out</small>}
                          </div>
                        </>
                      ) : null}
                      {!isCake && product.product_variants.map((variant) => (
                        <div className="variant-row" key={variant.id}>
                          <span>{variant.name}<b>{rupees(variant.price_paise)}</b></span>
                          {variant.available ? (
                            <div className="stepper">
                              <button aria-label={`Remove one ${product.name}`} onClick={() => setCart((items) => ({ ...items, [variant.id]: Math.max(0, (items[variant.id] ?? 0) - 1) }))}>−</button>
                              <span>{cart[variant.id] ?? 0}</span>
                              <button aria-label={`Add one ${product.name}`} onClick={() => setCart((items) => ({ ...items, [variant.id]: Math.min(100, (items[variant.id] ?? 0) + 1) }))}>+</button>
                            </div>
                          ) : <small className="sold-out">Sold out</small>}
                        </div>
                      ))}
                    </div>
                  </article>
                  );
                })}
              </section>
              {cartTotal > 0 ? (
                <aside className="cart-bar">
                  <label className="checkout-name">Name for pickup<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Your name" maxLength={80} /></label>
                  <label className="checkout-slot">Pickup time<select value={selectedPickupSlotId} onChange={(event) => setSelectedPickupSlotId(event.target.value)}><option value="">As soon as possible</option>{pickupSlots.filter((slot) => !customCake || slot.custom_lead_available).map((slot) => <option value={slot.id} key={slot.id}>{new Date(slot.starts_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</option>)}</select></label>
                  {products.some((product) => product.categories?.name === "Cakes" && product.product_variants.some((variant) => (cart[variant.id] ?? 0) > 0)) ? <label className="custom-cake"><input type="checkbox" checked={customCake} onChange={(event) => {
                    const checked = event.target.checked;
                    setCustomCake(checked);
                    if (checked && pickupSlots.find((slot) => slot.id === selectedPickupSlotId && !slot.custom_lead_available)) setSelectedPickupSlotId("");
                  }} /> Custom cake (2+ hours’ lead time)</label> : null}
                  <span>Cart total <b>{rupees(cartTotal)}</b></span>
                  <button className="primary-button" disabled={loading || !customerName.trim() || (customCake && !selectedPickupSlotId)} onClick={placeOrder}>Place order · pay at counter</button>
                </aside>
              ) : null}
            </div>
          ) : (
            <section className="orders-list">
              {orders.length === 0 ? <p className="empty-state">No orders yet. Updates will appear here as soon as the team accepts an order.</p> : null}
              {orders.map((order) => {
                const next = { submitted: "Accept order", accepted: "Start preparing", preparing: "Mark ready", ready: "Collect & record cash" }[order.status as "submitted" | "accepted" | "preparing" | "ready"];
                return (
                  <article className="order-card" key={order.id}>
                    <div className="order-top"><div><p className="eyebrow">Order {order.id.slice(0, 8)}</p><h3>{order.customer_name}</h3></div><span className={`status status-${order.status}`}>{statusLabels[order.status] ?? order.status}</span></div>
                    <p className="order-items">{order.order_lines.map((line) => `${line.quantity} × ${line.product_name_snapshot} (${line.variant_name_snapshot})`).join(" · ")}</p>
                    <div className="order-bottom"><b>{rupees(order.total_paise)}</b><span>{new Date(order.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span>{persona !== "customer" && order.status === "ready" ? <select aria-label="Payment method" value={paymentMethods[order.id] ?? "cash"} onChange={(event) => setPaymentMethods((methods) => ({ ...methods, [order.id]: event.target.value as "cash" | "upi" }))}><option value="cash">Cash</option><option value="upi">UPI</option></select> : null}{persona !== "customer" && next ? <button className="secondary-button" onClick={() => void advanceOrder(order)}>{next}</button> : null}</div>
                  </article>
                );
              })}
            </section>
          )}
        </section>
      )}
      <footer>Maama Bakers · Local development preview</footer>
    </main>
  );
}
