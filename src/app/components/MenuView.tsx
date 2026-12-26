import React from "react";
import Link from "next/link";
import { MenuProduct, PriceSort, FoodFilter, rupees, startingPrice } from "@/lib/menu";
import Image from "next/image";
import FoodTypeLabel from "@/app/food-type-label";
import { MenuSkeleton } from "@/components/Skeleton";

interface MenuViewProps {
  products: MenuProduct[];
  visibleProducts: MenuProduct[];
  menuLoading: boolean;
  menuCategory: string;
  menuFood: FoodFilter;
  menuSort: PriceSort;
  menuSearch: string;
  cakeWeights: Record<string, number>;
  onCategoryChange: (category: string) => void;
  onFoodChange: (food: FoodFilter) => void;
  onSortChange: (sort: PriceSort) => void;
  onSearchChange: (search: string) => void;
  onCakeWeightChange: (productId: string, weight: number) => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
}

export function MenuView({
  products,
  visibleProducts,
  menuLoading,
  menuCategory,
  menuFood,
  menuSort,
  menuSearch,
  cakeWeights,
  onCategoryChange,
  onFoodChange,
  onSortChange,
  onSearchChange,
  onCakeWeightChange,
  onAddToCart,
}: MenuViewProps) {
  const categories = [...new Set(products.map((p) => p.categories?.name))].filter(Boolean);

  return (
    <section>
      <div className="menu-filters">
        <div className="filter-group">
          <input
            placeholder="Search menu…"
            value={menuSearch}
            onChange={(e) => onSearchChange(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <select value={menuFood} onChange={(e) => onFoodChange(e.target.value as FoodFilter)}>
            <option value="all">All Diets</option>
            <option value="vegetarian">Vegetarian</option>
            <option value="eggless">Eggless</option>
          </select>
          <select value={menuSort} onChange={(e) => onSortChange(e.target.value as PriceSort)}>
            <option value="default">Sort</option>
            <option value="price-low-to-high">Price: Low to High</option>
            <option value="price-high-to-low">Price: High to Low</option>
          </select>
        </div>
      </div>

      <section className="product-grid">
        {menuLoading && products.length === 0 ? <MenuSkeleton count={6} /> : null}
        {!menuLoading && products.length === 0 ? <p className="muted">No products available for this branch yet.</p> : null}
        {!menuLoading && products.length > 0 && visibleProducts.length === 0 ? <p className="muted">No products match your filters.</p> : null}
        {visibleProducts.map((product) => (
          <MenuCard
            key={product.id}
            product={product}
            cakeWeight={cakeWeights[product.id] ?? 0}
            onCakeWeightChange={(weight) => onCakeWeightChange(product.id, weight)}
            onAddToCart={(variantId, quantity) => onAddToCart(product.id, variantId, quantity)}
          />
        ))}
      </section>
    </section>
  );
}

function MenuCard({
  product,
  cakeWeight,
  onCakeWeightChange,
  onAddToCart,
}: {
  product: MenuProduct;
  cakeWeight: number;
  onCakeWeightChange: (weight: number) => void;
  onAddToCart: (variantId: string, quantity: number) => void;
}) {
  const isCake = product.categories?.name === "Cakes";
  const selectedIndex = Math.min(cakeWeight, product.product_variants.length - 1);
  const selectedVariant = product.product_variants[selectedIndex];
  const fromPrice = startingPrice(product);

  return (
    <article className="product-card">
      <div className="product-image-wrapper">
        {product.image_path ? (
          <Image src={product.image_path} alt={product.name} width={600} height={400} loading="lazy" />
        ) : (
          <div className="image-placeholder">Maama Bakers</div>
        )}
      </div>
      <div className="product-info">
        <span className="category">{product.categories?.name}</span>
        <h3>{product.name}</h3>
        <FoodTypeLabel labels={product.dietary_labels} />
        {product.product_variants.length > 1 && fromPrice !== null ? (
          <p className="starting-price">From {rupees(fromPrice)}</p>
        ) : null}
        {isCake && selectedVariant ? (
          <>
            <div className="weight-picker">
              {product.product_variants.map((variant, idx) => (
                <button
                  key={variant.id}
                  type="button"
                  className={selectedIndex === idx ? "active" : ""}
                  onClick={() => onCakeWeightChange(idx)}
                >
                  {variant.name}
                </button>
              ))}
            </div>
            <div className="price-qty">
              <b>{rupees(selectedVariant.price_paise)}</b>
              <button className="primary-button" onClick={() => onAddToCart(selectedVariant.id, 1)}>
                Add to basket
              </button>
            </div>
          </>
        ) : selectedVariant ? (
          <div className="price-qty">
            <b>{rupees(selectedVariant.price_paise)}</b>
            <button className="primary-button" onClick={() => onAddToCart(selectedVariant.id, 1)}>
              Add to basket
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
