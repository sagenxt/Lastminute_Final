"use client";

import { useState, useEffect, useMemo } from "react";
import { rupees } from "@/lib/menu";

interface CakeDesign {
  id: string;
  name: string;
  category: "birthday" | "anniversary" | "eggless" | "standard";
  basePrice: number;
  imageUrl: string;
  description: string;
}

type CategoryFilter = "all" | "birthday" | "anniversary" | "eggless";

interface CakeGalleryProps {
  onSelectDesign: (design: CakeDesign, customization: CakeCustomization) => void;
  selectedDesignId?: string;
  onChangeDesign?: () => void;
}

interface CakeCustomization {
  flavor: string;
  size: string;
  filling: string;
  topping: string;
  specialRequests: string;
}

const FALLBACK_DESIGNS: CakeDesign[] = [
  {
    id: "1",
    name: "Chocolate Burst",
    category: "birthday",
    basePrice: 50000,
    imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
    description: "Rich dark chocolate cake with chocolate shavings and ganache",
  },
  {
    id: "2",
    name: "Strawberry Delight",
    category: "birthday",
    basePrice: 55000,
    imageUrl: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=400&h=400&fit=crop",
    description: "Fresh strawberry cake with whipped cream and berry toppings",
  },
  {
    id: "3",
    name: "Rainbow Layers",
    category: "birthday",
    basePrice: 60000,
    imageUrl: "https://images.unsplash.com/photo-1614707267537-b85faf00021b?w=400&h=400&fit=crop",
    description: "Colorful multi-layer cake with vanilla cream and rainbow sprinkles",
  },
  {
    id: "4",
    name: "Funfetti Dream",
    category: "birthday",
    basePrice: 55000,
    imageUrl: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=400&h=400&fit=crop",
    description: "Vanilla cake with colorful candy mix and buttercream",
  },
  {
    id: "5",
    name: "Red Velvet Bliss",
    category: "birthday",
    basePrice: 60000,
    imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
    description: "Classic red velvet with cream cheese frosting",
  },
  {
    id: "6",
    name: "Rose Garden",
    category: "anniversary",
    basePrice: 60000,
    imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
    description: "Elegant cake with fresh rose flowers and romantic design",
  },
];

const CUSTOMIZATION_OPTIONS = {
  flavors: [
    { id: "chocolate", name: "Chocolate", price: 0 },
    { id: "vanilla", name: "Vanilla", price: 0 },
    { id: "strawberry", name: "Strawberry", price: 2000 },
    { id: "carrot", name: "Carrot Cake", price: 3000 },
    { id: "cheesecake", name: "Cheesecake", price: 4000 },
  ],
  sizes: [
    { id: "1kg", name: "1 kg", multiplier: 1 },
    { id: "1.5kg", name: "1.5 kg", multiplier: 1.3 },
    { id: "2kg", name: "2 kg", multiplier: 1.6 },
  ],
  fillings: [
    { id: "none", name: "None", price: 0 },
    { id: "chocolate", name: "Chocolate", price: 1500 },
    { id: "vanilla", name: "Vanilla", price: 1500 },
    { id: "strawberry", name: "Strawberry", price: 2000 },
  ],
  toppings: [
    { id: "none", name: "None", price: 0 },
    { id: "sprinkles", name: "Sprinkles", price: 1000 },
    { id: "nuts", name: "Nuts", price: 2000 },
    { id: "fruits", name: "Fresh Fruits", price: 3000 },
    { id: "chocolate", name: "Chocolate Shavings", price: 1500 },
  ],
};

export default function CakeGallery({ onSelectDesign, selectedDesignId, onChangeDesign }: CakeGalleryProps) {
  const [designs, setDesigns] = useState<CakeDesign[]>(FALLBACK_DESIGNS);
  const [filteredDesigns, setFilteredDesigns] = useState<CakeDesign[]>(FALLBACK_DESIGNS);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [customization, setCustomization] = useState<CakeCustomization>({
    flavor: "chocolate",
    size: "0.5kg",
    filling: "none",
    topping: "none",
    specialRequests: "",
  });
  const [selectedDesign, setSelectedDesign] = useState<CakeDesign | null>(null);
  const [step, setStep] = useState<"gallery" | "customize" | "review">("gallery");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(false);
    filterDesigns("all");
  }, []);

  const filterDesigns = (filterCategory: CategoryFilter) => {
    setCategory(filterCategory);
    if (filterCategory === "all") {
      setFilteredDesigns(designs);
    } else {
      setFilteredDesigns(designs.filter((d) => d.category === filterCategory));
    }
  };

  const calculatePrice = useMemo(() => {
    if (!selectedDesign) return 0;
    
    const baseFlavor = CUSTOMIZATION_OPTIONS.flavors.find((f) => f.id === customization.flavor);
    const baseFilling = CUSTOMIZATION_OPTIONS.fillings.find((f) => f.id === customization.filling);
    const baseTopping = CUSTOMIZATION_OPTIONS.toppings.find((t) => t.id === customization.topping);

    const basePrice = selectedDesign.basePrice;
    
    // Calculate size multiplier: 1kg = 1x, so for Nkg price = basePrice * N
    const sizeInKg = parseFloat(customization.size);
    const sizeMultiplier = sizeInKg;
    
    const flavorPrice = baseFlavor?.price || 0;
    const fillingPrice = baseFilling?.price || 0;
    const toppingPrice = baseTopping?.price || 0;

    return Math.round(basePrice * sizeMultiplier + flavorPrice + fillingPrice + toppingPrice);
  }, [selectedDesign, customization]);

  if (step === "gallery") {
    return (
      <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "2.5rem 2rem" }}>
        <div style={{ marginBottom: "2.5rem" }}>
          <h2 style={{ fontSize: "28px", fontWeight: 500, margin: "0 0 12px", fontFamily: "Georgia, serif", color: "var(--ink)" }}>
            Select Cake Design
          </h2>
          <p style={{ fontSize: "14px", color: "var(--muted)", margin: 0 }}>
            Choose your favorite design and customize it
          </p>
        </div>

        {/* Category Filter */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "2rem", flexWrap: "wrap" }}>
          {(["all", "birthday", "anniversary", "eggless"] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => filterDesigns(cat)}
              style={{
                padding: "8px 16px",
                border: "1px solid var(--line)",
                borderRadius: "7px",
                backgroundColor: category === cat ? "var(--green)" : "white",
                color: category === cat ? "white" : "var(--ink)",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: 700,
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                if (category !== cat) {
                  e.currentTarget.style.borderColor = "var(--green)";
                  e.currentTarget.style.backgroundColor = "#f0f8f5";
                }
              }}
              onMouseLeave={(e) => {
                if (category !== cat) {
                  e.currentTarget.style.borderColor = "var(--line)";
                  e.currentTarget.style.backgroundColor = "white";
                }
              }}
            >
              {cat === "all" ? "All Designs" : cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {/* Gallery Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
            gap: "1.5rem",
            marginBottom: "2rem",
          }}
        >
          {filteredDesigns.map((design) => (
            <button
              key={design.id}
              onClick={() => {
                setSelectedDesign(design);
                setStep("customize");
              }}
              style={{
                padding: 0,
                border: "2px solid var(--line)",
                borderRadius: "12px",
                overflow: "hidden",
                cursor: "pointer",
                transition: "all 0.2s ease",
                backgroundColor: "white",
                textAlign: "left",
                display: "flex",
                flexDirection: "column",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "var(--green)";
                e.currentTarget.style.boxShadow = "0 8px 24px rgba(49, 77, 60, 0.12)";
                e.currentTarget.style.transform = "translateY(-2px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "var(--line)";
                e.currentTarget.style.boxShadow = "none";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              <div style={{ width: "100%", height: "180px", overflow: "hidden", backgroundColor: "#f5f5f5" }}>
                <img
                  src={design.imageUrl}
                  alt={design.name}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  onError={(e) => {
                    e.currentTarget.src = "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop";
                  }}
                />
              </div>
              <div style={{ padding: "1rem", flex: 1, display: "flex", flexDirection: "column" }}>
                <h3 style={{ margin: "0 0 6px", fontSize: "14px", fontWeight: 700, color: "var(--ink)" }}>
                  {design.name}
                </h3>
                <p style={{ fontSize: "12px", color: "var(--muted)", margin: "0 0 10px", lineHeight: 1.4, flex: 1 }}>
                  {design.description}
                </p>
                <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--green)", margin: 0 }}>
                  From {rupees(design.basePrice)}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (step === "customize" && selectedDesign) {
    return (
      <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "2.5rem 2rem" }}>
        <div style={{ marginBottom: "2.5rem" }}>
          <button
            onClick={() => setStep("gallery")}
            style={{
              background: "none",
              border: "none",
              color: "var(--muted)",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: 700,
              padding: 0,
              marginBottom: "1rem",
              transition: "color 0.2s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--green)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}
          >
            ← Back to Designs
          </button>
          <h2 style={{ fontSize: "28px", fontWeight: 500, margin: "0 0 12px", fontFamily: "Georgia, serif", color: "var(--ink)" }}>
            Customize Your Cake
          </h2>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "2rem",
            marginBottom: "2rem",
            "@media (max-width: 768px)": { gridTemplateColumns: "1fr" },
          } as any}
        >
          {/* Design Preview */}
          <div>
            <div
              style={{
                backgroundColor: "white",
                border: "1px solid var(--line)",
                borderRadius: "12px",
                overflow: "hidden",
                marginBottom: "1rem",
              }}
            >
              <div style={{ width: "100%", height: "300px", overflow: "hidden", backgroundColor: "#f5f5f5" }}>
                <img
                  src={selectedDesign.imageUrl}
                  alt={selectedDesign.name}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  onError={(e) => {
                    e.currentTarget.src = "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop";
                  }}
                />
              </div>
            </div>
            <div style={{ backgroundColor: "white", border: "1px solid var(--line)", borderRadius: "12px", padding: "1.5rem" }}>
              <h3 style={{ margin: "0 0 10px", fontSize: "14px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Design Summary
              </h3>
              <div style={{ display: "grid", gap: "10px", fontSize: "13px" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--muted)" }}>Name:</span>
                  <span style={{ fontWeight: 700, color: "var(--ink)" }}>{selectedDesign.name}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--muted)" }}>Category:</span>
                  <span style={{ fontWeight: 700, color: "var(--ink)" }}>
                    {selectedDesign.category.charAt(0).toUpperCase() + selectedDesign.category.slice(1)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--muted)" }}>Base Price:</span>
                  <span style={{ fontWeight: 700, color: "var(--green)" }}>{rupees(selectedDesign.basePrice)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Customization Form */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            {/* Flavor */}
            <div style={{ backgroundColor: "white", border: "1px solid var(--line)", borderRadius: "12px", padding: "1.5rem" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "10px" }}>
                🍰 Cake Flavor
              </label>
              <select
                value={customization.flavor}
                onChange={(e) => setCustomization({ ...customization, flavor: e.target.value })}
                style={{
                  width: "100%",
                  height: "44px",
                  padding: "0 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  backgroundColor: "white",
                  fontSize: "13px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                {CUSTOMIZATION_OPTIONS.flavors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} {f.price > 0 ? `(+${rupees(f.price)})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Size */}
            <div style={{ backgroundColor: "white", border: "1px solid var(--line)", borderRadius: "12px", padding: "1.5rem" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "10px" }}>
                📏 Size
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                <button
                  onClick={() => {
                    const currentSize = parseFloat(customization.size);
                    const newSize = Math.max(0.5, currentSize - 0.5);
                    setCustomization({ ...customization, size: newSize.toFixed(1) + "kg" });
                  }}
                  style={{
                    width: "44px",
                    height: "44px",
                    minWidth: "44px",
                    padding: "0",
                    border: "1px solid var(--line)",
                    borderRadius: "6px",
                    backgroundColor: "#fff",
                    cursor: "pointer",
                    fontSize: "18px",
                    fontWeight: 700,
                    color: "var(--green)",
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = "#f0f8f5";
                    e.currentTarget.style.borderColor = "var(--green)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "#fff";
                    e.currentTarget.style.borderColor = "var(--line)";
                  }}
                >
                  −
                </button>
                
                <div style={{ flex: 1, textAlign: "center" }}>
                  <div style={{ fontSize: "28px", fontWeight: 700, color: "var(--ink)" }}>
                    {customization.size}
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--muted)", marginTop: "4px" }}>
                    0.5kg - 10kg increments
                  </div>
                </div>

                <button
                  onClick={() => {
                    const currentSize = parseFloat(customization.size);
                    const newSize = Math.min(10, currentSize + 0.5);
                    setCustomization({ ...customization, size: newSize.toFixed(1) + "kg" });
                  }}
                  style={{
                    width: "44px",
                    height: "44px",
                    minWidth: "44px",
                    padding: "0",
                    border: "1px solid var(--line)",
                    borderRadius: "6px",
                    backgroundColor: "#fff",
                    cursor: "pointer",
                    fontSize: "18px",
                    fontWeight: 700,
                    color: "var(--green)",
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = "#f0f8f5";
                    e.currentTarget.style.borderColor = "var(--green)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "#fff";
                    e.currentTarget.style.borderColor = "var(--line)";
                  }}
                >
                  +
                </button>
              </div>
            </div>

            {/* Filling */}
            <div style={{ backgroundColor: "white", border: "1px solid var(--line)", borderRadius: "12px", padding: "1.5rem" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "10px" }}>
                🍮 Filling
              </label>
              <select
                value={customization.filling}
                onChange={(e) => setCustomization({ ...customization, filling: e.target.value })}
                style={{
                  width: "100%",
                  height: "44px",
                  padding: "0 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  backgroundColor: "white",
                  fontSize: "13px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                {CUSTOMIZATION_OPTIONS.fillings.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} {f.price > 0 ? `(+${rupees(f.price)})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Topping */}
            <div style={{ backgroundColor: "white", border: "1px solid var(--line)", borderRadius: "12px", padding: "1.5rem" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "10px" }}>
                ✨ Topping
              </label>
              <select
                value={customization.topping}
                onChange={(e) => setCustomization({ ...customization, topping: e.target.value })}
                style={{
                  width: "100%",
                  height: "44px",
                  padding: "0 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  backgroundColor: "white",
                  fontSize: "13px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                {CUSTOMIZATION_OPTIONS.toppings.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.price > 0 ? `(+${rupees(t.price)})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Special Requests */}
            <div style={{ backgroundColor: "white", border: "1px solid var(--line)", borderRadius: "12px", padding: "1.5rem" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "10px" }}>
                📝 Special Requests
              </label>
              <textarea
                value={customization.specialRequests}
                onChange={(e) => setCustomization({ ...customization, specialRequests: e.target.value })}
                placeholder="Any special instructions? (optional)"
                style={{
                  width: "100%",
                  minHeight: "80px",
                  padding: "12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  fontSize: "13px",
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
              />
            </div>

            {/* Price Summary */}
            <div style={{ backgroundColor: "#f0f8f5", border: "1px solid var(--green)", borderRadius: "12px", padding: "1.5rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span style={{ fontSize: "14px", color: "var(--muted)", fontWeight: 700 }}>Final Price</span>
                <span style={{ fontSize: "20px", fontWeight: 700, color: "var(--green)" }}>{rupees(calculatePrice)}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <button
                onClick={() => setStep("gallery")}
                style={{
                  padding: "12px 16px",
                  backgroundColor: "white",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  color: "var(--muted)",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#f7f5f1";
                  e.currentTarget.style.borderColor = "var(--muted)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "white";
                  e.currentTarget.style.borderColor = "var(--line)";
                }}
              >
                ← Change Design
              </button>
              <button
                onClick={() => {
                  onSelectDesign(selectedDesign, customization);
                  setStep("gallery");
                }}
                style={{
                  padding: "12px 16px",
                  backgroundColor: "var(--green)",
                  color: "white",
                  border: "none",
                  borderRadius: "7px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#243d2e";
                  e.currentTarget.style.transform = "translateY(-1px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "var(--green)";
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                ✓ Confirm Customization
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
