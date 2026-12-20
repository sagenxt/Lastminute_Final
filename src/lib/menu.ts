export type MenuVariant = {
  id: string;
  name: string;
  price_paise: number;
  regular_price_paise: number;
  available: boolean;
  deal: { id: string; title: string; ends_at: string; remaining: number | null } | null;
};

export type MenuProduct = {
  id: string;
  name: string;
  image_path: string | null;
  dietary_labels: string[];
  categories: { name: string; sort_order: number } | null;
  product_variants: MenuVariant[];
};

export type FoodType = "unknown" | "veg" | "non_veg" | "egg";
export type FoodFilter = "all" | "veg" | "non_veg" | "egg";
export type PriceSort = "default" | "low" | "high";

export function foodType(labels: string[]): FoodType {
  const veg = labels.includes("vegetarian");
  const nonVeg = labels.includes("non_vegetarian");
  const egg = labels.includes("contains_egg");
  if (veg && !nonVeg && !egg) return "veg";
  if (nonVeg && !veg) return egg ? "egg" : "non_veg";
  return "unknown";
}

export function startingPrice(product: MenuProduct): number | null {
  const prices = product.product_variants.filter((variant) => variant.available).map((variant) => variant.price_paise);
  return prices.length ? Math.min(...prices) : null;
}

export function filterAndSortMenu(
  products: MenuProduct[],
  category: string,
  search: string,
  food: FoodFilter,
  sort: PriceSort,
): MenuProduct[] {
  const query = search.trim().toLocaleLowerCase();
  const filtered = products.filter((product) => {
    const type = foodType(product.dietary_labels);
    return (!category || product.categories?.name === category) &&
      (!query || product.name.toLocaleLowerCase().includes(query)) &&
      (food === "all" || type === food || (food === "non_veg" && type === "egg"));
  });
  if (sort === "default") return filtered;
  return filtered.sort((a, b) => {
    const aPrice = startingPrice(a);
    const bPrice = startingPrice(b);
    if (aPrice === null) return bPrice === null ? 0 : 1;
    if (bPrice === null) return -1;
    return sort === "low" ? aPrice - bPrice : bPrice - aPrice;
  });
}

export function rupees(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
