"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import { useToast } from "@/components/Toast";
import { useResponsive } from "@/hooks/useResponsive";

interface BulkItem {
  name: string;
  pricePerUnit: number;
  quantity: number;
}

interface MenuItem {
  name: string;
  price_paise: number;
  image_path?: string;
  category?: string;
}

interface DiscountTier {
  min: number;
  max: number;
  discount: number;
}

interface BulkOrderFormProps {
  onSubmit: (data: {
    items: BulkItem[];
    subtotal: number;
    tierPercentage: number;
    discountAmount: number;
    finalTotal: number;
  }) => void;
  onBack?: () => void;
}

const TIERS: DiscountTier[] = [
  { min: 25, max: 49, discount: 5 },
  { min: 50, max: 99, discount: 8 },
  { min: 100, max: 999, discount: 10 },
];

const DEFAULT_BRANCH_ID = "33333333-3333-4333-8333-333333333331";

export default function BulkOrderForm({ onSubmit, onBack }: BulkOrderFormProps) {
  const { addToast } = useToast();
  const { isMobile } = useResponsive();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<BulkItem[]>([]);
  const [itemImages, setItemImages] = useState<Map<string, string>>(new Map());
  const [itemCategories, setItemCategories] = useState<Map<string, string>>(new Map());
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Fetch menu items on component mount
  useEffect(() => {
    const fetchMenuItems = async () => {
      try {
        const response = await fetch(`/api/menu?branchId=${DEFAULT_BRANCH_ID}`);
        if (!response.ok) throw new Error('Failed to fetch menu');
        
        const data = await response.json();
        const products = data.products || [];
        
        // Extract items suitable for bulk orders (exclude very expensive items like cakes)
        const bulkMenuItems = products
          .filter((p: any) => {
            const price = p.product_variants[0]?.price_paise || 0;
            // Include items up to ₹200 (20000 paise) for bulk orders
            return price <= 20000;
          })
          .map((p: any): MenuItem => ({
            name: p.name,
            price_paise: p.product_variants[0]?.price_paise || 0,
            image_path: p.image_path || "",
            category: p.category_name || "Other",
          }));

        setMenuItems(bulkMenuItems);
        
        // Store images and categories in maps for quick lookup
        const imageMap = new Map<string, string>();
        const categoryMap = new Map<string, string>();
        bulkMenuItems.forEach(item => {
          if (item.image_path) {
            imageMap.set(item.name, item.image_path);
          }
          if (item.category) {
            categoryMap.set(item.name, item.category);
          }
        });
        setItemImages(imageMap);
        setItemCategories(categoryMap);
        
        // Initialize items with the fetched menu
        const initialItems = bulkMenuItems.map((item) => ({
          name: item.name,
          pricePerUnit: Math.round(item.price_paise / 100), // Convert paise to rupees
          quantity: 0,
        }));
        setItems(initialItems);
        
        // Expand first category by default
        const firstCategory = bulkMenuItems[0]?.category;
        if (firstCategory) {
          setExpandedCategories(new Set([firstCategory]));
        }
      } catch (error) {
        console.error('Error fetching menu:', error);
        addToast('Failed to load menu items', 'warning');
      } finally {
        setLoading(false);
      }
    };

    fetchMenuItems();
  }, [addToast]);

  const totalItems = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.pricePerUnit, 0),
    [items]
  );

  const currentTier = useMemo(() => {
    return TIERS.find((t) => totalItems >= t.min && totalItems <= t.max);
  }, [totalItems]);

  const discountAmount = useMemo(() => {
    if (!currentTier || subtotal === 0) return 0;
    return Math.floor((subtotal * currentTier.discount) / 100);
  }, [currentTier, subtotal]);

  const finalTotal = useMemo(() => subtotal - discountAmount, [subtotal, discountAmount]);

  // Group items by category
  const categorizedItems = useMemo(() => {
    const grouped = new Map<string, BulkItem[]>();
    items.forEach((item) => {
      const category = itemCategories.get(item.name) || "Other";
      if (!grouped.has(category)) {
        grouped.set(category, []);
      }
      grouped.get(category)!.push(item);
    });
    return grouped;
  }, [items, itemCategories]);

  // Filter categories by search
  const filteredCategories = useMemo(() => {
    if (searchQuery.trim() === "") {
      return Array.from(categorizedItems.keys());
    }
    return Array.from(categorizedItems.keys()).filter(category => {
      const categoryItems = categorizedItems.get(category) || [];
      return categoryItems.some(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [categorizedItems, searchQuery]);

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  const handleQuantityChange = (index: number, value: number) => {
    const newItems = [...items];
    newItems[index].quantity = Math.max(0, value);
    setItems(newItems);
  };

  const handleIncrement = (index: number) => {
    handleQuantityChange(index, items[index].quantity + 1);
  };

  const handleDecrement = (index: number) => {
    handleQuantityChange(index, Math.max(0, items[index].quantity - 1));
  };

  const isValid = items.some((item) => item.quantity > 0);

  const handleSubmit = () => {
    if (!isValid) {
      addToast("Please add at least one item to your order", "warning");
      return;
    }
    onSubmit({
      items: items.filter((item) => item.quantity > 0),
      subtotal,
      tierPercentage: currentTier?.discount || 0,
      discountAmount,
      finalTotal,
    });
  };

  if (loading) {
    return (
      <div style={{ width: "100%", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fafafa" }}>
        <p style={{ color: "var(--muted)", fontSize: "14px" }}>Loading menu items...</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div style={{ width: "100%", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fafafa" }}>
        <p style={{ color: "var(--muted)", fontSize: "14px" }}>No items available</p>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", minHeight: "100vh", background: "#fafafa", paddingBottom: isMobile ? "140px" : "80px" }}>
      {/* DESKTOP Header */}
      <div style={{ display: isMobile ? "none" : "flex", maxWidth: "1400px", margin: "0 auto 2.5rem", padding: "2.5rem 2rem 0", justifyContent: "space-between" }}>
        <div style={{ flex: 1 }}>
          <button
            onClick={onBack}
            style={{
              background: "none",
              border: "none",
              color: "var(--muted)",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: 700,
              padding: 0,
              marginBottom: "1rem",
              transition: "color 0.2s"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--green)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}
          >
            ← Back to Types
          </button>
          <h2 style={{ margin: "0 0 0.5rem", fontSize: "32px", fontWeight: 500, fontFamily: "Georgia, serif", color: "var(--ink)" }}>
            Bulk Order - Select Items
          </h2>
          <p style={{ fontSize: "14px", color: "var(--muted)", margin: 0, lineHeight: 1.6 }}>
            {items.length} items available
          </p>
        </div>
      </div>

      {/* MOBILE Header */}
      <div style={{ display: isMobile ? "block" : "none", position: "sticky", top: 0, background: "#fff", zIndex: 100, borderBottom: "1px solid var(--line)", padding: "1rem" }}>
        <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <button
            onClick={onBack}
            style={{
              background: "none",
              border: "none",
              color: "var(--ink)",
              cursor: "pointer",
              fontSize: "16px",
              fontWeight: 600,
              padding: 0,
            }}
          >
            ← Back
          </button>
          <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>
            Bulk Order
          </h2>
          <div style={{ width: "40px" }} />
        </div>

        {/* Search Bar */}
        <div style={{ position: "relative" }}>
          <input
            type="text"
            placeholder="Search items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              padding: "0.75rem 1rem",
              border: "1px solid var(--line)",
              borderRadius: "8px",
              fontSize: "14px",
              fontFamily: "inherit",
              boxSizing: "border-box"
            }}
          />
        </div>
      </div>

      {/* Main Content */}
      <div style={{
        maxWidth: "1400px",
        margin: "0 auto",
        padding: isMobile ? "0" : "0 2rem",
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "1fr 380px",
        gap: isMobile ? "0" : "2rem"
      }}>
        {/* Categories Section */}
        <div style={{ display: isMobile ? "block" : "block" }}>
          {filteredCategories.length === 0 ? (
            <div style={{ padding: "2rem", textAlign: "center", color: "var(--muted)" }}>
              No items match your search
            </div>
          ) : (
            filteredCategories.map((category) => {
              const categoryItems = categorizedItems.get(category) || [];
              const isExpanded = expandedCategories.has(category);

              return (
                <div key={category} style={{ marginBottom: isMobile ? "0.5rem" : "1.5rem", background: isMobile ? "white" : "white", borderRadius: isMobile ? "0" : "8px", border: isMobile ? "none" : "1px solid var(--line)", overflow: "hidden" }}>
                  {/* Category Header */}
                  <button
                    onClick={() => toggleCategory(category)}
                    style={{
                      width: "100%",
                      padding: isMobile ? "1rem" : "1rem",
                      background: "white",
                      border: "none",
                      borderBottom: "1px solid var(--line)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      cursor: "pointer",
                      transition: "background 0.2s"
                    }}
                    onMouseEnter={(e) => { if (!isMobile) e.currentTarget.style.background = "#f9f9f9"; }}
                    onMouseLeave={(e) => { if (!isMobile) e.currentTarget.style.background = "white"; }}
                  >
                    <div style={{ textAlign: "left" }}>
                      <p style={{ margin: 0, fontSize: isMobile ? "14px" : "16px", fontWeight: 700, color: "var(--ink)" }}>
                        {category}
                      </p>
                      <p style={{ margin: "0.25rem 0 0", fontSize: "12px", color: "var(--muted)" }}>
                        {categoryItems.length} items
                      </p>
                    </div>
                    <span style={{ fontSize: "16px", transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.3s", color: "var(--muted)" }}>
                      ▼
                    </span>
                  </button>

                  {/* Category Items */}
                  {isExpanded && (
                    <div style={{ padding: isMobile ? "0" : "1rem", background: "white" }}>
                      {categoryItems.map((item, index) => {
                        const itemIndex = items.findIndex(i => i.name === item.name);
                        return (
                          <div
                            key={index}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              padding: isMobile ? "1rem" : "1rem",
                              borderBottom: index < categoryItems.length - 1 ? "1px solid var(--line)" : "none",
                              gap: "1rem"
                            }}
                          >
                            {/* Product Image */}
                            {itemImages.get(item.name) && (
                              <div style={{ flexShrink: 0 }}>
                                <Image
                                  src={itemImages.get(item.name)!}
                                  alt={item.name}
                                  width={60}
                                  height={60}
                                  style={{ borderRadius: "6px", objectFit: "cover" }}
                                />
                              </div>
                            )}

                            {/* Item Details */}
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ margin: 0, fontSize: isMobile ? "14px" : "15px", fontWeight: 600, color: "var(--ink)" }}>
                                {item.name}
                              </p>
                              <p style={{ margin: "0.25rem 0 0", fontSize: "13px", color: "var(--muted)" }}>
                                ₹{item.pricePerUnit} per unit
                              </p>
                            </div>

                            {/* Quantity Controls */}
                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                              <button
                                onClick={() => handleDecrement(itemIndex)}
                                style={{
                                  width: "32px",
                                  height: "32px",
                                  border: "1px solid var(--line)",
                                  borderRadius: "6px",
                                  background: "white",
                                  cursor: "pointer",
                                  fontSize: "16px",
                                  fontWeight: 700,
                                  color: "var(--ink)",
                                  transition: "all 0.2s"
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--green)"; e.currentTarget.style.color = "white"; e.currentTarget.style.borderColor = "var(--green)"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = "white"; e.currentTarget.style.color = "var(--ink)"; e.currentTarget.style.borderColor = "var(--line)"; }}
                              >
                                −
                              </button>
                              <input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => handleQuantityChange(itemIndex, parseInt(e.target.value) || 0)}
                                style={{
                                  width: "40px",
                                  textAlign: "center",
                                  border: "1px solid var(--line)",
                                  borderRadius: "6px",
                                  padding: "0.5rem",
                                  fontSize: "14px",
                                  fontWeight: 600,
                                  fontFamily: "inherit"
                                }}
                                min="0"
                              />
                              <button
                                onClick={() => handleIncrement(itemIndex)}
                                style={{
                                  width: "32px",
                                  height: "32px",
                                  border: "1px solid var(--line)",
                                  borderRadius: "6px",
                                  background: "white",
                                  cursor: "pointer",
                                  fontSize: "16px",
                                  fontWeight: 700,
                                  color: "var(--ink)",
                                  transition: "all 0.2s"
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--green)"; e.currentTarget.style.color = "white"; e.currentTarget.style.borderColor = "var(--green)"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = "white"; e.currentTarget.style.color = "var(--ink)"; e.currentTarget.style.borderColor = "var(--line)"; }}
                              >
                                +
                              </button>
                            </div>

                            {/* Line Total */}
                            <div style={{ textAlign: "right", minWidth: "60px", flexShrink: 0 }}>
                              <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "var(--green)" }}>
                                ₹{item.quantity * item.pricePerUnit}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Sidebar */}
        <div style={{ display: isMobile ? "none" : "block" }}>
          <div style={{ position: "sticky", top: "2rem", background: "white", border: "1px solid var(--line)", borderRadius: "8px", padding: "1.5rem", spacing: "1rem" }}>
            {/* Tier Indicator */}
            <div style={{ marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
              <p style={{ margin: "0 0 1rem", fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Discount Tiers
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {TIERS.map((tier) => (
                  <div
                    key={`${tier.min}-${tier.max}`}
                    style={{
                      padding: "0.75rem",
                      borderRadius: "6px",
                      textAlign: "center",
                      background: currentTier?.min === tier.min && currentTier?.max === tier.max ? "var(--green)" : "#f5f5f5",
                      color: currentTier?.min === tier.min && currentTier?.max === tier.max ? "white" : "var(--ink)",
                      fontWeight: 700,
                      fontSize: "14px",
                      transition: "all 0.2s"
                    }}
                  >
                    <div>{tier.discount}% off</div>
                    <div style={{ fontSize: "12px", opacity: 0.8 }}>
                      {tier.min}–{tier.max} units
                    </div>
                  </div>
                ))}
              </div>
              {totalItems === 0 && (
                <p style={{ margin: "1rem 0 0", fontSize: "12px", color: "var(--muted)" }}>📦 Add items to unlock discounts</p>
              )}
            </div>

            {/* Price Section */}
            <div style={{ marginBottom: "1.5rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.75rem", fontSize: "14px" }}>
                <span style={{ color: "var(--muted)" }}>Subtotal</span>
                <span style={{ fontWeight: 600, color: "var(--ink)" }}>₹{subtotal}</span>
              </div>
              {currentTier && discountAmount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.75rem", fontSize: "14px", color: "var(--green)", fontWeight: 600 }}>
                  <span>Discount ({currentTier.discount}%)</span>
                  <span>−₹{discountAmount}</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "0.75rem", borderTop: "1px solid var(--line)", fontSize: "18px", fontWeight: 700 }}>
                <span style={{ color: "var(--ink)" }}>Total</span>
                <span style={{ color: "var(--green)" }}>₹{finalTotal}</span>
              </div>
            </div>

            {/* Quote Pending Badge */}
            <div style={{ padding: "1rem", background: "#fff3cd", borderRadius: "6px", marginBottom: "1.5rem", borderLeft: "4px solid #ffc107" }}>
              <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "#856404" }}>📝 Quote Pending</p>
              <p style={{ margin: "0.5rem 0 0", fontSize: "12px", color: "#856404", lineHeight: 1.4 }}>
                Manager will approve or adjust discount after submission. Final price via WhatsApp.
              </p>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <button
                onClick={handleSubmit}
                disabled={!isValid}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  background: isValid ? "var(--green)" : "var(--line)",
                  color: isValid ? "white" : "var(--muted)",
                  border: "none",
                  borderRadius: "6px",
                  fontWeight: 700,
                  fontSize: "14px",
                  cursor: isValid ? "pointer" : "not-allowed",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => { if (isValid) e.currentTarget.style.opacity = "0.9"; }}
                onMouseLeave={(e) => { if (isValid) e.currentTarget.style.opacity = "1"; }}
              >
                Continue to Review
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Basket */}
      {isMobile && (
        <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "white", borderTop: "1px solid var(--line)", padding: "1rem", zIndex: 90 }}>
          <div style={{ display: "flex", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: "12px", color: "var(--muted)" }}>Total</p>
              <p style={{ margin: "0.25rem 0 0", fontSize: "18px", fontWeight: 700, color: "var(--green)" }}>₹{finalTotal}</p>
            </div>
            {currentTier && (
              <div style={{ textAlign: "right" }}>
                <p style={{ margin: 0, fontSize: "12px", color: "var(--muted)" }}>Discount</p>
                <p style={{ margin: "0.25rem 0 0", fontSize: "16px", fontWeight: 700, color: "var(--green)" }}>−₹{discountAmount}</p>
              </div>
            )}
          </div>
          <button
            onClick={handleSubmit}
            disabled={!isValid}
            style={{
              width: "100%",
              padding: "0.75rem",
              background: isValid ? "var(--green)" : "var(--line)",
              color: isValid ? "white" : "var(--muted)",
              border: "none",
              borderRadius: "6px",
              fontWeight: 700,
              fontSize: "14px",
              cursor: isValid ? "pointer" : "not-allowed"
            }}
          >
            Continue to Review
          </button>
        </div>
      )}
    </div>
  );
}
