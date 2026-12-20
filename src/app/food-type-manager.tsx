"use client";

import { useEffect, useState } from "react";
import { foodType, type FoodType } from "@/lib/menu";

type FoodProduct = { id: string; name: string; brand_name: string; dietary_labels: string[]; confirmedType?: FoodType };

function FoodTypeRow({ product, onSaved }: { product: FoodProduct; onSaved: (type: FoodType) => void }) {
  const [saved, setSaved] = useState<FoodType>(() => product.confirmedType ?? foodType(product.dietary_labels));
  const [selection, setSelection] = useState<FoodType>(saved);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/food-types", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, foodType: selection }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save food type.");
      setSaved(selection);
      onSaved(selection);
      setMessage("Saved.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save food type.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="food-type-row">
      <div><strong>{product.name}</strong><p className="muted">{product.brand_name}</p></div>
      <label>Food type for {product.name}
        <select value={selection} disabled={saving} onChange={(event) => {
          const value = event.target.value;
          if (value === "unknown" || value === "veg" || value === "non_veg" || value === "egg") {
            setSelection(value);
            setMessage("");
            setError("");
          }
        }}>
          <option value="unknown">Not verified</option>
          <option value="veg">Vegetarian</option>
          <option value="non_veg">Non-vegetarian</option>
          <option value="egg">Non-vegetarian, contains egg</option>
        </select>
      </label>
      <button type="button" className="secondary-button" disabled={saving || selection === saved} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
      {error ? <p className="form-error food-type-error" role="alert">{error}</p> : null}
      {message ? <p className="food-type-message" role="status">{message}</p> : null}
    </article>
  );
}

export default function FoodTypeManager() {
  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/food-types", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { products?: FoodProduct[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load products.");
        if (!controller.signal.aborted) setProducts(payload.products ?? []);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load products.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const visible = products.filter((product) =>
    `${product.name} ${product.brand_name}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  return (
    <section className="food-type-manager">
      <div><p className="eyebrow">Owner / Admin</p><h2>Food types</h2>
        <p className="muted">Confirm ingredients before labelling. Each selection applies to every size and branch for that product. Leave it unverified if ingredients differ or are uncertain.</p>
        <p className="muted">Only business-wide owners and Admins can update shared products.</p>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {loading ? <p className="muted">Loading products…</p> : null}
      {!loading && !error && products.length === 0 ? <p className="empty-state">No products available to manage.</p> : null}
      {products.length ? <label className="food-type-search">Find a product<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label> : null}
      {!loading && products.length > 0 && visible.length === 0 ? <p className="muted">No products match your search.</p> : null}
      {visible.map((product) => <FoodTypeRow key={product.id} product={product} onSaved={(type) => {
        setProducts((current) => current.map((item) => item.id === product.id ? { ...item, confirmedType: type } : item));
      }} />)}
    </section>
  );
}
