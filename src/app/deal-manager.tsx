"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { validateDeal, type DealErrors } from "@/lib/deals";
import { rupees, type MenuProduct } from "@/lib/menu";

type Branch = { id: string; name: string };
type ManagedDeal = {
  id: string;
  title: string;
  status: string;
  ends_at: string;
  offer_lines: { variant_id: string; offer_price_paise: number; allocation: number | null; reserved: number; sold: number }[];
};
type DealCampaign = {
  id: string;
  title: string;
  ends_at: string;
  branches: { id: string; name: string; outcome: "pending" | "published" | "skipped"; reason: string | null; offer_status: string | null }[];
};
type DealDraft = {
  branchId: string; variantId: string; title: string; endsAt: string;
  discountType: "price" | "percent"; discountValue: number; allocation: number | null; requestId: string;
};
type WhatsappPreview = {
  brandName: string; recipientCount: number; ratePaise: number; estimatedCostPaise: number;
};
type PreparedNotification = { jobId: string; recipientCount: number; estimatedCostPaise: number };
type PublishedDeal = { offerId: string | null; campaignId: string | null };
type JobStatus = { status: string; counts: Record<string, number>; errors?: { message: string; count: number }[] };

class WhatsappRequestError extends Error {
  constructor(message: string, readonly schedulingUnknown = false) { super(message); }
}

async function whatsappRequest(body: object) {
  const response = await fetch("/api/whatsapp", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const payload = (await response.json()) as {
    data?: unknown; error?: string; schedulingUnknown?: boolean; mode?: string; configurationError?: string | null; appUrl?: string | null;
  };
  if (!response.ok) throw new WhatsappRequestError(payload.error ?? "Could not prepare WhatsApp notification.", payload.schedulingUnknown);
  return payload;
}

export default function DealManager() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState("");
  const [products, setProducts] = useState<MenuProduct[]>([]);
  const [deals, setDeals] = useState<ManagedDeal[]>([]);
  const [campaigns, setCampaigns] = useState<DealCampaign[]>([]);
  const [search, setSearch] = useState("");
  const [variantId, setVariantId] = useState("");
  const [title, setTitle] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [discountType, setDiscountType] = useState<"price" | "percent">("price");
  const [discount, setDiscount] = useState("");
  const [quantityType, setQuantityType] = useState<"limited" | "unlimited">("limited");
  const [quantity, setQuantity] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<DealErrors>({});
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [draft, setDraft] = useState<DealDraft | null>(null);
  const [notify, setNotify] = useState(false);
  const [whatsappMessage, setWhatsappMessage] = useState("");
  const [preview, setPreview] = useState<WhatsappPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [deliveryMode, setDeliveryMode] = useState("");
  const [appUrl, setAppUrl] = useState("");
  const [published, setPublished] = useState<PublishedDeal | null>(null);
  const [prepared, setPrepared] = useState<PreparedNotification | null>(null);
  const [jobId, setJobId] = useState("");
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [schedulingUnknown, setSchedulingUnknown] = useState(false);

  const loadBranch = useCallback(async (id: string, signal?: AbortSignal) => {
    const [menuResponse, dealsResponse] = await Promise.all([
      fetch(`/api/menu?branchId=${id}`, { cache: "no-store", signal }),
      fetch(`/api/deals?branchId=${id}`, { cache: "no-store", signal }),
    ]);
    const menuPayload = (await menuResponse.json()) as { products?: MenuProduct[]; error?: string };
    const dealsPayload = (await dealsResponse.json()) as { deals?: ManagedDeal[]; error?: string };
    if (!menuResponse.ok) throw new Error(menuPayload.error ?? "Could not load branch products.");
    if (!dealsResponse.ok) throw new Error(dealsPayload.error ?? "Could not load deals.");
    return { products: menuPayload.products ?? [], deals: dealsPayload.deals ?? [], campaigns: [] as DealCampaign[] };
  }, []);

  const loadSelection = useCallback(async (id: string, signal?: AbortSignal) => {
    if (id !== "all") return loadBranch(id, signal);
    const [historyResponse, ...menuResponses] = await Promise.all([
      fetch("/api/deals?branchId=all", { cache: "no-store", signal }),
      ...branches.map((branch) => fetch(`/api/menu?branchId=${branch.id}`, { cache: "no-store", signal })),
    ]);
    const history = (await historyResponse.json()) as { campaigns?: DealCampaign[]; error?: string };
    if (!historyResponse.ok) throw new Error(history.error ?? "Could not load all-branch deals.");
    const menus = await Promise.all(menuResponses.map(async (response) => {
      const payload = (await response.json()) as { products?: MenuProduct[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not load branch products.");
      return payload.products ?? [];
    }));
    const products = new Map<string, MenuProduct>();
    for (const product of menus.flat()) {
      const existing = products.get(product.id);
      if (!existing) products.set(product.id, { ...product, product_variants: [...product.product_variants] });
      else {
        const existingIds = new Set(existing.product_variants.map((variant) => variant.id));
        existing.product_variants.push(...product.product_variants.filter((variant) => !existingIds.has(variant.id)));
      }
    }
    return { products: [...products.values()], deals: [] as ManagedDeal[], campaigns: history.campaigns ?? [] };
  }, [branches, loadBranch]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/deals", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { branches?: Branch[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load branches.");
        if (controller.signal.aborted) return;
        const options = payload.branches ?? [];
        setBranches(options);
        setBranchId(options[0]?.id ?? "");
        if (options.length === 0) setLoading(false);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "Could not load branches.");
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!jobId) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(`/api/whatsapp?jobId=${jobId}`, { cache: "no-store", signal: controller.signal });
        const payload = (await response.json()) as { data?: JobStatus; error?: string };
        if (!response.ok || !payload.data) throw new Error(payload.error ?? "Could not load notification status.");
        if (!controller.signal.aborted) setJobStatus(payload.data);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load notification status.");
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [jobId]);

  useEffect(() => {
    if (!branchId) return;
    const controller = new AbortController();
    void loadSelection(branchId, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setProducts(payload.products);
        setDeals(payload.deals);
        setCampaigns(payload.campaigns);
        setNow(Date.now());
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load deals.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [branchId, loadSelection]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const variants = useMemo(() => products.flatMap((product) =>
    product.product_variants.map((variant) => ({ ...variant, productName: product.name })),
  ), [products]);
  const selectedVariant = variants.find((variant) => variant.id === variantId);
  const visibleVariants = variants.filter((variant) =>
    `${variant.productName} ${variant.name}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  function clearFieldError(field: keyof DealErrors) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function reviewDeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const { errors, discountValue, allocation, endsAt: end } = validateDeal({
      branchId, title, variantId, regularPricePaise: selectedVariant?.regular_price_paise ?? null,
      compareRegularPrice: branchId !== "all",
      discountType, discount, endsAt, quantityType, quantity,
    }, Date.now());
    setFieldErrors(errors);
    if (errors.branch) setError(errors.branch);
    if (Object.keys(errors).length > 0 || discountValue === null || end === null) return;
    const deal: DealDraft = { branchId, variantId, title: title.trim(), endsAt: end, discountType, discountValue, allocation, requestId: crypto.randomUUID() };
    const location = branchId === "all" ? "at participating branches" : `at ${branches.find((branch) => branch.id === branchId)?.name ?? "the selected branch"}`;
    const offer = discountType === "price" ? `for ${rupees(discountValue)}` : `at ${discountValue / 100}% off`;
    setWhatsappMessage(`${deal.title}: ${selectedVariant?.productName ?? "Item"} ${offer} ${location}. Ends ${new Date(end).toLocaleString()}.`);
    setDraft(deal);
    setNotify(false);
    setPreview(null);
    setPreviewError("");
    setPublished(null);
    setPrepared(null);
    setSchedulingUnknown(false);
  }

  async function loadWhatsappPreview(deal: DealDraft) {
    setSaving(true);
    setPreviewError("");
    try {
      const payload = await whatsappRequest({ action: "preview", ...deal });
      setPreview(payload.data as WhatsappPreview);
      setDeliveryMode(payload.mode ?? "disabled");
      setAppUrl(payload.appUrl ?? "");
      if (payload.configurationError) setPreviewError(payload.configurationError);
    } catch (reason) {
      setPreview(null);
      setPreviewError(reason instanceof Error ? reason.message : "Could not preview WhatsApp.");
    } finally {
      setSaving(false);
    }
  }

  async function refreshDeals(id: string) {
    const refreshed = await loadSelection(id);
    setProducts(refreshed.products);
    setDeals(refreshed.deals);
    setCampaigns(refreshed.campaigns);
    setNow(Date.now());
  }

  function resetDeal() {
    setDraft(null);
    setNotify(false);
    setPreview(null);
    setPrepared(null);
    setPublished(null);
    setSchedulingUnknown(false);
    setTitle("");
    setDiscount("");
    setQuantity("");
    setVariantId("");
    setEndsAt("");
  }

  async function prepareNotification(deal: PublishedDeal) {
    const result = await whatsappRequest({ action: "prepare", ...deal, message: whatsappMessage.trim() });
    setPrepared(result.data as PreparedNotification);
  }

  async function publishDeal(andSend: boolean) {
    if (!draft) return;
    setSaving(true);
    setError("");
    setPreviewError("");
    try {
      let deal = published;
      if (!deal) {
        const response = await fetch("/api/deals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
        const payload = (await response.json()) as { error?: string; offerId?: string; campaignId?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not publish deal.");
        deal = { offerId: payload.offerId ?? null, campaignId: payload.campaignId ?? null };
        setPublished(deal);
        setNotice(draft.branchId === "all" ? "Deal processed. Review the branch results below." : "Deal published.");
      }
      if (andSend) {
        await prepareNotification(deal);
        try { await refreshDeals(draft.branchId); }
        catch (reason) { setError(reason instanceof Error ? reason.message : "Could not refresh deals."); }
        return;
      }
      const id = draft.branchId;
      resetDeal();
      try { await refreshDeals(id); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "Could not refresh deals."); }
    } catch (reason) {
      setPreviewError(reason instanceof Error ? reason.message : "Could not publish deal.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmNotification() {
    if (!prepared || !draft) return;
    setSaving(true);
    setPreviewError("");
    try {
      await whatsappRequest({ action: "confirm", ...prepared });
    } catch (reason) {
      if (!(reason instanceof WhatsappRequestError) || reason.schedulingUnknown) {
        setSchedulingUnknown(true);
        setJobId(prepared.jobId);
        setPreviewError(`Scheduling could not be confirmed for notification ${prepared.jobId}. You can retry scheduling; already claimed messages will not be resent.`);
      } else {
        setPreviewError(reason.message);
      }
      setSaving(false);
      return;
    }
    setJobId(prepared.jobId);
    setJobStatus(null);
    setNotice(deliveryMode === "test" ? "Deal published. Test notification queued; no real messages will be sent." : "Deal published. WhatsApp notification queued.");
    const id = draft.branchId;
    resetDeal();
    try { await refreshDeals(id); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not refresh deals."); }
    finally { setSaving(false); }
  }

  async function resumeNotification() {
    if (!prepared || !draft) return;
    setSaving(true);
    setPreviewError("");
    try {
      await whatsappRequest({ action: "resume", jobId: prepared.jobId });
    } catch (reason) {
      setPreviewError(reason instanceof Error ? reason.message : "Could not resume WhatsApp notification.");
      setSaving(false);
      return;
    }
    setJobId(prepared.jobId);
    setNotice(deliveryMode === "test" ? "Deal published. Test notification queued; no real messages will be sent." : "Deal published. WhatsApp notification queued.");
    const id = draft.branchId;
    resetDeal();
    try { await refreshDeals(id); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not refresh deals."); }
    finally { setSaving(false); }
  }

  async function stopDeal(offerId: string) {
    setSaving(true);
    setError("");
    setFieldErrors({});
    setNotice("");
    try {
      const response = await fetch("/api/deals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not stop deal.");
      setNotice("Deal stopped.");
      const refreshed = await loadBranch(branchId);
      setProducts(refreshed.products);
      setDeals(refreshed.deals);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not stop deal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="deal-manager">
      <div><p className="eyebrow">Owner / Admin</p><h2>Manage Hot Deals</h2><p className="muted">Publish a deal for one item at a branch or all branches. End times use your device&apos;s local time.</p></div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {notice ? <p className="notice" role="status">{notice}</p> : null}
      {jobStatus ? <div className="notice" role="status"><p>WhatsApp: {jobStatus.status}. {Object.entries(jobStatus.counts).map(([status, count]) => `${count} ${status}`).join(", ")}. “Accepted” means Meta accepted the request, not that it was delivered.</p>
        {jobStatus.status === "uncertain" ? <p>Some delivery results are unknown. Do not retry until an administrator checks them.</p> : null}
        {jobStatus.errors?.map((item) => <p key={item.message}>{item.count}: {item.message}</p>)}
      </div> : null}
      {loading ? <p className="muted">Loading deals…</p> : null}
      {!loading && branches.length === 0 && !error ? <p className="empty-state">No published branches are available to manage.</p> : null}
      {branches.length > 0 ? (
        <>
          {!draft ? <label className="deal-branch">Branch<select value={branchId} disabled={saving} onChange={(event) => {
            setBranchId(event.target.value);
            setProducts([]);
            setDeals([]);
            setCampaigns([]);
            setVariantId("");
            setSearch("");
            setError("");
            setNotice("");
            setLoading(true);
          }}><option value="all">All branches</option>{branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label> : null}
          {!loading && !draft ? (
            <form className="deal-form" onSubmit={reviewDeal} noValidate>
              {branchId === "all" ? <p className="muted">All-branch deals require business-wide Owner or Admin access. Quantity applies separately to each branch. Eligible new branches receive the deal when they open.</p> : null}
              <label><span id="deal-title-label">Deal title (required)</span>
                <input required maxLength={100} value={title} aria-labelledby="deal-title-label" aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? "deal-title-error" : undefined} onChange={(event) => { setTitle(event.target.value); clearFieldError("title"); }} placeholder="e.g. Afternoon special" />
                {fieldErrors.title ? <span id="deal-title-error" className="form-error" role="alert">{fieldErrors.title}</span> : null}
              </label>
              <label>Find an item (optional)<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setVariantId(""); }} placeholder="Search products or variants" /></label>
              <label><span id="deal-item-label">Item (required)</span>
                <select required value={variantId} aria-labelledby="deal-item-label" aria-invalid={Boolean(fieldErrors.item)} aria-describedby={fieldErrors.item ? "deal-item-error" : undefined} onChange={(event) => { setVariantId(event.target.value); clearFieldError("item"); clearFieldError("discount"); }}><option value="">Select an item</option>{visibleVariants.map((variant) => <option key={variant.id} value={variant.id}>{variant.productName} · {variant.name}{branchId === "all" ? "" : ` · ${rupees(variant.regular_price_paise)}`}</option>)}</select>
                {fieldErrors.item ? <span id="deal-item-error" className="form-error" role="alert">{fieldErrors.item}</span> : null}
              </label>
              <label>Discount type<select value={discountType} onChange={(event) => { setDiscountType(event.target.value === "percent" ? "percent" : "price"); clearFieldError("discount"); }}><option value="price">Set deal price</option><option value="percent">Percentage off</option></select></label>
              <label><span id="deal-discount-label">{discountType === "price" ? "Deal price (₹) (required)" : "Discount (%) (required)"}</span>
                <input required type="number" min="0.01" step="0.01" max={discountType === "percent" ? "99.99" : undefined} value={discount} aria-labelledby="deal-discount-label" aria-invalid={Boolean(fieldErrors.discount)} aria-describedby={fieldErrors.discount ? "deal-discount-error" : undefined} onChange={(event) => { setDiscount(event.target.value); clearFieldError("discount"); }} />
                {fieldErrors.discount ? <span id="deal-discount-error" className="form-error" role="alert">{fieldErrors.discount}</span> : null}
              </label>
              <label><span id="deal-end-label">Ends at (optional)</span>
                <input type="datetime-local" value={endsAt} aria-labelledby="deal-end-label" aria-invalid={Boolean(fieldErrors.endsAt)} aria-describedby={fieldErrors.endsAt ? "deal-end-error deal-end-help" : "deal-end-help"} onChange={(event) => { setEndsAt(event.target.value); clearFieldError("endsAt"); }} />
                <span id="deal-end-help">Leave blank to end today at 11:59 PM, using your device&apos;s local time.</span>
                {fieldErrors.endsAt ? <span id="deal-end-error" className="form-error" role="alert">{fieldErrors.endsAt}</span> : null}
              </label>
              <label>Deal quantity (required)<select required value={quantityType} onChange={(event) => { setQuantityType(event.target.value === "unlimited" ? "unlimited" : "limited"); clearFieldError("quantity"); }}><option value="limited">Limited quantity</option><option value="unlimited">Unlimited while active (subject to stock)</option></select></label>
              {quantityType === "limited" ? <label><span id="deal-quantity-label">Quantity (required)</span>
                <input required type="number" min="1" step="1" max="2000000000" value={quantity} aria-labelledby="deal-quantity-label" aria-invalid={Boolean(fieldErrors.quantity)} aria-describedby={fieldErrors.quantity ? "deal-quantity-error" : undefined} onChange={(event) => { setQuantity(event.target.value); clearFieldError("quantity"); }} />
                {fieldErrors.quantity ? <span id="deal-quantity-error" className="form-error" role="alert">{fieldErrors.quantity}</span> : null}
              </label> : null}
              <button className="primary-button" disabled={saving || products.length === 0}>{saving ? "Saving…" : "Publish deal"}</button>
            </form>
          ) : null}
          {draft ? <section className="whatsapp-review" aria-labelledby="deal-review-heading">
            <p className="eyebrow">Review before publishing</p>
            <h3 id="deal-review-heading">{draft.title}</h3>
            <p className="muted">{draft.branchId === "all" ? "All branches" : branches.find((branch) => branch.id === draft.branchId)?.name} · Ends {new Date(draft.endsAt).toLocaleString()}</p>
            {published ? <p className="notice">The deal is already published. Cancelling now will not remove it.</p> : null}
            {!prepared ? <>
              <label className="whatsapp-check"><input type="checkbox" checked={notify} disabled={saving || Boolean(published)} onChange={(event) => {
                const enabled = event.target.checked;
                setNotify(enabled);
                setPreviewError("");
                if (enabled) void loadWhatsappPreview(draft);
              }} /> Notify customers via WhatsApp</label>
              {notify ? <div className="whatsapp-preview">
                <p className="muted">Only customers who opted in for an eligible branch are included. Duplicate numbers are removed.</p>
                <label>Editable message text
                  <input type="text" maxLength={500} value={whatsappMessage} disabled={saving} onChange={(event) => setWhatsappMessage(event.target.value)} />
                </label>
                {!whatsappMessage.trim() ? <p className="form-error">Enter the message text before sending.</p> : null}
                <p className="muted">Meta template fields must be a single line.</p>
                {preview ? <>
                  <p><strong>{preview.recipientCount}</strong> estimated recipients · Estimated cost <strong>{rupees(preview.estimatedCostPaise)}</strong></p>
                  {preview.recipientCount === 0 ? <p className="muted">No eligible recipients were found. You can still publish without sending.</p> : null}
                  <p className="muted">Estimate uses {rupees(preview.ratePaise)} per message. Actual charges may differ.</p>
                  <div className="whatsapp-message"><strong>Message preview</strong><p>{preview.brandName} has a Hot Deal! {whatsappMessage} Order here: {appUrl ? `${appUrl}/?view=deals` : "[application link]"}</p></div>
                  <p className="muted">Each link opens Hot Deals at the recipient&apos;s eligible branch. The final count is checked after publishing.</p>
                </> : null}
                {deliveryMode === "test" ? <p className="notice">Test mode: no real messages will be sent.</p> : null}
              </div> : null}
            </> : <div className="whatsapp-preview">
              <p><strong>Confirm WhatsApp sending</strong></p>
              <p>{prepared.recipientCount} eligible recipients · Estimated cost {rupees(prepared.estimatedCostPaise)}</p>
              <div className="whatsapp-message"><strong>Message</strong><p>{preview?.brandName} has a Hot Deal! {whatsappMessage} Order here: {appUrl}/?view=deals</p></div>
              <p className="muted">The deal is published. Consent and availability will be checked again before each message. Actual charges may differ.</p>
              {deliveryMode === "test" ? <p className="notice">Test mode: no real messages will be sent.</p> : null}
            </div>}
            {previewError ? <p className="form-error" role="alert">{previewError}</p> : null}
            <div className="whatsapp-actions">
              <button type="button" className="secondary-button" disabled={saving} onClick={() => {
                if (published) { const id = draft.branchId; resetDeal(); void refreshDeals(id).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not refresh deals.")); }
                else { setDraft(null); setPreviewError(""); }
              }}>Cancel</button>
              {!prepared ? <>
                <button type="button" className="secondary-button" disabled={saving} onClick={() => void publishDeal(false)}>{published ? "Done" : "Publish Only"}</button>
                <button type="button" className="primary-button" disabled={saving || !notify || !preview || (!published && Boolean(previewError)) || !preview.recipientCount || !whatsappMessage.trim() || /[\r\n\t]/.test(whatsappMessage)} onClick={() => void publishDeal(true)}>{saving ? "Preparing…" : published ? "Prepare notification" : "Publish & Send"}</button>
              </> : <>
                {!schedulingUnknown && previewError ? <button type="button" className="secondary-button" disabled={saving} onClick={() => {
                  if (published) { setSaving(true); setPreviewError(""); void prepareNotification(published).catch((reason: unknown) => setPreviewError(reason instanceof Error ? reason.message : "Could not prepare notification.")).finally(() => setSaving(false)); }
                }}>Refresh recipients</button> : null}
                {schedulingUnknown ? <button type="button" className="primary-button" disabled={saving || (jobStatus !== null && !["queued", "running"].includes(jobStatus.status))} onClick={() => void resumeNotification()}>{saving ? "Scheduling…" : "Retry scheduling"}</button>
                  : <button type="button" className="primary-button" disabled={saving || prepared.recipientCount === 0} onClick={() => void confirmNotification()}>{saving ? "Scheduling…" : "Confirm and send"}</button>}
              </>}
            </div>
          </section> : null}
          {branchId === "all" ? <div className="managed-deals">
            <h3>All-branch deal results</h3>
            {!loading && campaigns.length === 0 ? <p className="muted">No all-branch deals yet.</p> : null}
            {campaigns.map((campaign) => <article className="managed-deal" key={campaign.id}>
              <div><strong>{campaign.title}</strong><p className="muted">Ends {new Date(campaign.ends_at).toLocaleString()}</p>
                {campaign.branches.map((branch) => <p className="muted" key={branch.id}>{branch.name}: {branch.outcome === "pending" ? (new Date(campaign.ends_at).getTime() <= (now ?? 0) ? "Ended before branch opened" : "Waiting for branch to open") : branch.outcome === "published" ? (branch.offer_status === "paused" ? "Stopped" : new Date(campaign.ends_at).getTime() <= (now ?? 0) ? "Ended" : "Published") : `Skipped — ${branch.reason ?? "Unavailable"}`}</p>)}
              </div>
            </article>)}
            <p className="muted">To stop a deal, select its branch and stop it there. Skipped branches are not retried automatically.</p>
          </div> : <div className="managed-deals">
            <h3>Branch deals</h3>
            {!loading && deals.length === 0 ? <p className="muted">No deals for this branch yet.</p> : null}
            {deals.map((deal) => {
              const active = deal.status === "active" && now !== null && new Date(deal.ends_at).getTime() > now;
              return <article className="managed-deal" key={deal.id}>
                <div><strong>{deal.title}</strong><p className="muted">{active ? "Published" : deal.status === "active" ? "Ended" : deal.status} · Ends {new Date(deal.ends_at).toLocaleString()}</p>
                  {deal.offer_lines.map((line) => <p className="muted" key={line.variant_id}>{variants.find((variant) => variant.id === line.variant_id)?.productName ?? "Item not currently on the menu"} · {rupees(line.offer_price_paise)} · {line.allocation === null ? "Unlimited" : `${Math.max(0, line.allocation - line.reserved - line.sold)} remaining`}</p>)}
                </div>
                {active ? <button type="button" className="secondary-button" disabled={saving} onClick={() => void stopDeal(deal.id)}>Stop deal</button> : null}
              </article>;
            })}
          </div>}
        </>
      ) : null}
    </section>
  );
}
