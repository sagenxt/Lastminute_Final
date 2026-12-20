"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type Branch = { id: string; brand_id: string; name: string; status: string };
type Stock = { branch_id: string; on_hand: number; reserved: number; version: number; is_enabled: boolean };
type ManagedProduct = { id: string; name: string; brand_id: string; all_branches: boolean; version: number; variants: { id: string; name: string; stock: Stock[] }[] };
type Catalogue = {
  brands: { id: string; name: string }[];
  categories: { id: string; brand_id: string; name: string }[];
  branches: Branch[];
  products: ManagedProduct[];
};
type DraftVariant = { key: string; name: string; price: string; stock: Record<string, string> };
type ImageProduct = { id: string; brand_id: string; name: string; image_path: string | null };

async function uploadImage(productId: string, file: File) {
  const form = new FormData();
  form.set("productId", productId);
  form.set("image", file);
  const response = await fetch("/api/catalogue/images", { method: "POST", body: form });
  const payload = (await response.json()) as { error?: string; warning?: string };
  if (!response.ok) throw new Error(payload.error ?? "Could not upload the image.");
  return payload.warning ?? "";
}

function ItemImages({ brands, revision }: { brands: Catalogue["brands"]; revision: number }) {
  const [products, setProducts] = useState<ImageProduct[] | null>(null);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch("/api/catalogue/images", { cache: "no-store", signal });
    const payload = (await response.json()) as { products: ImageProduct[]; error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Could not load item images.");
    if (!signal?.aborted) setProducts(payload.products);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/catalogue/images", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { products: ImageProduct[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load item images.");
        if (!controller.signal.aborted) { setProducts(payload.products); setError(""); }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load item images.");
      });
    return () => controller.abort();
  }, [revision]);

  const filtered = (products ?? []).filter((product) => product.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const selected = filtered.find((product) => product.id === selectedId);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !file) return;
    if (file.size > 4 * 1024 * 1024) { setError("Choose an image no larger than 4 MB."); return; }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const warning = await uploadImage(selected.id, file);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setMessage(warning || "Item image saved.");
      try { await load(); } catch { setError("Image saved, but the item list could not be refreshed. Reopen Items to see it."); }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not upload the image.");
    } finally {
      setSaving(false);
    }
  }

  return <form className="item-image-editor" onSubmit={(event) => void save(event)}>
    <h3>Manage item images</h3>
    <p className="muted">Add or replace an image for any existing item, including imported items. JPEG, PNG or WebP, up to 4 MB.</p>
    <label>Find an item<input type="search" value={search} disabled={saving} onChange={(event) => { setSearch(event.target.value); setSelectedId(""); }} /></label>
    <label>Item<select value={selected?.id ?? ""} disabled={saving || !products} onChange={(event) => setSelectedId(event.target.value)}>
      <option value="">Select an item</option>
      {filtered.map((product) => <option key={product.id} value={product.id}>{product.name} ({brands.find((brand) => brand.id === product.brand_id)?.name ?? "Brand"})</option>)}
    </select></label>
    {products && !filtered.length ? <p className="muted">No matching items.</p> : null}
    {selected?.image_path ? <Image src={selected.image_path} alt={`Current image for ${selected.name}`} width={100} height={100} /> : null}
    <label>New image<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
    <button className="secondary-button" disabled={saving || !selected || !file}>{saving ? "Uploading…" : "Save image"}</button>
    {message ? <p className="catalogue-message" role="status">{message}</p> : null}
    {error ? <p className="form-error" role="alert">{error}</p> : null}
  </form>;
}

function BranchEditor({ product, branches, onSaved }: { product: ManagedProduct; branches: Branch[]; onSaved: () => Promise<void> }) {
  const [all, setAll] = useState(product.all_branches);
  const [selected, setSelected] = useState(() => product.variants[0]?.stock.filter((entry) => entry.is_enabled).map((entry) => entry.branch_id) ?? []);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    const branchIds = all ? branches.map((branch) => branch.id) : selected;
    if (!branchIds.length) {
      setMessage("Select at least one branch.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/catalogue", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, allBranches: all, branchIds, version: product.version }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not update branches.");
      try {
        await onSaved();
      } catch {
        setMessage("Branches were updated, but the list could not be refreshed. Reopen Items before making another change.");
      }
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not update branches.");
    } finally {
      setSaving(false);
    }
  }

  return <fieldset className="catalogue-branch-editor"><legend>Listed branches</legend>
    <label className="catalogue-choice"><input type="radio" name={`scope-${product.id}`} checked={all} disabled={saving} onChange={() => setAll(true)} /> All branches, including future branches</label>
    <label className="catalogue-choice"><input type="radio" name={`scope-${product.id}`} checked={!all} disabled={saving} onChange={() => { if (all) setSelected(branches.map((branch) => branch.id)); setAll(false); }} /> Selected branches only</label>
    {!all ? branches.map((branch) => <label className="catalogue-choice" key={branch.id}><input type="checkbox" checked={selected.includes(branch.id)} disabled={saving} onChange={(event) => setSelected((current) => event.target.checked ? [...current, branch.id] : current.filter((id) => id !== branch.id))} /> {branch.name} ({branch.status})</label>) : null}
    <button type="button" className="secondary-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save branches"}</button>
    {message ? <p className="form-error" role="alert">{message}</p> : null}
  </fieldset>;
}

function StockEditor({ stock, branch, variantId, onSaved }: { stock: Stock; branch: Branch; variantId: string; onSaved: () => Promise<void> }) {
  const [quantity, setQuantity] = useState(String(stock.on_hand));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    if (!/^\d+$/.test(quantity) || Number(quantity) > 100000) {
      setMessage("Enter a whole number between 0 and 100000.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/catalogue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, branchId: branch.id, onHand: Number(quantity), version: stock.version }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not update stock.");
      try {
        await onSaved();
      } catch {
        setMessage("Stock was updated, but the list could not be refreshed. Reopen Items before making another change.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update stock.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="catalogue-stock-row">
    <label>{branch.name} ({stock.reserved} reserved)
      <input type="number" min="0" max="100000" step="1" value={quantity} disabled={saving} onChange={(event) => setQuantity(event.target.value)} />
    </label>
    <button type="button" className="secondary-button" disabled={saving || quantity === String(stock.on_hand)} onClick={() => void save()}>{saving ? "Saving…" : "Update stock"}</button>
    {message ? <p className="form-error" role="alert">{message}</p> : null}
  </div>;
}

export default function CatalogueManager() {
  const [data, setData] = useState<Catalogue | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [brandId, setBrandId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [foodType, setFoodType] = useState("unknown");
  const [allBranches, setAllBranches] = useState(true);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [variants, setVariants] = useState<DraftVariant[]>([{ key: "first", name: "Regular", price: "", stock: {} }]);
  const [image, setImage] = useState<File | null>(null);
  const [imageRevision, setImageRevision] = useState(0);
  const imageInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/catalogue", { cache: "no-store" });
    const payload = (await response.json()) as Catalogue & { error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Could not load item management.");
    setData(payload);
    setBrandId((current) => current || payload.brands[0]?.id || "");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/catalogue", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as Catalogue & { error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load item management.");
        if (!controller.signal.aborted) {
          setData(payload);
          setBrandId(payload.brands[0]?.id ?? "");
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load item management.");
      });
    return () => controller.abort();
  }, []);

  const branches = data?.branches.filter((branch) => branch.brand_id === brandId) ?? [];
  const categories = data?.categories.filter((category) => category.brand_id === brandId) ?? [];
  const branchIds = allBranches ? branches.map((branch) => branch.id) : selectedBranches;

  function updateVariant(key: string, patch: Partial<DraftVariant>) {
    setVariants((current) => current.map((variant) => variant.key === key ? { ...variant, ...patch } : variant));
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!branchIds.length) {
      setError("Select at least one branch.");
      return;
    }
    const sizes = variants.map((variant) => {
      const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(variant.price);
      const pricePaise = match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : 0;
      const quantities = Object.fromEntries(branchIds.map((id) => [id, variant.stock[id] ?? ""]));
      const validStock = Object.values(quantities).every((value) => /^\d+$/.test(value) && Number(value) <= 100000);
      return { name: variant.name.trim(), pricePaise, validStock, stock: Object.fromEntries(Object.entries(quantities).map(([id, value]) => [id, Number(value)])) };
    });
    if (sizes.some((size) => !size.name || size.pricePaise < 1 || size.pricePaise > 999999999 || !size.validStock)) {
      setError("Enter a size, a valid price and a stock quantity for every selected branch.");
      return;
    }
    if (new Set(sizes.map((size) => size.name.toLocaleLowerCase())).size !== sizes.length) {
      setError("Each size must have a different name.");
      return;
    }
    if (image && image.size > 4 * 1024 * 1024) {
      setError("Choose an image no larger than 4 MB.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/catalogue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandId, categoryId, name, description, foodType, allBranches, branchIds, variants: sizes.map(({ name, pricePaise, stock }) => ({ name, pricePaise, stock })) }),
      });
      const payload = (await response.json()) as { id?: string; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not add item.");
      setName("");
      setDescription("");
      setFoodType("unknown");
      setVariants([{ key: "first", name: "Regular", price: "", stock: {} }]);
      setImage(null);
      if (imageInput.current) imageInput.current.value = "";
      setMessage("Item added. Zero-stock sizes are shown as sold out until stock is updated.");
      if (image && payload.id) {
        try {
          const warning = await uploadImage(payload.id, image);
          if (warning) setMessage(`Item added. ${warning}`);
        } catch (reason) {
          setError(`Item added, but the image was not confirmed: ${reason instanceof Error ? reason.message : "Upload failed."} Use Manage item images to check or retry.`);
        }
      } else if (image) {
        setError("Item added, but the image could not be uploaded because the item ID was missing. Use Manage item images to add it.");
      }
      setImageRevision((current) => current + 1);
      try {
        await load();
      } catch {
        setError((current) => `${current} The item was added, but the list could not be refreshed. Reopen Items to see it.`.trim());
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add item.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="catalogue-manager">
    <div><p className="eyebrow">Owner / Admin</p><h2>Items</h2>
      <p className="muted">Add items with one or more sizes and choose where they are listed. Confirm ingredients before choosing a food type.</p>
      <p className="muted">All branches includes future branches; their stock starts at zero. Stock can be updated below.</p>
    </div>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {message ? <p className="catalogue-message" role="status">{message}</p> : null}
    {!data && !error ? <p className="muted">Loading items…</p> : null}
    {data && !data.brands.length ? <p className="empty-state">No brands are available to manage.</p> : null}
    {data && data.brands.length > 0 ? <form className="catalogue-form" onSubmit={(event) => void create(event)}>
      <label>Brand<select required value={brandId} disabled={saving} onChange={(event) => { setBrandId(event.target.value); setCategoryId(""); setSelectedBranches([]); setAllBranches(true); }}>
        {data.brands.map((brand) => <option value={brand.id} key={brand.id}>{brand.name}</option>)}
      </select></label>
      <label>Category<select required value={categoryId} disabled={saving} onChange={(event) => setCategoryId(event.target.value)}>
        <option value="">Select a category</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
      </select></label>
      <label>Item name<input required maxLength={100} value={name} disabled={saving} onChange={(event) => setName(event.target.value)} /></label>
      <label>Description (optional)<input maxLength={500} value={description} disabled={saving} onChange={(event) => setDescription(event.target.value)} /></label>
      <label>Image (optional, up to 4 MB)<input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => setImage(event.target.files?.[0] ?? null)} /></label>
      <label>Food type<select value={foodType} disabled={saving} onChange={(event) => setFoodType(event.target.value)}>
        <option value="unknown">Not verified</option><option value="veg">Vegetarian</option><option value="non_veg">Non-vegetarian</option><option value="egg">Non-vegetarian, contains egg</option>
      </select></label>
      <fieldset className="catalogue-wide"><legend>List at branches</legend>
        <label className="catalogue-choice"><input type="radio" name="branchScope" checked={allBranches} disabled={saving} onChange={() => setAllBranches(true)} /> All branches, including future branches</label>
        <label className="catalogue-choice"><input type="radio" name="branchScope" checked={!allBranches} disabled={saving} onChange={() => { setSelectedBranches(branches.map((branch) => branch.id)); setAllBranches(false); }} /> Selected branches only</label>
        {!allBranches ? branches.map((branch) => <label className="catalogue-choice" key={branch.id}><input type="checkbox" checked={selectedBranches.includes(branch.id)} disabled={saving} onChange={(event) => setSelectedBranches((current) => event.target.checked ? [...current, branch.id] : current.filter((id) => id !== branch.id))} /> {branch.name} ({branch.status})</label>) : null}
        {!branches.length ? <p className="form-error">No branches are available for this brand.</p> : null}
      </fieldset>
      {variants.map((variant, index) => <fieldset className="catalogue-wide catalogue-size" key={variant.key}><legend>Size {index + 1}</legend>
        <label>Size name<input required maxLength={100} value={variant.name} disabled={saving} onChange={(event) => updateVariant(variant.key, { name: event.target.value })} /></label>
        <label>Price (₹)<input required type="number" min="0.01" step="0.01" value={variant.price} disabled={saving} onChange={(event) => updateVariant(variant.key, { price: event.target.value })} /></label>
        {branches.filter((branch) => branchIds.includes(branch.id)).map((branch) => <label key={branch.id}>Opening stock: {branch.name}
          <input required type="number" min="0" max="100000" step="1" value={variant.stock[branch.id] ?? ""} disabled={saving} onChange={(event) => updateVariant(variant.key, { stock: { ...variant.stock, [branch.id]: event.target.value } })} />
        </label>)}
        {variants.length > 1 ? <button type="button" className="secondary-button" disabled={saving} onClick={() => setVariants((current) => current.filter((item) => item.key !== variant.key))}>Remove size</button> : null}
      </fieldset>)}
      <div className="catalogue-actions catalogue-wide">
        <button type="button" className="secondary-button" disabled={saving || variants.length >= 20} onClick={() => setVariants((current) => [...current, { key: crypto.randomUUID(), name: "", price: "", stock: {} }])}>Add another size</button>
        <button className="primary-button" disabled={saving || !branches.length}>{saving ? "Adding…" : "Add item"}</button>
      </div>
    </form> : null}
    {data?.brands.length ? <ItemImages brands={data.brands} revision={imageRevision} /> : null}
    {data?.products.length ? <div className="catalogue-items"><h3>Manage added items</h3>
      {data.products.map((product) => <article className="catalogue-item" key={product.id}><h4>{product.name}</h4>
        <BranchEditor key={product.version} product={product} branches={data.branches.filter((branch) => branch.brand_id === product.brand_id)} onSaved={load} />
        {product.variants.map((variant) => <div key={variant.id}><strong>{variant.name}</strong>
          {variant.stock.filter((entry) => entry.is_enabled).map((entry) => {
            const branch = data.branches.find((item) => item.id === entry.branch_id);
            return branch ? <StockEditor key={`${entry.branch_id}-${entry.version}`} stock={entry} branch={branch} variantId={variant.id} onSaved={load} /> : null;
          })}
        </div>)}
      </article>)}
    </div> : null}
  </section>;
}
