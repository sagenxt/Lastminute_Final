import { foodType } from "@/lib/menu";

export default function FoodTypeLabel({ labels }: { labels: string[] }) {
  const type = foodType(labels);
  if (type === "unknown") return <span className="food-type-unverified">Food type not verified</span>;
  return <span className="food-type-label">
    <span className={`food-symbol ${type === "veg" ? "food-symbol-veg" : "food-symbol-non-veg"}`} aria-hidden="true"><span /></span>
    {type === "veg" ? "Veg" : type === "egg" ? "Non-veg · Contains egg" : "Non-veg"}
  </span>;
}
