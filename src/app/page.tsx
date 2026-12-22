"use client";

import Image from "next/image";
import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import DealManager from "@/app/deal-manager";
import FoodTypeManager from "@/app/food-type-manager";
import FoodTypeLabel from "@/app/food-type-label";
import CatalogueManager from "@/app/catalogue-manager";
import TeamMenu from "@/app/team-menu";
import WhatsAppSettings from "@/app/whatsapp-settings";
import WhatsAppConsent from "@/app/whatsapp-consent";
import QuickDemo from "@/app/quick-demo";
import { filterAndSortMenu, rupees, startingPrice, type FoodFilter, type MenuProduct, type MenuVariant, type PriceSort } from "@/lib/menu";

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

function subscribeToReducedMotion(onChange: () => void) {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isAppleMobileBrowser() {
  return typeof navigator !== "undefined" &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
}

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

function StoreHero({
  images,
  branchName,
  onExplore,
  hasDeals,
  onDeals,
}: {
  images: { name: string; image: string }[];
  branchName: string;
  onExplore: () => void;
  hasDeals: boolean;
  onDeals: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const reducedMotion = useSyncExternalStore(subscribeToReducedMotion, getReducedMotionSnapshot, () => true);
  const index = Math.min(selected, Math.max(images.length - 1, 0));
  const current = images[index] ?? { name: "", image: "/images/maama/001-veg-puff.webp" };

  useEffect(() => {
    if (images.length < 2 || reducedMotion) return;
    const timer = window.setTimeout(() => {
      setSelected((value) => (Math.min(value, images.length - 1) + 1) % images.length);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [selected, images.length, reducedMotion]);

  return (
    <section className="store-hero" aria-label="Bakery images" aria-roledescription="carousel">
      <div className="store-hero-copy">
        <p className="eyebrow">Maama Bakers · {branchName}</p>
        <h1>Fresh bakes,<br /><em>ready for pickup.</em></h1>
        <p>Find something good at your neighbourhood bakery.</p>
        <div className="hero-actions">
          <a className="primary-button" href="#menu" onClick={onExplore}>Explore menu →</a>
          {hasDeals ? <button type="button" className="hero-deals" onClick={onDeals}>Hot Deals</button> : null}
        </div>
      </div>
      <div className="store-hero-image">
        <Image src={current.image} alt={current.name} width={400} height={400} loading="eager" />
      </div>
    </section>
  );
}

function QuantityControl({
  productName,
  quantity,
  maxQuantity,
  onChange,
}: {
  productName: string;
  quantity: number;
  maxQuantity: number;
  onChange: (change: number) => void;
}) {
  if (quantity === 0) {
    return <button className="add-button" aria-label={`Add one ${productName}`} onClick={() => onChange(1)}>Add +</button>;
  }
  return (
    <div className="stepper">
      <button aria-label={`Remove one ${productName}`} onClick={() => onChange(-1)}>−</button>
      <span>{quantity}</span>
      <button aria-label={`Add one ${productName}`} disabled={quantity >= maxQuantity} onClick={() => onChange(1)}>+</button>
    </div>
  );
}

function VariantPrice({ variant }: { variant: MenuVariant }) {
  return <>
    <b>{rupees(variant.price_paise)}</b>
    {variant.deal ? <><s aria-label={`Regular price ${rupees(variant.regular_price_paise)}`}>{rupees(variant.regular_price_paise)}</s><small className="deal-label">{variant.deal.title}</small></> : null}
  </>;
}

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
  return createBrowserClient(url, key, {
    global: {
      headers: { 'Accept': 'application/json' },
      fetch: (url, options = {}) =>
        fetch(url, {
          ...options,
          // Bypass certificate validation for local development
        }).catch((error) => {
          // Retry with more details on error
          return fetch(url, options);
        }),
    },
  });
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
  const [sessionStatus, setSessionStatus] = useState<"checking" | "ready" | "signed-out" | "error">(
    supabase ? "checking" : "signed-out",
  );
  const [sessionRetry, setSessionRetry] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [qaAvailable, setQaAvailable] = useState(false);
  const [qaOpen, setQaOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const sessionVersion = useRef(0);
  const signOutObserved = useRef(false);
  const [persona, setPersona] = useState("customer");
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [showSignup, setShowSignup] = useState(false);
  const [signupForm, setSignupForm] = useState({ email: "", password: "", phone: "", name: "", confirmPassword: "" });
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [passwordStep, setPasswordStep] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [branchId, setBranchId] = useState("");
  const [products, setProducts] = useState<MenuProduct[]>([]);
  const [menuCategory, setMenuCategory] = useState("");
  const [menuSearch, setMenuSearch] = useState("");
  const [menuFood, setMenuFood] = useState<FoodFilter>("all");
  const [menuSort, setMenuSort] = useState<PriceSort>("default");
  const [menuRefresh, setMenuRefresh] = useState(0);
  const [pickupSlots, setPickupSlots] = useState<PickupSlot[]>([]);
  const [selectedPickupSlotId, setSelectedPickupSlotId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customCake, setCustomCake] = useState(false);
  const [cakeWeights, setCakeWeights] = useState<Record<string, number>>({});
  const [paymentMethods, setPaymentMethods] = useState<Record<string, "cash" | "upi">>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [branchSettings, setBranchSettings] = useState<BranchSettings[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartPrices, setCartPrices] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [menuLoading, setMenuLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [view, setView] = useState<"menu" | "team-menu" | "deals" | "orders" | "branches" | "manage-deals" | "food-types" | "items" | "whatsapp" | "users">("menu");
  const [users, setUsers] = useState<Array<{ id: string; email: string; name: string; role: "customer" | "staff" | "owner" | "admin"; phone: string }>>([])
  const [forgotPassword, setForgotPassword] = useState(false);
  const pendingOrder = useRef<{ signature: string; key: string } | null>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installHelp, setInstallHelp] = useState<"ios" | "browser" | null>(null);
  const [installAccepted, setInstallAccepted] = useState(false);
  const isInstalled = useSyncExternalStore(subscribeToInstallStatus, getInstalledSnapshot, () => false);
  const isIOS = isAppleMobileBrowser();

  const loadOrders = useCallback(async () => {
    const version = sessionVersion.current;
    const response = await fetch("/api/orders", { cache: "no-store" });
    if (response.ok) {
      const payload = (await response.json()) as { orders: Order[] };
      if (version === sessionVersion.current) setOrders(payload.orders);
    }
  }, []);

  const clearSessionView = useCallback(() => {
    sessionVersion.current += 1;
    setUser(null);
    setSessionStatus("signed-out");
    setAccountOpen(false);
    setQaAvailable(false);
    setQaOpen(false);
    setOrders([]);
    setCart({});
    setCartPrices({});
    setProducts([]);
    setBranches([]);
    setBranchId("");
    setSelectedPickupSlotId("");
    setCustomCake(false);
    setPersona("customer");
    setView("menu");
    pendingOrder.current = null;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        signOutObserved.current = true;
        clearSessionView();
      }
    });
    return () => subscription.unsubscribe();
  }, [supabase, clearSessionView]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const version = sessionVersion.current;
    const isCurrent = () => active && version === sessionVersion.current;
    void supabase.auth.getUser().then(async ({ data, error: authError }) => {
      if (!isCurrent()) return;
      if (authError && !isAuthSessionMissingError(authError)) {
        console.error("Session verification failed", authError);
        setSessionStatus("error");
        return;
      }
      if (!data.user) {
        setSessionStatus("signed-out");
        return;
      }
      setUser({
        id: data.user.id,
        email: data.user.email,
        phone: data.user.phone,
        displayName: data.user.user_metadata.display_name,
      });
      setSessionStatus("ready");
      setCustomerName(data.user.user_metadata.display_name ?? "");
      try {
        const { data: role, error } = await supabase.rpc("get_my_persona");
        if (error) throw error;
        if (!isCurrent()) return;
        setPersona(role);
        const branchesResponse = await fetch("/api/branches", { cache: "no-store" });
        const branchPayload = (await branchesResponse.json()) as { branches?: BranchSettings[]; error?: string };
        if (!isCurrent()) return;
        if (branchesResponse.ok) {
          setBranches(branchPayload.branches ?? []);
          const link = new URL(window.location.href);
          const linkedBranch = role === "customer" && link.searchParams.get("view") === "deals" ? link.searchParams.get("branch") : null;
          const preferredBranch = linkedBranch ?? window.localStorage.getItem("lastminute.branch");
          const availableBranches = branchPayload.branches ?? [];
          setBranchId(
            availableBranches.some((branch) => branch.id === preferredBranch)
              ? preferredBranch!
              : availableBranches[0]?.id ?? "",
          );
          if (role === "customer" && link.searchParams.get("view") === "deals") setView("deals");
          if (role === "customer" && availableBranches.length === 0) {
            setMessage("No pickup locations are currently available.");
            setMenuLoading(false);
          }
        } else {
          setMessage(branchPayload.error ?? "Could not load branches.");
        }
        await loadOrders();
      } catch (error) {
        console.error("Workspace initialization failed", error);
        if (isCurrent()) setMessage("Could not load your workspace. Please refresh and try again.");
      }
    }).catch((error: unknown) => {
      console.error("Session verification failed", error);
      if (isCurrent()) setSessionStatus("error");
    });
    return () => { active = false; };
  }, [supabase, loadOrders, sessionRetry]);

  useEffect(() => {
    if (!accountOpen) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountOpen(false);
        accountRef.current?.querySelector("button")?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountOpen]);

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
    let running = false;
    function refresh() {
      if (running) return;
      running = true;
      void fetch(`/api/menu?branchId=${branchId}`, { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          const payload = (await response.json()) as { products?: MenuProduct[]; error?: string };
          if (!response.ok) throw new Error(payload.error ?? "Could not load menu.");
          if (controller.signal.aborted) return;
          const nextProducts = payload.products ?? [];
          setProducts(nextProducts);
          if (!nextProducts.some((product) => product.product_variants.some((variant) => variant.available && variant.deal))) {
            setView((current) => current === "deals" ? "menu" : current);
          }
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Could not load menu.");
        })
        .finally(() => {
          running = false;
          if (!controller.signal.aborted) setMenuLoading(false);
        });
    }
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [branchId, user, persona, menuRefresh]);

  useEffect(() => {
    if (!user || persona !== "customer" || !branchId) return;
    const controller = new AbortController();
    void fetch(`/api/pickup-slots?branchId=${branchId}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { slots?: PickupSlot[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load pickup times.");
        if (!controller.signal.aborted) setPickupSlots(payload.slots ?? []);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Could not load pickup times.");
      });
    return () => controller.abort();
  }, [branchId, user, persona]);

  useEffect(() => {
    const ends = products.flatMap((product) => product.product_variants.flatMap((variant) =>
      variant.deal ? [Date.parse(variant.deal.ends_at)] : [],
    )).filter(Number.isFinite);
    if (ends.length === 0) return;
    const delay = Math.max(1000, Math.min(2_147_483_647, Math.min(...ends) - Date.now() + 250));
    const timer = window.setTimeout(() => setMenuRefresh((value) => value + 1), delay);
    return () => window.clearTimeout(timer);
  }, [products]);

  const menuCategories = useMemo(() => {
    const categories = new Map<string, number>();
    for (const product of products) {
      if (product.categories) categories.set(product.categories.name, product.categories.sort_order);
    }
    return [...categories].sort(([nameA, orderA], [nameB, orderB]) => orderA - orderB || nameA.localeCompare(nameB));
  }, [products]);
  const bakeryImages = useMemo(() =>
    ["Cakes", "Rolls & Hot Dogs", "Snacks", "Pizza", "Chaat", "Puffs"].flatMap((name) => {
      const product = products.find((item) => item.categories?.name === name && item.image_path);
      return product?.image_path ? [{ name: product.name, image: product.image_path }] : [];
    }), [products]);
  const dealProducts = useMemo(() => products.flatMap((product) => {
    const variants = product.product_variants.filter((variant) => variant.available && variant.deal);
    return variants.length ? [{ ...product, product_variants: variants }] : [];
  }), [products]);
  const hasHotDeals = dealProducts.length > 0;
  const visibleProducts = useMemo(() => filterAndSortMenu(
    view === "deals" ? dealProducts : products, menuCategory, menuSearch, menuFood, menuSort,
  ), [view, dealProducts, products, menuCategory, menuSearch, menuFood, menuSort]);
  const variantsById = useMemo(() => new Map(products.flatMap((product) =>
    product.product_variants.map((variant) => [variant.id, variant] as const),
  )), [products]);
  const cartEntries = Object.entries(cart).filter(([, quantity]) => quantity > 0);
  const unavailableCartItems = cartEntries.some(([id]) => !variantsById.get(id)?.available || cartPrices[id] === undefined);
  const changedCartPrices = cartEntries.some(([id]) => variantsById.get(id)?.price_paise !== cartPrices[id]);
  const excessiveDealQuantities = cartEntries.some(([id, quantity]) => {
    const remaining = variantsById.get(id)?.deal?.remaining;
    return remaining !== null && remaining !== undefined && quantity > remaining;
  });

  const cartTotal = useMemo(
    () => Object.entries(cart).reduce((sum, [id, quantity]) => sum + quantity * (cartPrices[id] ?? 0), 0),
    [cart, cartPrices],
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
          // Request OTP via custom endpoint
          const response = await fetch("/api/auth/phone-login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone, step: "request" }),
          });
          const data = (await response.json()) as { error?: string; message?: string };
          if (!response.ok) throw new Error(data.error ?? "Failed to send OTP");
          setOtpSent(true);
          setMessage(data.message ?? "Enter the one-time code sent to your phone.");
        } else {
          // Verify OTP via custom endpoint
          const response = await fetch("/api/auth/phone-login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone, otp, step: "verify" }),
          });
          const data = (await response.json()) as { error?: string; userId?: string; email?: string };
          if (!response.ok) throw new Error(data.error ?? "Failed to verify OTP");
          
          // For local dev, we got the user info - now sign them in with their email
          if (data.email) {
            // Use password sign-in with the customer's email
            setMessage("Signing you in...");
            const { error } = await supabase.auth.signInWithPassword({ 
              email: data.email, 
              password: "111111" // Demo password
            });
            if (error) throw error;
          }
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

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    
    // Validation
    if (!signupForm.email || !signupForm.password || !signupForm.phone || !signupForm.name) {
      setMessage("Please fill in all fields.");
      return;
    }
    if (signupForm.password.length < 6) {
      setMessage("Password must be at least 6 characters.");
      return;
    }
    if (signupForm.password !== signupForm.confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }
    if (!signupForm.email.includes("@")) {
      setMessage("Please enter a valid email.");
      return;
    }
    if (signupForm.phone.replace(/[^\d+]/g, "").length < 10) {
      setMessage("Please enter a valid phone number.");
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const cleanPhone = signupForm.phone.replace(/[^\d+]/g, "").startsWith("+") ? signupForm.phone.replace(/[^\d+]/g, "") : `+91${signupForm.phone.replace(/[^\d+]/g, "")}`;
      
      // Create the user account as CUSTOMER only
      const { data, error } = await supabase.auth.signUp({
        email: signupForm.email.trim(),
        password: signupForm.password,
        options: {
          emailRedirectTo: `${typeof window !== 'undefined' ? window.location.origin : ''}/auth/callback`,
          data: {
            display_name: signupForm.name,
            phone: cleanPhone,
            role: "customer",
          },
        },
      });

      if (error) throw error;
      if (!data.user?.id) throw new Error("Failed to create user");

      // Create customer profile in database
      const { error: profileError } = await supabase
        .from("customers")
        .insert({
          id: data.user.id,
          email: signupForm.email.trim(),
          phone: cleanPhone,
          name: signupForm.name,
        });

      if (profileError) throw profileError;

      setMessage("✅ Account created! Please check your email to verify your account before signing in.");
      setShowSignup(false);
      setSignupForm({ email: "", password: "", phone: "", name: "", confirmPassword: "" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Signup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    setMessage("");
    signOutObserved.current = false;
    try {
      if (process.env.NEXT_PUBLIC_VERCEL_ENV === "preview") {
        const response = await fetch("/api/qa-demo", { method: "DELETE" });
        if (!response.ok) throw new Error("Could not end QA tester access.");
      }
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        console.error("Sign-out failed", error);
        setMessage(signOutObserved.current
          ? "Signed out on this device, but the server could not confirm session revocation."
          : "Could not sign out. Please try again.");
      } else {
        clearSessionView();
      }
    } catch (error) {
      console.error("Sign-out failed", error);
      setMessage(signOutObserved.current
        ? "Signed out on this device, but the server could not confirm session revocation."
        : "Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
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
    if (cartEntries.length === 0) return;
    if (unavailableCartItems || changedCartPrices || excessiveDealQuantities) {
      setMessage("Review your cart before placing the order.");
      return;
    }
    const lines = cartEntries.map(([variantId, quantity]) => {
      const product = products.find((item) => item.product_variants.some((variant) => variant.id === variantId));
      return {
        variantId,
        quantity,
        expectedUnitPricePaise: cartPrices[variantId],
        ...(product?.categories?.name === "Cakes" && customCake ? { customizations: { custom_cake: true } } : {}),
      };
    });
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
      if (!response.ok) {
        if (response.status === 409) setMenuRefresh((value) => value + 1);
        throw new Error(payload.error ?? "Could not place order.");
      }
      pendingOrder.current = null;
      setCart({});
      setCartPrices({});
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

  function showMenu(category = "") {
    setView("menu");
    setMenuSearch("");
    setMenuCategory(category);
  }

  function showDeals() {
    setView("deals");
    setMenuSearch("");
    setMenuCategory("");
    setMenuFood("all");
  }

  function changeBranch(nextBranchId: string) {
    if (nextBranchId === branchId) return;
    if (cartEntries.length > 0 && !window.confirm("Changing location will clear your cart. Continue?")) return;
    setBranchId(nextBranchId);
    window.localStorage.setItem("lastminute.branch", nextBranchId);
    setCart({});
    setCartPrices({});
    setProducts([]);
    setPickupSlots([]);
    setMenuLoading(true);
    setView((current) => current === "deals" ? "menu" : current);
    setSelectedPickupSlotId("");
    setCustomCake(false);
    setMenuCategory("");
    pendingOrder.current = null;
  }

  function changeQuantity(variantId: string, change: number, price: number, maxQuantity: number) {
    if (change > 0 && !(cart[variantId] > 0)) {
      setCartPrices((prices) => ({ ...prices, [variantId]: price }));
    }
    setCart((items) => ({
      ...items,
      [variantId]: change < 0
        ? Math.max(0, (items[variantId] ?? 0) + change)
        : Math.min(100, maxQuantity, (items[variantId] ?? 0) + change),
    }));
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="header-brand-group">
          <Link className="brand" href="/">{user && persona === "customer" ? <>Last<span>Minute</span></> : <>last<span>minute</span></>}</Link>
          {user && persona === "customer" && branches.length > 0 ? (
            <label className="header-location">
              <span>Pickup at</span>
              <select aria-label="Pickup location" value={branchId} disabled={loading} onChange={(event) => changeBranch(event.target.value)}>
                {branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        {user && persona === "customer" ? (
          <nav className="store-nav" aria-label="Workspace sections">
            <button type="button" className={view === "menu" && menuCategory !== "Cakes" ? "active" : ""} aria-current={view === "menu" && menuCategory !== "Cakes" ? "page" : undefined} onClick={() => showMenu()}>
              <svg className="store-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
              <span>Menu</span>
            </button>
            {menuCategories.some(([name]) => name === "Cakes") ? <button type="button" className={view === "menu" && menuCategory === "Cakes" ? "active" : ""} aria-current={view === "menu" && menuCategory === "Cakes" ? "page" : undefined} onClick={() => showMenu("Cakes")}>
              <svg className="store-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h16M6 20v-8h12v8M6 15c2 2 4-2 6 0s4-2 6 0M12 4v3M10 9h4" /></svg>
              <span>Cakes</span>
            </button> : null}
            {hasHotDeals ? <button type="button" className={view === "deals" ? "active" : ""} aria-current={view === "deals" ? "page" : undefined} onClick={showDeals}>
              <svg className="store-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3c1 4-2 5-2 8-1-1-2-2-2-4-3 3-4 5-4 8a8 8 0 0 0 16 0c0-4-3-7-5-8 0 2-1 3-2 4 0-3 1-5-1-8Z" /></svg>
              <span>Hot Deals</span>
            </button> : null}
            <button type="button" className={view === "orders" ? "active" : ""} aria-current={view === "orders" ? "page" : undefined} onClick={() => setView("orders")}>
              <svg className="store-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8ZM9 8V6a3 3 0 0 1 6 0v2" /></svg>
              <span>Orders <span className="store-nav-count">{orders.length}</span></span>
            </button>
          </nav>
        ) : null}
        <div className="header-actions">
          {!isInstalled && !installAccepted ? <button className="install-button" onClick={() => void installApp()}>Install app</button> : null}
          {user ? <div className="account" ref={accountRef}>
            <button type="button" className="account-trigger" aria-label="Account" aria-expanded={accountOpen} aria-controls="account-panel" onClick={() => setAccountOpen((open) => !open)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5" /></svg>
              <span>{persona}</span>
            </button>
            {accountOpen ? <div className="account-panel" id="account-panel">
              <strong>{user.displayName || "Your account"}</strong>
              {user.phone || user.email ? <span>{user.phone ?? user.email}</span> : null}
              <span className="account-role">{persona}</span>
              {persona === "customer" && branchId ? <WhatsAppConsent key={branchId} branchId={branchId} branchName={selectedBranchName} /> : null}
              {qaAvailable ? <button type="button" className="text-button" onClick={() => { setQaOpen(true); setAccountOpen(false); }}>Switch QA persona</button> : null}
              <button type="button" className="text-button" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? "Signing out…" : "Sign out"}</button>
            </div> : null}
          </div> : null}
        </div>
      </header>

      {user ? <QuickDemo open={qaOpen} onClose={() => setQaOpen(false)} onAvailability={setQaAvailable} /> : null}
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
      {!user && sessionStatus === "checking" ? (
        <section className="session-state" role="status">Checking your session…</section>
      ) : !user && sessionStatus === "error" ? (
        <section className="session-state" role="alert">
          <p>We couldn&apos;t verify your session. Check your connection and try again.</p>
          <button type="button" className="primary-button" onClick={() => { setSessionStatus("checking"); setSessionRetry((value) => value + 1); }}>Try again</button>
          <button type="button" className="text-button" onClick={() => setSessionStatus("signed-out")}>Sign in again</button>
        </section>
      ) : !user ? (
        <section className="login-layout">
          <div className="welcome">
            <p className="eyebrow">Freshly baked. Right on time.</p>
            <h1>Good things<br />happen <em>last minute.</em></h1>
            <p>Order from your neighbourhood Maama Bakers, or sign in to manage your store.</p>
            <div className="feature-points"><span>01 / Made fresh</span><span>02 / Ready for pickup</span></div>
          </div>
          <div className="login-card">
            <p className="eyebrow">Your account</p>
            <h2>{showSignup ? "Create account" : "Welcome back"}</h2>
            <p className="muted">{showSignup ? "Join us today! Create your account to start ordering." : "Customers sign in with mobile OTP. Store teams use their work email."}</p>
            
            {!showSignup ? (
              <>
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
                <div style={{ marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #e0e0e0", textAlign: "center" }}>
                  <p className="muted">Don't have an account?</p>
                  <button type="button" className="text-button" onClick={() => setShowSignup(true)}>Create one now</button>
                </div>
              </>
            ) : (
              <>
                <form onSubmit={handleSignup} className="form-stack">
                  <p className="muted" style={{ marginBottom: "1rem", fontSize: "0.9rem" }}>Create your customer account to browse and place orders.</p>
                  <label>
                    Full name
                    <input required value={signupForm.name} onChange={(e) => setSignupForm({...signupForm, name: e.target.value})} placeholder="Your name" />
                  </label>
                  <label>
                    Email address
                    <input required type="email" autoComplete="email" value={signupForm.email} onChange={(e) => setSignupForm({...signupForm, email: e.target.value})} placeholder="your@email.com" />
                  </label>
                  <label>
                    Phone number
                    <input required type="tel" autoComplete="tel" value={signupForm.phone} onChange={(e) => setSignupForm({...signupForm, phone: e.target.value})} placeholder="+91 90000 00001" />
                  </label>
                  <label>
                    Password
                    <input required type="password" autoComplete="new-password" value={signupForm.password} onChange={(e) => setSignupForm({...signupForm, password: e.target.value})} placeholder="At least 6 characters" />
                  </label>
                  <label>
                    Confirm password
                    <input required type="password" autoComplete="new-password" value={signupForm.confirmPassword} onChange={(e) => setSignupForm({...signupForm, confirmPassword: e.target.value})} placeholder="Confirm your password" />
                  </label>
                  <button className="primary-button" disabled={loading || !supabase}>
                    {loading ? <><span className="spinner" /> Creating account</> : "Create account"}
                  </button>
                </form>
                <div style={{ marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #e0e0e0", textAlign: "center" }}>
                  <p className="muted">Already have an account?</p>
                  <button type="button" className="text-button" onClick={() => {
                    setShowSignup(false);
                    setSignupForm({ email: "", password: "", phone: "", name: "", confirmPassword: "" });
                    setMessage("");
                  }}>Sign in here</button>
                </div>
              </>
            )}
          </div>
        </section>
      ) : (
        <section className={`dashboard${persona === "customer" ? " customer-store" : ""}`}>
          {persona !== "customer" ? <div className="dashboard-heading">
            <div><p className="eyebrow">{persona} workspace</p><h1>Your store, in sync.</h1></div>
          </div> : null}
          {persona !== "customer" ? <nav className="tabs" aria-label="Workspace sections">
            <button className={view === "team-menu" ? "active" : ""} onClick={() => setView("team-menu")}>Menu</button>
            <button className={view === "orders" ? "active" : ""} onClick={() => setView("orders")}>Orders <span>{orders.length}</span></button>
            {persona === "admin" ? <button className={view === "branches" ? "active" : ""} onClick={() => {
              setView("branches");
              void loadBranchSettings().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not load branch settings."));
            }}>Branches</button> : null}
            {persona === "admin" ? <button className={view === "users" ? "active" : ""} onClick={() => setView("users")}>Users</button> : null}
            {persona === "owner" || persona === "admin" ? <button className={view === "manage-deals" ? "active" : ""} onClick={() => setView("manage-deals")}>Hot Deals</button> : null}
            {persona === "owner" || persona === "admin" ? <button className={view === "food-types" ? "active" : ""} onClick={() => setView("food-types")}>Food types</button> : null}
            {persona === "owner" || persona === "admin" ? <button className={view === "items" ? "active" : ""} onClick={() => setView("items")}>Items</button> : null}
            {persona === "owner" || persona === "admin" ? <button className={view === "whatsapp" ? "active" : ""} onClick={() => setView("whatsapp")}>WhatsApp</button> : null}
          </nav> : null}
          {view === "team-menu" && persona !== "customer" ? <TeamMenu /> : view === "whatsapp" && (persona === "owner" || persona === "admin") ? <WhatsAppSettings /> : view === "items" && (persona === "owner" || persona === "admin") ? <CatalogueManager /> : view === "food-types" && (persona === "owner" || persona === "admin") ? <FoodTypeManager /> : view === "manage-deals" && (persona === "owner" || persona === "admin") ? <DealManager /> : view === "branches" && persona === "admin" ? (
            <section className="branch-list">
              <p className="muted">Confirm address, contact and hours before publishing. Pausing ordering keeps the branch visible but prevents new orders.</p>
              {branchSettings.map((branch) => <BranchEditor key={branch.id} branch={branch} onSave={saveBranchSettings} />)}
            </section>
          ) : view === "users" && persona === "admin" ? (
            <section className="form-stack">
              <h2>Manage Users</h2>
              <div style={{ marginBottom: "2rem", padding: "1rem", backgroundColor: "#f5f5f5", borderRadius: "8px" }}>
                <h3 style={{ marginTop: 0 }}>Add New User</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                  <label>
                    Name
                    <input type="text" placeholder="Full name" id="new-user-name" />
                  </label>
                  <label>
                    Email
                    <input type="email" placeholder="email@example.com" id="new-user-email" />
                  </label>
                  <label>
                    Phone
                    <input type="tel" placeholder="+91 90000 00001" id="new-user-phone" />
                  </label>
                  <label>
                    Password
                    <input type="password" placeholder="At least 6 characters" id="new-user-password" />
                  </label>
                  <label>
                    Role
                    <select id="new-user-role">
                      <option value="customer">Customer</option>
                      <option value="staff">Staff</option>
                      <option value="owner">Owner</option>
                      <option value="admin">Admin</option>
                    </select>
                  </label>
                </div>
                <button className="primary-button" onClick={async () => {
                  if (!supabase) return;
                  const name = (document.getElementById("new-user-name") as HTMLInputElement)?.value.trim();
                  const email = (document.getElementById("new-user-email") as HTMLInputElement)?.value.trim();
                  const phone = (document.getElementById("new-user-phone") as HTMLInputElement)?.value.trim();
                  const password = (document.getElementById("new-user-password") as HTMLInputElement)?.value;
                  const role = (document.getElementById("new-user-role") as HTMLSelectElement)?.value as "customer" | "staff" | "owner" | "admin";

                  if (!name || !email || !phone || !password || !role) {
                    setMessage("Please fill in all fields.");
                    return;
                  }
                  if (password.length < 6) {
                    setMessage("Password must be at least 6 characters.");
                    return;
                  }

                  setLoading(true);
                  setMessage("");
                  try {
                    const cleanPhone = phone.replace(/[^\d+]/g, "").startsWith("+") ? phone.replace(/[^\d+]/g, "") : `+91${phone.replace(/[^\d+]/g, "")}`;
                    
                    // Create user via API endpoint
                    const response = await fetch("/api/admin/create-user", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ email, password, name, phone: cleanPhone, role }),
                    });

                    const data = (await response.json()) as { error?: string; success?: boolean; userId?: string; message?: string };
                    if (!response.ok) throw new Error(data.error ?? "Failed to create user");

                    setMessage(`✅ ${data.message}`);
                    (document.getElementById("new-user-name") as HTMLInputElement).value = "";
                    (document.getElementById("new-user-email") as HTMLInputElement).value = "";
                    (document.getElementById("new-user-phone") as HTMLInputElement).value = "";
                    (document.getElementById("new-user-password") as HTMLInputElement).value = "";
                    (document.getElementById("new-user-role") as HTMLSelectElement).value = "customer";
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : "Failed to create user.");
                  } finally {
                    setLoading(false);
                  }
                }} disabled={loading}>
                  {loading ? "Creating..." : "Create user"}
                </button>
              </div>
            </section>
          ) : (view === "menu" || view === "deals") && persona === "customer" ? (
            <div className="product-layout">
              {view === "menu" ? <StoreHero images={bakeryImages} branchName={selectedBranchName} onExplore={() => showMenu()} hasDeals={hasHotDeals} onDeals={showDeals} /> : null}
              <div className="menu-heading" id="menu">
                <div><p className="eyebrow">Maama Bakers · {selectedBranchName}</p><h2>{view === "deals" ? "Hot Deals" : "Our menu"}</h2><p>{view === "deals" ? "Current deals at your pickup location." : "Freshly baked favourites for pickup."}</p></div>
                {!menuLoading && products.length > 0 ? <span>{visibleProducts.length} {visibleProducts.length === 1 ? "item" : "items"}</span> : null}
              </div>
              <div className="menu-filters">
                <input aria-label="Search menu" type="search" value={menuSearch} onChange={(event) => setMenuSearch(event.target.value)} placeholder="Search cakes, snacks, puffs…" />
                <div className="category-filters" role="group" aria-label="Filter by category">
                  <button type="button" className={!menuCategory ? "active" : ""} aria-pressed={!menuCategory} onClick={() => setMenuCategory("")}>All</button>
                  {menuCategories.map(([name]) => <button type="button" className={menuCategory === name ? "active" : ""} aria-pressed={menuCategory === name} onClick={() => setMenuCategory(name)} key={name}>{name}</button>)}
                </div>
                <div className="menu-options">
                  <label>Food type<select value={menuFood} onChange={(event) => {
                    const value = event.target.value;
                    if (value === "all" || value === "veg" || value === "non_veg" || value === "egg") setMenuFood(value);
                  }}><option value="all">All food types</option><option value="veg">Veg</option><option value="non_veg">Non-veg (including egg)</option><option value="egg">Contains egg</option></select></label>
                  <label>Sort by<select value={menuSort} onChange={(event) => {
                    const value = event.target.value;
                    if (value === "default" || value === "low" || value === "high") setMenuSort(value);
                  }}><option value="default">Recommended</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label>
                </div>
              </div>
              <section className="product-grid">
                {menuLoading && products.length === 0 ? <p className="muted">Loading the branch menu…</p> : null}
                {!menuLoading && products.length === 0 ? <p className="muted">No products available for this branch yet.</p> : null}
                {!menuLoading && products.length > 0 && visibleProducts.length === 0 ? <p className="muted">No products match your filters.</p> : null}
                {visibleProducts.map((product) => {
                  const isCake = product.categories?.name === "Cakes";
                  const selectedIndex = Math.min(cakeWeights[product.id] ?? 0, product.product_variants.length - 1);
                  const selectedVariant = product.product_variants[selectedIndex];
                  const fromPrice = startingPrice(product);
                  return (
                  <article className="product-card" key={product.id}>
                    {product.image_path ? <Image src={product.image_path} alt={product.name} width={600} height={400} /> : <div className="image-placeholder">Maama Bakers</div>}
                    <div className="product-info">
                      <span className="category">{product.categories?.name}</span><h3>{product.name}</h3>
                      <FoodTypeLabel labels={product.dietary_labels} />
                      {product.product_variants.length > 1 && fromPrice !== null ? <p className="starting-price">From {rupees(fromPrice)}</p> : null}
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
                            <span>Price<VariantPrice variant={selectedVariant} /></span>
                            {selectedVariant.available ? (
                              <QuantityControl productName={product.name} quantity={cart[selectedVariant.id] ?? 0} maxQuantity={selectedVariant.deal?.remaining ?? 100} onChange={(change) => changeQuantity(selectedVariant.id, change, selectedVariant.price_paise, selectedVariant.deal?.remaining ?? 100)} />
                            ) : <small className="sold-out">Sold out</small>}
                          </div>
                        </>
                      ) : null}
                      {!isCake && product.product_variants.map((variant) => (
                        <div className="variant-row" key={variant.id}>
                          <span>{variant.name}<VariantPrice variant={variant} /></span>
                          {variant.available ? (
                            <QuantityControl productName={product.name} quantity={cart[variant.id] ?? 0} maxQuantity={variant.deal?.remaining ?? 100} onChange={(change) => changeQuantity(variant.id, change, variant.price_paise, variant.deal?.remaining ?? 100)} />
                          ) : <small className="sold-out">Sold out</small>}
                        </div>
                      ))}
                    </div>
                  </article>
                  );
                })}
              </section>
              {cartEntries.length > 0 ? (
                <aside className="cart-bar">
                  {unavailableCartItems || changedCartPrices || excessiveDealQuantities ? <div className="cart-alert" role="status">
                    <span>{unavailableCartItems ? "Some items are no longer available." : excessiveDealQuantities ? "Deal quantities have changed." : "Prices have changed. Review your cart."}</span>
                    {!unavailableCartItems && excessiveDealQuantities ? <button type="button" className="text-button" onClick={() => {
                      setCart((items) => Object.fromEntries(Object.entries(items).map(([id, quantity]) => {
                        const remaining = variantsById.get(id)?.deal?.remaining;
                        return [id, remaining === null || remaining === undefined ? quantity : Math.min(quantity, remaining)];
                      })));
                      setMessage("Cart quantities updated. Review your order.");
                    }}>Adjust quantities</button> : null}
                    {!unavailableCartItems && !excessiveDealQuantities && changedCartPrices ? <button type="button" className="text-button" onClick={() => {
                      const prices: Record<string, number> = {};
                      for (const [id] of cartEntries) {
                        const variant = variantsById.get(id);
                        if (!variant?.available) {
                          setMessage("Some items are no longer available. Clear your cart to continue.");
                          return;
                        }
                        prices[id] = variant.price_paise;
                      }
                      setCartPrices(prices);
                      setMessage("Cart prices updated. Review your total before ordering.");
                    }}>Update prices</button> : null}
                    <button type="button" className="text-button" onClick={() => { setCart({}); setCartPrices({}); setCustomCake(false); }}>Clear cart</button>
                  </div> : null}
                  <label className="checkout-name">Name for pickup<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Your name" maxLength={80} /></label>
                  <label className="checkout-slot">Pickup time<select value={selectedPickupSlotId} onChange={(event) => setSelectedPickupSlotId(event.target.value)}><option value="">As soon as possible</option>{pickupSlots.filter((slot) => !customCake || slot.custom_lead_available).map((slot) => <option value={slot.id} key={slot.id}>{new Date(slot.starts_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</option>)}</select></label>
                  {products.some((product) => product.categories?.name === "Cakes" && product.product_variants.some((variant) => (cart[variant.id] ?? 0) > 0)) ? <label className="custom-cake"><input type="checkbox" checked={customCake} onChange={(event) => {
                    const checked = event.target.checked;
                    setCustomCake(checked);
                    if (checked && pickupSlots.find((slot) => slot.id === selectedPickupSlotId && !slot.custom_lead_available)) setSelectedPickupSlotId("");
                  }} /> Custom cake (2+ hours’ lead time)</label> : null}
                  <span>Cart total <b>{rupees(cartTotal)}</b></span>
                  <button className="primary-button" disabled={loading || !customerName.trim() || unavailableCartItems || changedCartPrices || excessiveDealQuantities || (customCake && !selectedPickupSlotId)} onClick={placeOrder}>Place order · pay at counter</button>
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
