"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import FoodTypeLabel from "@/app/food-type-label";
import { filterAndSortMenu, rupees, type MenuProduct } from "@/lib/menu";

type Branch = { id: string; name: string; status: string; is_ordering_open: boolean };
type TeamMenuData = { branch: Branch; products: MenuProduct[] };

export default function TeamMenu() {
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [branchId, setBranchId] = useState("");
  const [data, setData] = useState<TeamMenuData | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/team-menu", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { branches: Branch[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load branches.");
        if (!controller.signal.aborted) {
          setBranches(payload.branches);
          setBranchId(payload.branches[0]?.id ?? "");
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load branches.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!branchId) return;
    const controller = new AbortController();
    let running = false;
    const load = () => {
      if (running) return;
      running = true;
      void fetch(`/api/team-menu?branchId=${encodeURIComponent(branchId)}`, { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          const payload = (await response.json()) as TeamMenuData & { error?: string };
          if (!response.ok) throw new Error(payload.error ?? "Could not load the menu.");
          if (!controller.signal.aborted) { setData(payload); setError(""); }
        })
        .catch((reason: unknown) => {
          if (!controller.signal.aborted) { setData(null); setError(reason instanceof Error ? reason.message : "Could not load the menu."); }
        })
        .finally(() => { running = false; });
    };
    load();
    const timer = window.setInterval(load, 30000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [branchId]);

  const current = data?.branch.id === branchId ? data : null;
  const products = filterAndSortMenu(current?.products ?? [], "", search, "all", "default");
  return <section className="team-menu">
    <div><p className="eyebrow">Team view</p><h2>Menu &amp; prices</h2><p className="muted">Read-only prices for your branches, including current deals and sold-out items.</p></div>
    {branches?.length ? <div className="team-menu-filters">
      <label>Branch<select value={branchId} onChange={(event) => setBranchId(event.target.value)}>
        {branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}{branch.status !== "published" ? ` (${branch.status})` : ""}</option>)}
      </select></label>
      <label>Search items<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the menu" /></label>
    </div> : null}
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {!branches && !error ? <p className="muted">Loading branches…</p> : null}
    {branches && !branches.length ? <p className="empty-state">No branches are assigned to your account.</p> : null}
    {branches?.length && !current && !error ? <p className="muted">Loading menu…</p> : null}
    {current && (current.branch.status !== "published" || !current.branch.is_ordering_open) ? <p className="muted">This branch is not currently accepting orders. Prices and stock are shown for reference.</p> : null}
    {current && !products.length ? <p className="empty-state">No items found for this branch.</p> : null}
    <div className="team-menu-grid">
      {products.map((product) => <article className="team-menu-card" key={product.id}>
        {product.image_path ? <Image src={product.image_path} alt="" width={100} height={100} /> : null}
        <div><h3>{product.name}</h3>{product.categories?.name ? <p className="muted">{product.categories.name}</p> : null}
          <FoodTypeLabel labels={product.dietary_labels} />
          <ul>{product.product_variants.map((variant) => <li key={variant.id}>
            <span>{variant.name} · <strong>{rupees(variant.price_paise)}</strong>
              {variant.deal ? <> <s>{rupees(variant.regular_price_paise)}</s> <span className="deal-label">{variant.deal.title}</span></> : null}
            </span>
            {!variant.available ? <span className="team-sold-out">Sold out</span> : null}
          </li>)}</ul>
        </div>
      </article>)}
    </div>
  </section>;
}
