"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { rupees } from "@/lib/menu";
import { useResponsive } from "@/hooks/useResponsive";
import { responsiveGridStyles } from "./preorder-flow-styles";
import BulkOrderForm from "./BulkOrderForm";
import SnackBoxBuilder from "@/components/SnackBoxBuilder";
import CakeGallery from "./components/CakeGallery";
import OrderTracker from "./components/OrderTracker";
import type { MenuProduct, MenuVariant } from "@/lib/menu";

type PreOrderType = "scheduled-order" | "custom-cake" | "bulk-order" | "snack-box" | null;

interface CakeDesign {
  id: string;
  name: string;
  category: "birthday" | "anniversary" | "eggless" | "standard";
  basePrice: number;
  imageUrl: string;
  description: string;
}

interface CakeCustomization {
  flavor: string;
  size: string;
  filling: string;
  topping: string;
  specialRequests: string;
}

interface PreOrderFormData {
  type: PreOrderType;
  branchId: string;
  pickupDate: string;
  pickupTime: string;
  customerName: string;
  phoneNumber: string;
  email?: string;
  items: Array<{ name: string; quantity: number; pricePerUnit: number }>;
  customizationNotes?: string;
  imageUrl?: string;
  budget?: number;
  occasion?: string;
  quantity?: number;
  guestCount?: number;
  dietaryPreferences?: string[];
  totalPrice: number;
  advancePayment: number;
  paymentMethod: "cash" | "upi" | "online";
  selectedDesign?: CakeDesign;
  cakeCustomization?: CakeCustomization;
  tierPercentage?: number;
  discountAmount?: number;
}

const stepTitles: Record<string, Record<PreOrderType, string>> = {
  "type-selection": { "scheduled-order": "", "custom-cake": "", "bulk-order": "", "snack-box": "", null: "" },
  gallery: { "scheduled-order": "", "custom-cake": "Select Design", "bulk-order": "", "snack-box": "", null: "" },
  menu: { "scheduled-order": "Select Items", "custom-cake": "", "bulk-order": "", "snack-box": "", null: "" },
  form: {
    "scheduled-order": "Order Details",
    "custom-cake": "Cake Customization",
    "bulk-order": "Order Details",
    "snack-box": "Snack Box Details",
    null: ""
  },
  review: { "scheduled-order": "Review", "custom-cake": "Review", "bulk-order": "Review", "snack-box": "Review", null: "" },
};

function ProgressBar({ step, totalSteps }: { step: number; totalSteps: number }) {
  return (
    <div style={{ display: "flex", gap: "8px", marginBottom: "2rem", alignItems: "center" }}>
      {Array.from({ length: totalSteps }).map((_, i) => (
        <div
          key={i}
          style={{
            height: "4px",
            flex: 1,
            borderRadius: "2px",
            backgroundColor: i < step ? "var(--green)" : i === step ? "var(--orange)" : "#e8e3dc",
            transition: "background-color 0.3s ease"
          }}
        />
      ))}
    </div>
  );
}

function FormField({
  label,
  required,
  error,
  children,
}: {
  label?: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: "1.5rem" }}>
      {label && (
        <label style={{
          display: "block",
          fontSize: "12px",
          fontWeight: 700,
          color: "#494440",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          marginBottom: "8px"
        }}>
          {label} {required && <span style={{ color: "var(--orange)" }}>*</span>}
        </label>
      )}
      {children}
      {error && <p style={{ fontSize: "12px", color: "#c41e3a", marginTop: "6px" }}>{error}</p>}
    </div>
  );
}

export default function PreOrderFlow({
  branches,
  initialType,
  onClose,
  onSubmit,
  products = [],
}: {
  branches: Array<{ id: string; name: string }>;
  initialType?: "scheduled-order" | "custom-cake" | "bulk-order" | "snack-box" | null;
  onClose: () => void;
  onSubmit: (data: PreOrderFormData) => void;
  products?: MenuProduct[];
}) {
  const { isMobile, isTablet } = useResponsive();

  const [step, setStep] = useState<"type-selection" | "gallery" | "menu" | "form" | "review" | "confirmation">(
    initialType ? (initialType === "custom-cake" ? "gallery" : initialType === "scheduled-order" ? "menu" : "form") : "type-selection"
  );
  const [selectedType, setSelectedType] = useState<PreOrderType>(initialType || null);
  const [showSnackBoxBuilder, setShowSnackBoxBuilder] = useState(initialType === "snack-box");
  const [selectedMenuItems, setSelectedMenuItems] = useState<Array<{ id: string; name: string; variant: string; quantity: number; price: number }>>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [formData, setFormData] = useState<Partial<PreOrderFormData>>({
    type: initialType || null,
    branchId: "",
    pickupDate: "",
    pickupTime: "",
    customerName: "",
    phoneNumber: "",
    items: [],
    totalPrice: 0,
    advancePayment: 0,
    paymentMethod: "cash",
  });

  // Get responsive styles
  const styles = responsiveGridStyles(isMobile, isTablet);

  // Initialize menu state when switching to menu step
  useEffect(() => {
    if (step === "menu" && selectedType === "scheduled-order") {
      const availableProducts = products.filter(p => p.product_variants.some(v => v.available));
      const groupedProducts = availableProducts.reduce((acc: any, product: any) => {
        const category = product.categories?.name || "Other";
        if (!acc[category]) acc[category] = [];
        acc[category].push(product);
        return acc;
      }, {});
      const categories = Object.keys(groupedProducts);
      
      if (!selectedCategory && categories.length > 0) {
        setSelectedCategory(categories[0]);
        setExpandedCategories({ [categories[0]]: true });
      }
    }
  }, [step, selectedType, products, selectedCategory]);

  const handleSelectType = (type: PreOrderType) => {
    setSelectedType(type);
    setFormData({ ...formData, type });
    if (type === "custom-cake") {
      setStep("gallery");
    } else if (type === "scheduled-order") {
      setStep("menu");
      setSelectedMenuItems([]);
    } else if (type === "snack-box") {
      setShowSnackBoxBuilder(true);
    } else {
      setStep("form");
    }
  };

  const handleBackToTypeSelection = useCallback(() => {
    try {
      // If initialType was provided, close the flow entirely
      if (initialType) {
        onClose();
      } else {
        // Otherwise go back to type-selection
        setStep("type-selection");
      }
      setSelectedType(null);
      setSelectedMenuItems([]);
      setShowSnackBoxBuilder(false);
      setFormData({
        type: null,
        branchId: "",
        pickupDate: "",
        pickupTime: "",
        customerName: "",
        phoneNumber: "",
        items: [],
        totalPrice: 0,
        advancePayment: 0,
        paymentMethod: "cash",
      });
    } catch (error) {
      console.error("Error in handleBackToTypeSelection:", error);
    }
  }, [initialType, onClose]);

  const handleSelectDesign = (design: CakeDesign, customization?: CakeCustomization) => {
    setFormData({ ...formData, selectedDesign: design, cakeCustomization: customization });
    setStep("form");
  };

  const handleChangeDesign = () => {
    setStep("gallery");
  };

  const handleScheduledOrderSubmit = () => {
    const data: PreOrderFormData = {
      ...formData,
      type: "scheduled-order",
      items: formData.items || [],
      totalPrice: formData.totalPrice || 0,
      advancePayment: Math.floor((formData.totalPrice || 0) * 0.3),
      paymentMethod: formData.paymentMethod || "cash",
    } as PreOrderFormData;
    setFormData(data);
    setStep("review");
  };

  const handleCustomCakeSubmit = () => {
    const selectedDesign = formData.selectedDesign;
    const designName = selectedDesign?.name || "Custom Cake";
    const designBasePrice = selectedDesign?.basePrice || formData.budget || 0;
    
    const data: PreOrderFormData = {
      ...formData,
      type: "custom-cake",
      items: [{ name: `${designName} (Custom)`, quantity: 1, pricePerUnit: designBasePrice }],
      totalPrice: formData.budget || designBasePrice,
      advancePayment: Math.floor((formData.budget || designBasePrice) * 0.5),
      paymentMethod: formData.paymentMethod || "cash",
    } as PreOrderFormData;
    setFormData(data);
    setStep("review");
  };

  const handleBulkOrderSubmit = (bulkOrderData: {
    items: Array<{ name: string; quantity: number; pricePerUnit: number }>;
    subtotal: number;
    tierPercentage: number;
    discountAmount: number;
    finalTotal: number;
  }) => {
    const data: PreOrderFormData = {
      ...formData,
      type: "bulk-order",
      items: bulkOrderData.items,
      totalPrice: bulkOrderData.finalTotal,
      advancePayment: Math.floor(bulkOrderData.finalTotal * 0.4),
      paymentMethod: formData.paymentMethod || "cash",
      tierPercentage: bulkOrderData.tierPercentage,
      discountAmount: bulkOrderData.discountAmount,
    } as PreOrderFormData;
    setFormData(data);
    setStep("review");
  };

  const handleSnackBoxBuilderSubmit = (data: {
    guestCount: number;
    selectedItems: Array<{ id: string; name: string; quantity: number; price: number }>;
    packaging: string;
    totalPrice: number;
  }) => {
    const formattedItems = data.selectedItems.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      pricePerUnit: item.price,
    }));

    const updatedFormData: PreOrderFormData = {
      ...formData,
      type: "snack-box",
      guestCount: data.guestCount,
      items: formattedItems,
      totalPrice: data.totalPrice,
      advancePayment: Math.floor(data.totalPrice * 0.3),
      paymentMethod: formData.paymentMethod || "cash",
      customizationNotes: `Packaging: ${data.packaging}`,
    } as PreOrderFormData;
    setFormData(updatedFormData);
    setShowSnackBoxBuilder(false);
    setStep("form");
  };

  const handleSnackBoxSubmit = () => {
    const data: PreOrderFormData = {
      ...formData,
      type: "snack-box",
      items: formData.items || [],
      totalPrice: formData.totalPrice || 0,
      advancePayment: Math.floor((formData.totalPrice || 0) * 0.3),
      paymentMethod: formData.paymentMethod || "cash",
    } as PreOrderFormData;
    setFormData(data);
    setStep("review");
  };

  const handleConfirmOrder = () => {
    onSubmit(formData as PreOrderFormData);
    setStep("confirmation");
  };

  if (showSnackBoxBuilder) {
    return (
      <SnackBoxBuilder 
        onSubmit={handleSnackBoxBuilderSubmit}
        onCancel={() => {
          setShowSnackBoxBuilder(false);
          setStep("type-selection");
          setSelectedType(null);
        }}
      />
    );
  }

  // Type Selection Step
  if (step === "type-selection" && !initialType) {
    return (
      <div style={{
        maxWidth: "1000px",
        margin: "0 auto",
        padding: "2.5rem 2rem"
      }}>
        <div style={{ marginBottom: "3rem", textAlign: "center" }}>
          <h2 style={{
            fontSize: "32px",
            fontWeight: 500,
            margin: "0 0 12px",
            fontFamily: "Georgia, serif",
            color: "var(--ink)"
          }}>What would you like?</h2>
          <p style={{
            fontSize: "14px",
            color: "var(--muted)",
            margin: 0
          }}>Choose how you'd like to pre-order from Maama Bakers</p>
        </div>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1.5rem",
          marginBottom: "2rem"
        }}>
          {/* Scheduled Order Card */}
          <button
            onClick={() => handleSelectType("scheduled-order")}
            style={{
              padding: "2rem 1.5rem",
              border: "2px solid var(--line)",
              borderRadius: "12px",
              backgroundColor: "white",
              cursor: "pointer",
              textAlign: "center",
              transition: "all 0.2s ease",
              textDecoration: "none",
              display: "flex",
              flexDirection: "column",
              gap: "1rem"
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
            <div style={{ fontSize: "3rem" }}>📋</div>
            <div>
              <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>Scheduled Order</h3>
              <p style={{ fontSize: "13px", color: "var(--muted)", margin: 0, lineHeight: 1.4 }}>Order fresh items for a specific date & time</p>
            </div>
          </button>

          {/* Custom Cake Card */}
          <button
            onClick={() => handleSelectType("custom-cake")}
            style={{
              padding: "2rem 1.5rem",
              border: "2px solid var(--line)",
              borderRadius: "12px",
              backgroundColor: "white",
              cursor: "pointer",
              textAlign: "center",
              transition: "all 0.2s ease",
              textDecoration: "none",
              display: "flex",
              flexDirection: "column",
              gap: "1rem"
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
            <div style={{ fontSize: "3rem" }}>🎂</div>
            <div>
              <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>Custom Cake</h3>
              <p style={{ fontSize: "13px", color: "var(--muted)", margin: 0, lineHeight: 1.4 }}>Design your special celebration cake</p>
            </div>
          </button>

          {/* Bulk Order Card */}
          <button
            onClick={() => handleSelectType("bulk-order")}
            style={{
              padding: "2rem 1.5rem",
              border: "2px solid var(--line)",
              borderRadius: "12px",
              backgroundColor: "white",
              cursor: "pointer",
              textAlign: "center",
              transition: "all 0.2s ease",
              textDecoration: "none",
              display: "flex",
              flexDirection: "column",
              gap: "1rem"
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
            <div style={{ fontSize: "3rem" }}>📦</div>
            <div>
              <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>Bulk Order</h3>
              <p style={{ fontSize: "13px", color: "var(--muted)", margin: 0, lineHeight: 1.4 }}>Large quantities with special pricing</p>
            </div>
          </button>

          {/* Snack Box Card */}
          <button
            onClick={() => handleSelectType("snack-box")}
            style={{
              padding: "2rem 1.5rem",
              border: "2px solid var(--line)",
              borderRadius: "12px",
              backgroundColor: "white",
              cursor: "pointer",
              textAlign: "center",
              transition: "all 0.2s ease",
              textDecoration: "none",
              display: "flex",
              flexDirection: "column",
              gap: "1rem"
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
            <div style={{ fontSize: "3rem" }}>🎁</div>
            <div>
              <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>Snack Boxes</h3>
              <p style={{ fontSize: "13px", color: "var(--muted)", margin: 0, lineHeight: 1.4 }}>Personalised gift combinations</p>
            </div>
          </button>
        </div>

        <button
          onClick={onClose}
          style={{
            width: "100%",
            padding: "12px 16px",
            backgroundColor: "transparent",
            border: "1px solid var(--line)",
            borderRadius: "7px",
            color: "var(--muted)",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            transition: "all 0.15s"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = "#f7f5f1";
            e.currentTarget.style.borderColor = "var(--muted)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = "transparent";
            e.currentTarget.style.borderColor = "var(--line)";
          }}
        >
          ✕ Close
        </button>
      </div>
    );
  }

  // Menu Step for Scheduled Orders
  // Menu Step for Scheduled Orders - RESPONSIVE 3-COLUMN LAYOUT
  if (step === "menu" && selectedType === "scheduled-order") {
    const totalPrice = selectedMenuItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const availableProducts = products.filter(p => p.product_variants.some(v => v.available));
    
    // Group products by category
    const groupedProducts = availableProducts.reduce((acc: any, product: any) => {
      const category = product.categories?.name || "Other";
      if (!acc[category]) acc[category] = [];
      acc[category].push(product);
      return acc;
    }, {});

    const categories = Object.keys(groupedProducts);
    const categoryProducts = selectedCategory ? groupedProducts[selectedCategory] : [];
    
    // Calculate total items count
    const totalItemsCount = Object.values(groupedProducts).reduce((total: number, categoryProds: any) => {
      return total + categoryProds.reduce((sum: number, p: any) => 
        sum + p.product_variants.filter((v: any) => v.available).length, 0);
    }, 0);
    
    // Filter products by search query
    const filteredGroupedProducts = Object.keys(groupedProducts).reduce((acc: any, category: string) => {
      if (searchQuery.trim() === "") {
        acc[category] = groupedProducts[category];
      } else {
        acc[category] = groupedProducts[category].filter((product: any) =>
          product.product_variants.some((v: any) =>
            v.name.toLowerCase().includes(searchQuery.toLowerCase()) && v.available
          )
        );
      }
      return acc;
    }, {});
    
    const toggleCategory = (category: string) => {
      setExpandedCategories(prev => ({
        ...prev,
        [category]: !prev[category]
      }));
    };

    // MOBILE LAYOUT
    return (
      <div style={{ width: "100%", minHeight: "100vh", background: "#fafafa", paddingBottom: "120px" }}>
        {/* DESKTOP Header */}
        <div style={{ display: "none", maxWidth: "1400px", margin: "0 auto 2.5rem", padding: "2.5rem 2rem 0" }} className="desktop-header">
          <div style={{ flex: 1 }}>
            <button
              onClick={handleBackToTypeSelection}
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
            <h2 style={{ margin: 0, fontSize: "32px", fontWeight: 500, fontFamily: "Georgia, serif", color: "var(--ink)" }}>
              Choose your items
            </h2>
            <p style={{ fontSize: "14px", color: "var(--muted)", margin: "0.5rem 0 0", lineHeight: 1.6 }}>
              {selectedCategory} · {categoryProducts.reduce((total: number, p: any) => total + p.product_variants.filter((v: any) => v.available).length, 0)} items
            </p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p style={{ fontSize: "12px", color: "var(--muted)", fontWeight: 700, margin: "0 0 0.5rem" }}>Scheduled Delivery</p>
            <p style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>Sat 26 Dec • 5:00–5:30 PM</p>
            <button
              style={{
                marginTop: "0.5rem",
                background: "none",
                border: "none",
                color: "var(--green)",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: 700,
                padding: 0,
                textDecoration: "underline"
              }}
            >
              Change
            </button>
          </div>
        </div>

        {/* MOBILE Header */}
        <div style={{ position: "sticky", top: 0, background: "#fff", zIndex: 100, borderBottom: "1px solid var(--line)", padding: "1rem", paddingTop: "1.25rem" }}>
          <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              onClick={() => {
                try {
                  if (step === "type-selection") {
                    onClose();
                  } else {
                    handleBackToTypeSelection();
                  }
                } catch (error) {
                  console.error("Error in back button:", error);
                  onClose();
                }
              }}
              style={{
                background: "none",
                border: "none",
                color: "var(--muted)",
                cursor: "pointer",
                fontSize: "16px",
                fontWeight: 700,
                padding: "0.5rem",
                marginLeft: "-0.5rem",
                transition: "color 0.2s"
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--green)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}
            >
              ← Back
            </button>
            <div>
              <h2 style={{ fontSize: "24px", fontWeight: 700, margin: 0, color: "var(--ink)" }}>LastMinute</h2>
            </div>
            <div style={{ textAlign: "right", fontSize: "13px" }}>
              <p style={{ margin: 0, color: "var(--muted)", fontWeight: 600 }}>Maama Bakers / Uppal</p>
            </div>
          </div>
          
          <h3 style={{ fontSize: "22px", fontWeight: 700, margin: "0 0 0.5rem", color: "var(--ink)" }}>Choose your items</h3>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <p style={{ margin: 0, fontSize: "13px", color: "var(--muted)" }}>Sat 26 Dec • 5:00–5:30 PM</p>
            <button
              style={{
                background: "none",
                border: "none",
                color: "var(--orange)",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: 700,
                padding: 0,
                textDecoration: "underline"
              }}
            >
              Change
            </button>
          </div>

          {/* Search Bar */}
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            backgroundColor: "#f5f5f5",
            borderRadius: "24px",
            padding: "0.75rem 1rem",
            border: "1px solid var(--line)"
          }}>
            <span style={{ fontSize: "18px" }}>🔍</span>
            <input
              type="text"
              placeholder={`Search all ${totalItemsCount} items`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: 1,
                border: "none",
                background: "transparent",
                fontSize: "14px",
                outline: "none",
                fontFamily: "inherit"
              }}
            />
          </div>

          {/* Category Pills */}
          <div style={{ marginTop: "1rem", overflowX: "auto", paddingBottom: "0.5rem", display: "flex", gap: "0.75rem", scrollBehavior: "smooth" }}>
            {categories.map((category) => {
              const categoryItemCount = groupedProducts[category].reduce((total: number, p: any) => 
                total + p.product_variants.filter((v: any) => v.available).length, 0);
              const isActive = selectedCategory === category || (searchQuery && category === categories[0]);
              
              return (
                <button
                  key={category}
                  onClick={() => {
                    setSelectedCategory(category);
                    setSearchQuery("");
                  }}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "20px",
                    border: `1.5px solid ${isActive ? "var(--green)" : "var(--line)"}`,
                    backgroundColor: isActive ? "var(--green)" : "#fff",
                    color: isActive ? "#fff" : "var(--ink)",
                    cursor: "pointer",
                    fontSize: "13px",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    transition: "all 0.2s",
                    minWidth: "fit-content"
                  }}
                >
                  {category}
                </button>
              );
            })}
            <button
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "20px",
                border: "1.5px solid var(--line)",
                backgroundColor: "#fff",
                color: "var(--ink)",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: 700,
                whiteSpace: "nowrap",
                transition: "all 0.2s",
                minWidth: "fit-content"
              }}
            >
              All 8+
            </button>
          </div>
        </div>

        {/* MOBILE ACCORDION CONTENT - Main sections that expand/collapse */}
        <div style={{ display: isMobile ? "flex" : "none", flexDirection: "column", gap: 0, maxHeight: "calc(100vh - 400px)", overflowY: "auto" }}>
          {Object.keys(filteredGroupedProducts).map((category) => {
            const categoryProds = filteredGroupedProducts[category];
            const isExpanded = expandedCategories[category];
            const categoryItemCount = groupedProducts[category].reduce((total: number, p: any) => 
              total + p.product_variants.filter((v: any) => v.available).length, 0);
            const selectedCount = categoryProds.reduce((total: number, product: any) =>
              total + product.product_variants
                .filter((v: any) => v.available)
                .reduce((sum: number, v: any) => {
                  const selectedItem = selectedMenuItems.find(item => item.id === v.id);
                  return sum + (selectedItem?.quantity || 0);
                }, 0), 0);

            if (categoryProds.length === 0 && searchQuery) return null;

            return (
              <div key={category} style={{ borderBottom: "1px solid var(--line)" }}>
                {/* Category Header */}
                <button
                  onClick={() => toggleCategory(category)}
                  style={{
                    width: "100%",
                    padding: "1rem",
                    background: "#f9f9f9",
                    border: "none",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: "pointer",
                    transition: "background 0.2s"
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "#f5f5f5"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "#f9f9f9"; }}
                >
                  <div style={{ textAlign: "left" }}>
                    <p style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>
                      {category}
                    </p>
                    <p style={{ margin: "0.25rem 0 0", fontSize: "12px", color: "var(--muted)" }}>
                      {categoryItemCount} items {selectedCount > 0 && `• ${selectedCount} selected`}
                    </p>
                  </div>
                  <span style={{
                    fontSize: "18px",
                    transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.3s",
                    color: "var(--muted)"
                  }}>
                    ⌄
                  </span>
                </button>

                {/* Category Products */}
                {isExpanded && (
                  <div style={{ padding: "1rem", background: "#fff" }}>
                    {categoryProds.map((product: any) => (
                      product.product_variants.filter((v: any) => v.available).map((variant: any) => {
                        const isSelected = selectedMenuItems.some(item => item.id === variant.id);
                        const selectedItem = selectedMenuItems.find(item => item.id === variant.id);
                        const priceInRupees = variant.price_paise / 100;

                        return (
                          <div
                            key={variant.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "1rem",
                              padding: "1rem",
                              backgroundColor: isSelected ? "#e8f3f0" : "#fff",
                              border: `1px solid ${isSelected ? "var(--green)" : "var(--line)"}`,
                              borderRadius: "8px",
                              marginBottom: "0.75rem",
                              cursor: "pointer",
                              transition: "all 0.2s"
                            }}
                            onClick={() => {
                              if (!isSelected) {
                                setSelectedMenuItems([
                                  ...selectedMenuItems,
                                  { id: variant.id, name: product.name, variant: variant.name, quantity: 1, price: priceInRupees }
                                ]);
                              }
                            }}
                          >
                            {/* Checkbox */}
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                e.stopPropagation();
                                if (isSelected) {
                                  setSelectedMenuItems(selectedMenuItems.filter(item => item.id !== variant.id));
                                } else {
                                  setSelectedMenuItems([
                                    ...selectedMenuItems,
                                    { id: variant.id, name: product.name, variant: variant.name, quantity: 1, price: priceInRupees }
                                  ]);
                                }
                              }}
                              style={{ cursor: "pointer", width: "20px", height: "20px", minWidth: "20px", flexShrink: 0 }}
                            />

                            {/* Product Image */}
                            {product.image_path && (
                              <div style={{ width: "60px", height: "60px", flexShrink: 0, borderRadius: "6px", overflow: "hidden" }}>
                                <Image
                                  src={product.image_path}
                                  alt={product.name}
                                  width={60}
                                  height={60}
                                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                />
                              </div>
                            )}

                            {/* Product Info */}
                            <div style={{ flex: 1 }}>
                              <p style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "var(--ink)" }}>
                                {product.name}
                              </p>
                              <p style={{ margin: "0.25rem 0 0", fontSize: "12px", color: "var(--muted)" }}>
                                ₹{priceInRupees}
                              </p>
                            </div>

                            {/* Quantity Control */}
                            {isSelected ? (
                              <div style={styles.quantityControl as any}>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (selectedItem && selectedItem.quantity > 1) {
                                      setSelectedMenuItems(selectedMenuItems.map(item =>
                                        item.id === variant.id ? { ...item, quantity: item.quantity - 1 } : item
                                      ));
                                    }
                                  }}
                                  style={styles.quantityButton as any}
                                >
                                  −
                                </button>
                                <span style={{ fontSize: "12px", fontWeight: 700, minWidth: "20px", textAlign: "center", color: "var(--ink)" }}>
                                  {selectedItem?.quantity || 0}
                                </span>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (selectedItem) {
                                      setSelectedMenuItems(selectedMenuItems.map(item =>
                                        item.id === variant.id ? { ...item, quantity: item.quantity + 1 } : item
                                      ));
                                    }
                                  }}
                                  style={styles.quantityButton as any}
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedMenuItems([
                                    ...selectedMenuItems,
                                    { id: variant.id, name: product.name, variant: variant.name, quantity: 1, price: priceInRupees }
                                  ]);
                                }}
                                style={{
                                  padding: "0.5rem 1rem",
                                  border: `1.5px solid var(--green)`,
                                  backgroundColor: "#fff",
                                  color: "var(--green)",
                                  borderRadius: "6px",
                                  cursor: "pointer",
                                  fontSize: "13px",
                                  fontWeight: 700,
                                  minWidth: "fit-content"
                                }}
                              >
                                + Add
                              </button>
                            )}
                          </div>
                        );
                      })
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* STICKY BOTTOM BASKET (Mobile) */}
        {selectedMenuItems.length > 0 && isMobile && (
          <div style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            background: "#fff",
            borderTop: "1px solid var(--line)",
            padding: "1rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            zIndex: 50
          }}>
            <div>
              <p style={{ margin: 0, fontSize: "13px", color: "var(--muted)" }}>
                {selectedMenuItems.reduce((sum, item) => sum + item.quantity, 0)} items
              </p>
              <p style={{ margin: "0.25rem 0 0", fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>
                ₹{totalPrice}
              </p>
            </div>
            <button
              onClick={() => setStep("form")}
              style={{
                padding: "0.75rem 1.5rem",
                backgroundColor: "var(--green)",
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                fontSize: "14px",
                fontWeight: 700,
                cursor: "pointer",
                transition: "opacity 0.2s"
              }}
              onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.9"; }}
              onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
            >
              View basket ›
            </button>
          </div>
        )}

        {/* MAIN CONTENT - Responsive Layout (3-Column on Desktop, 1-Column on Mobile) */}
        <div style={{ display: isMobile ? "none" : "block" }} className="desktop-layout">
          <div style={styles.grid as any}>
            {/* LEFT SIDEBAR - Categories */}
            <div style={styles.sidebar as any}>
              <h4 style={{
                margin: "0 0 1.5rem",
                fontSize: "13px",
                fontWeight: 700,
                color: "var(--muted)",
                textTransform: "uppercase",
                letterSpacing: "0.5px"
              }}>
                Categories
              </h4>
              <div style={styles.categoriesContainer as any}>
                {categories.map((category) => {
                  const categoryItemCount = groupedProducts[category].reduce((total: number, p: any) => total + p.product_variants.filter((v: any) => v.available).length, 0);
                  const isActive = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      onClick={() => setSelectedCategory(category)}
                      style={styles.categoryButton(isActive) as any}
                      onMouseEnter={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.backgroundColor = "#fff9f5";
                          e.currentTarget.style.borderColor = "var(--orange)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.backgroundColor = "#fafafa";
                          e.currentTarget.style.borderColor = "transparent";
                        }
                      }}
                    >
                      <span>{category}</span>
                      <span style={{
                        fontSize: "12px",
                        color: isActive ? "var(--green)" : "var(--muted)",
                        fontWeight: 700,
                        marginLeft: "auto",
                        paddingLeft: "0.5rem"
                      }}>
                        {categoryItemCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CENTER - Products Grid */}
            <div style={styles.productsContainer as any}>
              {categoryProducts.length === 0 ? (
                <div style={{ textAlign: "center", padding: "3rem 2rem", color: "var(--muted)" }}>
                  <p style={{ fontSize: "16px", margin: 0, fontWeight: 600 }}>📭 No items available</p>
                </div>
              ) : (
                <div style={styles.productsGrid as any}>
                  {categoryProducts.map((product: any) => (
                    product.product_variants.filter((v: any) => v.available).map((variant: any) => {
                      const isSelected = selectedMenuItems.some(item => item.id === variant.id);
                      const selectedItem = selectedMenuItems.find(item => item.id === variant.id);
                      const priceInRupees = variant.price_paise / 100;

                      return (
                        <div
                          key={variant.id}
                          style={styles.productCard(isSelected) as any}
                          onClick={() => {
                            if (!isSelected) {
                              setSelectedMenuItems([
                                ...selectedMenuItems,
                                { id: variant.id, name: product.name, variant: variant.name, quantity: 1, price: priceInRupees }
                              ]);
                            }
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.borderColor = "var(--orange)";
                              e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.borderColor = "var(--line)";
                              e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.05)";
                            }
                          }}
                        >
                          {/* Product Image */}
                          {product.image_path && (
                            <div style={{ width: "100%", height: "140px", marginBottom: "0.75rem", borderRadius: "6px", overflow: "hidden" }}>
                              <Image
                                src={product.image_path}
                                alt={product.name}
                                width={200}
                                height={140}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            </div>
                          )}

                          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "0.75rem", gap: "0.75rem" }}>
                            <div style={{ flex: 1 }}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {
                                  if (isSelected) {
                                    setSelectedMenuItems(selectedMenuItems.filter(item => item.id !== variant.id));
                                  } else {
                                    setSelectedMenuItems([
                                      ...selectedMenuItems,
                                      { id: variant.id, name: product.name, variant: variant.name, quantity: 1, price: priceInRupees }
                                    ]);
                                  }
                                }}
                                style={{ cursor: "pointer", marginRight: "0.5rem" }}
                              />
                              <p style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)", display: "inline" }}>
                                {product.name}
                              </p>
                              <p style={{ margin: "0.25rem 0 0", fontSize: "12px", color: "var(--muted)" }}>
                                {variant.name}
                              </p>
                            </div>
                          </div>
                          
                          {isSelected ? (
                            <div style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              backgroundColor: "#e8f3f0",
                              borderRadius: "6px",
                              padding: "4px 6px",
                              border: "1px solid var(--green)",
                              justifyContent: "center"
                            }}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (selectedItem && selectedItem.quantity > 1) {
                                    setSelectedMenuItems(selectedMenuItems.map(item =>
                                      item.id === variant.id ? { ...item, quantity: item.quantity - 1 } : item
                                    ));
                                  }
                                }}
                                style={{
                                  width: "26px",
                                  height: "26px",
                                  border: "none",
                                  background: "var(--green)",
                                  color: "#fff",
                                  borderRadius: "4px",
                                  cursor: "pointer",
                                  fontSize: "14px",
                                  fontWeight: 700,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center"
                                }}
                              >
                                −
                              </button>
                              <span style={{ fontSize: "13px", fontWeight: 700, minWidth: "24px", textAlign: "center", color: "var(--ink)" }}>
                                {selectedItem?.quantity || 0}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (selectedItem) {
                                    setSelectedMenuItems(selectedMenuItems.map(item =>
                                      item.id === variant.id ? { ...item, quantity: item.quantity + 1 } : item
                                    ));
                                  }
                                }}
                                style={{
                                  width: "26px",
                                  height: "26px",
                                  border: "none",
                                  background: "var(--green)",
                                  color: "#fff",
                                  borderRadius: "4px",
                                  cursor: "pointer",
                                  fontSize: "14px",
                                  fontWeight: 700,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center"
                                }}
                              >
                                +
                              </button>
                            </div>
                          ) : (
                          <p style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--green)" }}>
                            ₹{priceInRupees}
                          </p>
                        )}
                      </div>
                    );
                  })
                ))}
              </div>
            )}
            </div>

            {/* RIGHT SIDEBAR - Basket (Desktop Only) */}
          <div style={styles.basketContainer as any}>
            <h3 style={{
              margin: "0 0 1.5rem",
              fontSize: "16px",
              fontWeight: 700,
              color: "var(--ink)"
            }}>
              Your basket {selectedMenuItems.length > 0 && <span style={{ color: "var(--green)" }}>·{selectedMenuItems.length}</span>}
            </h3>

            {selectedMenuItems.length === 0 ? (
              <div style={{ textAlign: "center", padding: "2rem 1rem", color: "var(--muted)" }}>
                <p style={{ fontSize: "14px", margin: 0, fontWeight: 600 }}>🛒 Add items to your basket</p>
              </div>
            ) : (
              <>
                <div style={{ maxHeight: "300px", overflowY: "auto", marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
                  {selectedMenuItems.map((item, idx) => (
                    <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.5rem", marginBottom: idx < selectedMenuItems.length - 1 ? "1rem" : 0 }}>
                      <div>
                        <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "var(--ink)" }}>
                          {item.quantity}× {item.name}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--muted)" }}>
                          {item.variant}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--muted)" }}>
                          ₹{item.price} each
                        </p>
                      </div>
                      <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "var(--green)", textAlign: "right" }}>
                        ₹{item.price * item.quantity}
                      </p>
                    </div>
                  ))}
                </div>

                <div style={{ display: "grid", gap: "1rem", marginBottom: "1.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "13px", color: "var(--muted)", fontWeight: 600 }}>Subtotal</span>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)" }}>₹{totalPrice}</span>
                  </div>
                </div>

                <div style={{ backgroundColor: "#e8f3f0", borderRadius: "10px", padding: "1rem", marginBottom: "1.5rem", fontSize: "12px", lineHeight: 1.5, color: "var(--ink)" }}>
                  <p style={{ margin: "0 0 0.5rem 0", fontWeight: 700 }}>STORE PICKUP</p>
                  <p style={{ margin: 0, color: "var(--muted)" }}>Maama Bakers, Uppal</p>
                  <p style={{ margin: "0.25rem 0 0", color: "var(--muted)" }}>26 December • 5:00–5:30 PM</p>
                </div>

                <button
                  onClick={() => setStep("form")}
                  style={{
                    ...styles.actionButton("primary"),
                    width: "100%",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px"
                  } as any}
                  onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.9"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
                >
                  Review basket ›
                </button>
              </>
            )}
          </div>
        </div>
        </div>

        {/* Responsive Styles */}
        <style>{`
          @media (max-width: 1024px) {
            .desktop-layout {
              display: none !important;
            }
            .desktop-header {
              display: none !important;
            }
          }
          @media (min-width: 1025px) {
            /* Hide mobile elements on desktop */
            div[style*="position: sticky"][style*="top: 0"] {
              display: none !important;
            }
            /* Show desktop layout */
            .desktop-layout {
              display: block !important;
            }
            .desktop-header {
              display: flex !important;
            }
          }
        `}</style>
      </div>
    );
  }



  // Form Step
  
  if (step === "gallery" && selectedType === "custom-cake") {
    return (
      <div style={{ maxWidth: "900px", margin: "0 auto", padding: "2.5rem 2rem" }}>
        <div style={{ marginBottom: "2rem" }}>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "var(--muted)",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: 700,
              padding: 0,
              marginBottom: "1rem"
            }}
          >
            ← Back
          </button>
          <h2 style={{ fontSize: "28px", fontWeight: 500, margin: "0", fontFamily: "Georgia, serif" }}>Choose a Design</h2>
          <p style={{ fontSize: "14px", color: "var(--muted)", margin: "8px 0 0" }}>Browse our cake designs or start custom</p>
        </div>
        <CakeGallery onSelectDesign={handleSelectDesign} />
      </div>
    );
  }

  if (step === "form") {
    const isScheduledOrder = selectedType === "scheduled-order";
    const isCustomCake = selectedType === "custom-cake";
    const isBulkOrder = selectedType === "bulk-order";
    const isSnackBox = selectedType === "snack-box";

    return (
      <div style={{ maxWidth: "700px", margin: "0 auto", padding: "2.5rem 2rem" }}>
        <div style={{ marginBottom: "2rem" }}>
          <button
            onClick={handleBackToTypeSelection}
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

          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "1.5rem" }}>
            <span style={{ fontSize: "1.8rem" }}>
              {isScheduledOrder && "📋"}
              {isCustomCake && "🎂"}
              {isBulkOrder && "📦"}
              {isSnackBox && "🎁"}
            </span>
            <h2 style={{ margin: 0, fontSize: "24px", fontWeight: 500, fontFamily: "Georgia, serif" }}>
              {isScheduledOrder && "Schedule Your Order"}
              {isCustomCake && "Design Your Cake"}
              {isBulkOrder && "Bulk Order"}
              {isSnackBox && "Create Snack Box"}
            </h2>
          </div>

          <ProgressBar step={2} totalSteps={3} />
        </div>

        <div style={{
          backgroundColor: "white",
          border: "1px solid var(--line)",
          borderRadius: "12px",
          padding: "2rem",
          marginBottom: "2rem"
        }}>
          {/* Contact Section */}
          <div style={{ marginBottom: "2.5rem", paddingBottom: "2rem", borderBottom: "1px solid var(--line)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1.5rem" }}>
              <span style={{ fontSize: "18px" }}>👤</span>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>Contact Information</h3>
            </div>

            <FormField label="Your Name" required>
              <input
                type="text"
                value={formData.customerName || ""}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                placeholder="Full name"
                style={{
                  display: "block",
                  width: "100%",
                  height: "44px",
                  padding: "0 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  background: "#fff",
                  outlineColor: "var(--orange)",
                  fontSize: "14px",
                  fontFamily: "inherit"
                }}
              />
            </FormField>

            <FormField label="Phone Number" required>
              <input
                type="tel"
                value={formData.phoneNumber || ""}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="+91 9876543210"
                style={{
                  display: "block",
                  width: "100%",
                  height: "44px",
                  padding: "0 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  background: "#fff",
                  outlineColor: "var(--orange)",
                  fontSize: "14px",
                  fontFamily: "inherit"
                }}
              />
            </FormField>

            {!isScheduledOrder && (
              <FormField label="Email (Optional)">
                <input
                  type="email"
                  value={formData.email || ""}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="your@email.com"
                  style={{
                    display: "block",
                    width: "100%",
                    height: "44px",
                    padding: "0 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "7px",
                    background: "#fff",
                    outlineColor: "var(--orange)",
                    fontSize: "14px",
                    fontFamily: "inherit"
                  }}
                />
              </FormField>
            )}
          </div>

          {/* Pickup Details Section */}
          <div style={{ marginBottom: "2.5rem", paddingBottom: "2rem", borderBottom: "1px solid var(--line)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1.5rem" }}>
              <span style={{ fontSize: "18px" }}>📍</span>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>Pickup Details</h3>
            </div>

            <FormField label="Branch" required>
              <select
                value={formData.branchId || ""}
                onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                style={{
                  display: "block",
                  width: "100%",
                  height: "44px",
                  padding: "0 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  background: "#fff",
                  outlineColor: "var(--orange)",
                  fontSize: "14px",
                  fontFamily: "inherit"
                }}
              >
                <option value="">Select branch</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </select>
            </FormField>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <FormField label="Pickup Date" required>
                <input
                  type="date"
                  value={formData.pickupDate || ""}
                  onChange={(e) => setFormData({ ...formData, pickupDate: e.target.value })}
                  style={{
                    display: "block",
                    width: "100%",
                    height: "44px",
                    padding: "0 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "7px",
                    background: "#fff",
                    outlineColor: "var(--orange)",
                    fontSize: "14px",
                    fontFamily: "inherit"
                  }}
                />
              </FormField>

              <FormField label="Pickup Time" required>
                <input
                  type="time"
                  value={formData.pickupTime || ""}
                  onChange={(e) => setFormData({ ...formData, pickupTime: e.target.value })}
                  style={{
                    display: "block",
                    width: "100%",
                    height: "44px",
                    padding: "0 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "7px",
                    background: "#fff",
                    outlineColor: "var(--orange)",
                    fontSize: "14px",
                    fontFamily: "inherit"
                  }}
                />
              </FormField>
            </div>
          </div>

          {/* Type-Specific Sections */}
          {isCustomCake && (
            <div style={{ marginBottom: "2.5rem", paddingBottom: "2rem", borderBottom: "1px solid var(--line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1.5rem" }}>
                <span style={{ fontSize: "18px" }}>🎨</span>
                <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>Design Details</h3>
              </div>

              {formData.selectedDesign && (
                <div style={{
                  marginBottom: "1.5rem",
                  padding: "12px 14px",
                  backgroundColor: "#e8f3f0",
                  border: "1px solid var(--green)",
                  borderRadius: "8px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px"
                }}>
                  <div>
                    <p style={{ marginBottom: "2px", color: "var(--muted)", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", margin: 0 }}>
                      Selected Design
                    </p>
                    <h4 style={{ marginBottom: "2px", color: "#314d3c", fontSize: "14px", fontWeight: 700, margin: 0 }}>
                      {formData.selectedDesign.name}
                    </h4>
                    <p style={{ fontSize: "12px", color: "var(--muted)", margin: 0 }}>
                      From ₹{(formData.selectedDesign.basePrice / 100).toFixed(0)}/kg
                    </p>
                  </div>
                  <button
                    onClick={handleChangeDesign}
                    style={{
                      padding: "8px 12px",
                      backgroundColor: "white",
                      border: "1px solid #314d3c",
                      color: "#314d3c",
                      borderRadius: "6px",
                      cursor: "pointer",
                      fontWeight: 700,
                      fontSize: "11px",
                      whiteSpace: "nowrap",
                      transition: "all 0.15s"
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#f5f5f5"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "white"; }}
                  >
                    Change
                  </button>
                </div>
              )}

              <FormField label="Occasion" required>
                <select
                  value={formData.occasion || ""}
                  onChange={(e) => setFormData({ ...formData, occasion: e.target.value })}
                  style={{
                    display: "block",
                    width: "100%",
                    height: "44px",
                    padding: "0 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "7px",
                    background: "#fff",
                    outlineColor: "var(--orange)",
                    fontSize: "14px",
                    fontFamily: "inherit"
                  }}
                >
                  <option value="">Select occasion</option>
                  <option value="birthday">🎂 Birthday</option>
                  <option value="wedding">💒 Wedding</option>
                  <option value="anniversary">💍 Anniversary</option>
                  <option value="corporate">🏢 Corporate Event</option>
                  <option value="other">✨ Other</option>
                </select>
              </FormField>

              <FormField label="Budget (₹)">
                <input
                  type="number"
                  value={formData.budget || ""}
                  onChange={(e) => setFormData({ ...formData, budget: parseInt(e.target.value) })}
                  placeholder="Enter your budget"
                  style={{
                    display: "block",
                    width: "100%",
                    height: "44px",
                    padding: "0 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "7px",
                    background: "#fff",
                    outlineColor: "var(--orange)",
                    fontSize: "14px",
                    fontFamily: "inherit"
                  }}
                />
              </FormField>

              <FormField label="Design Details & References">
                <textarea
                  value={formData.customizationNotes || ""}
                  onChange={(e) => setFormData({ ...formData, customizationNotes: e.target.value })}
                  placeholder="Describe your vision, specific requirements, colors, themes, etc."
                  style={{
                    display: "block",
                    width: "100%",
                    padding: "10px 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "7px",
                    background: "#fff",
                    outlineColor: "var(--orange)",
                    fontSize: "14px",
                    fontFamily: "inherit",
                    minHeight: "90px",
                    resize: "vertical"
                  }}
                  rows={3}
                />
              </FormField>
            </div>
          )}

          {isScheduledOrder && (
            <div style={{ marginBottom: "2.5rem", paddingBottom: "2rem", borderBottom: "1px solid var(--line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1.5rem" }}>
                <span style={{ fontSize: "18px" }}>📝</span>
                <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>Items</h3>
              </div>

              <FormField label="What would you like?" required>
                <textarea
                  value={formData.customizationNotes || ""}
                  onChange={(e) => setFormData({ ...formData, customizationNotes: e.target.value })}
                  placeholder="E.g., 10 samosas, 5 pastries, 2 kg biryani, etc."
                  style={{
                    display: "block",
                    width: "100%",
                    padding: "10px 12px",
                    border: "1px solid var(--line)",
                    borderRadius: "7px",
                    background: "#fff",
                    outlineColor: "var(--orange)",
                    fontSize: "14px",
                    fontFamily: "inherit",
                    minHeight: "90px",
                    resize: "vertical"
                  }}
                  rows={3}
                />
              </FormField>
            </div>
          )}

          {isSnackBox && (
            <div style={{ marginBottom: "2.5rem", paddingBottom: "2rem", borderBottom: "1px solid var(--line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1.5rem" }}>
                <span style={{ fontSize: "18px" }}>✅</span>
                <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>Configuration</h3>
              </div>

              <div style={{
                padding: "12px 14px",
                backgroundColor: "#e8f3f0",
                border: "1px solid var(--green)",
                borderRadius: "8px"
              }}>
                <p style={{ margin: "0 0 6px", color: "#314d3c", fontWeight: 700, fontSize: "13px" }}>
                  ✓ Items configured for {formData.guestCount || 0} guests
                </p>
                <p style={{ margin: 0, fontSize: "12px", color: "var(--muted)" }}>
                  Review and edit items in the next step if needed.
                </p>
              </div>
            </div>
          )}

          {isBulkOrder && (
            <div style={{ marginBottom: "2.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1.5rem" }}>
                <span style={{ fontSize: "18px" }}>📋</span>
                <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>Items</h3>
              </div>
              <BulkOrderForm
                onSubmit={handleBulkOrderSubmit}
                onBack={handleBackToTypeSelection}
              />
              <div style={{ marginTop: "1.5rem" }}>
                <button
                  onClick={() => setStep("review")}
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    backgroundColor: "var(--green)",
                    color: "white",
                    border: "none",
                    borderRadius: "7px",
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: "pointer",
                    transition: "all 0.15s"
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#243d2e"; e.currentTarget.style.transform = "translateY(-1px)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "var(--green)"; e.currentTarget.style.transform = "translateY(0)"; }}
                >
                  Continue →
                </button>
              </div>
            </div>
          )}

          {/* Special Instructions */}
          {!isBulkOrder && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1.5rem" }}>
                <span style={{ fontSize: "18px" }}>💬</span>
                <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--ink)" }}>Special Instructions</h3>
                <span style={{ fontSize: "12px", color: "var(--muted)" }}>(Optional)</span>
              </div>

              <textarea
                value={formData.customizationNotes || ""}
                onChange={(e) => setFormData({ ...formData, customizationNotes: e.target.value })}
                placeholder="Any special requests, allergies, preferences, or additional notes..."
                style={{
                  display: "block",
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  background: "#fff",
                  outlineColor: "var(--orange)",
                  fontSize: "14px",
                  fontFamily: "inherit",
                  minHeight: "80px",
                  resize: "vertical"
                }}
                rows={2}
              />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <button
            onClick={() => {
              if (selectedType === "custom-cake") setStep("gallery");
              else handleBackToTypeSelection();
            }}
            style={{
              padding: "12px 16px",
              backgroundColor: "white",
              border: "1px solid var(--line)",
              borderRadius: "7px",
              color: "var(--muted)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.15s"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#f7f5f1"; e.currentTarget.style.borderColor = "var(--muted)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "white"; e.currentTarget.style.borderColor = "var(--line)"; }}
          >
            ← Back
          </button>
          <button
            onClick={() => {
              if (selectedType === "scheduled-order") handleScheduledOrderSubmit();
              else if (selectedType === "custom-cake") handleCustomCakeSubmit();
              else if (selectedType === "snack-box") handleSnackBoxSubmit();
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
              transition: "all 0.15s"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#243d2e"; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "var(--green)"; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            Review Order →
          </button>
        </div>
      </div>
    );
  }

  
  // Review Step
  if (step === "review") {
    return (
      <div style={{ maxWidth: "700px", margin: "0 auto", padding: "2.5rem 2rem" }}>
        <div style={{ marginBottom: "2.5rem" }}>
          <button
            onClick={() => setStep("form")}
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
            ← Back to Editing
          </button>

          <h2 style={{
            fontSize: "28px",
            fontWeight: 500,
            margin: 0,
            fontFamily: "Georgia, serif",
            color: "var(--ink)"
          }}>Review Your Order</h2>
          <p style={{ fontSize: "14px", color: "var(--muted)", margin: "8px 0 0" }}>Check everything before confirming</p>
        </div>

        <ProgressBar step={3} totalSteps={3} />

        {/* Summary Card */}
        <div style={{
          backgroundColor: "white",
          border: "1px solid var(--line)",
          borderRadius: "12px",
          padding: "2rem",
          marginBottom: "2rem"
        }}>
          {/* Contact Information */}
          <div style={{ marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginTop: 0, marginBottom: "1rem" }}>
              Contact Information
            </h3>
            <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
              <div>
                <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>Name</p>
                <p style={{ margin: 0, color: "var(--ink)", fontSize: "14px", fontWeight: 500 }}>{formData.customerName}</p>
              </div>
              <div>
                <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>Phone</p>
                <p style={{ margin: 0, color: "var(--ink)", fontSize: "14px", fontWeight: 500 }}>{formData.phoneNumber}</p>
              </div>
              {formData.email && (
                <div>
                  <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>Email</p>
                  <p style={{ margin: 0, color: "var(--ink)", fontSize: "14px", fontWeight: 500 }}>{formData.email}</p>
                </div>
              )}
            </div>
          </div>

          {/* Pickup Details */}
          <div style={{ marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginTop: 0, marginBottom: "1rem" }}>
              Pickup Details
            </h3>
            <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
              <div>
                <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>Date & Time</p>
                <p style={{ margin: 0, color: "var(--ink)", fontSize: "14px", fontWeight: 500 }}>
                  {formData.pickupDate} at {formData.pickupTime}
                </p>
              </div>
            </div>
          </div>

          {/* Items Summary */}
          <div style={{ marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginTop: 0, marginBottom: "1rem" }}>
              Items
            </h3>
            {formData.items?.map((item, idx) => (
              <div key={idx} style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                paddingBottom: "10px",
                marginBottom: idx < (formData.items?.length || 0) - 1 ? "10px" : 0,
                borderBottom: idx < (formData.items?.length || 0) - 1 ? "1px solid #f0ede8" : "none",
                fontSize: "14px"
              }}>
                <div>
                  <p style={{ margin: 0, color: "var(--ink)", fontWeight: 500 }}>
                    {item.quantity}× {item.name}
                  </p>
                </div>
                <p style={{ margin: 0, color: "var(--muted)", fontWeight: 500 }}>
                  {rupees(item.quantity * item.pricePerUnit)}
                </p>
              </div>
            ))}
          </div>

          {/* Pricing */}
          <div style={{ marginBottom: "1.5rem" }}>
            <div style={{ marginBottom: "10px", paddingBottom: "10px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--muted)", fontSize: "14px" }}>Subtotal</span>
              <span style={{ color: "var(--ink)", fontWeight: 700 }}>{rupees(formData.totalPrice || 0)}</span>
            </div>

            {selectedType === "bulk-order" && formData.tierPercentage ? (
              <div style={{ marginBottom: "10px", paddingBottom: "10px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#2a7f2e", fontSize: "14px", fontWeight: 700 }}>Discount ({formData.tierPercentage}%)</span>
                <span style={{ color: "#2a7f2e", fontWeight: 700 }}>−{rupees(formData.discountAmount || 0)}</span>
              </div>
            ) : null}

            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingTop: "10px",
              marginTop: "10px",
              borderTop: "2px solid var(--line)",
              fontSize: "16px",
              fontWeight: 700
            }}>
              <span>Total</span>
              <span style={{ color: "var(--green)" }}>{rupees(formData.totalPrice || 0)}</span>
            </div>
          </div>

          {/* Payment Info */}
          <div style={{
            padding: "12px 14px",
            backgroundColor: "#fff3cd",
            border: "1px solid #ffc107",
            borderRadius: "8px",
            marginTop: "1.5rem"
          }}>
            <p style={{ margin: "0 0 6px", color: "#856404", fontSize: "13px", fontWeight: 700 }}>
              💳 Payment Required
            </p>
            <p style={{ margin: 0, color: "#856404", fontSize: "13px", lineHeight: 1.5 }}>
              Advance payment of <strong>{rupees(formData.advancePayment || 0)}</strong> ({((formData.advancePayment || 0) / (formData.totalPrice || 1) * 100).toFixed(0)}%) required.<br />
              Balance of <strong>{rupees((formData.totalPrice || 0) - (formData.advancePayment || 0))}</strong> to be paid at pickup.
            </p>
          </div>

          {/* Payment Method */}
          <div style={{ marginTop: "1.5rem" }}>
            <FormField label="Payment Method for Advance" required>
              <select
                value={formData.paymentMethod || "cash"}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value as "cash" | "upi" | "online" })}
                style={{
                  display: "block",
                  width: "100%",
                  height: "44px",
                  padding: "0 12px",
                  border: "1px solid var(--line)",
                  borderRadius: "7px",
                  background: "#fff",
                  outlineColor: "var(--orange)",
                  fontSize: "14px",
                  fontFamily: "inherit"
                }}
              >
                <option value="cash">💵 Cash at pickup</option>
                <option value="upi">📱 UPI</option>
                <option value="online">🏦 Online Payment</option>
              </select>
            </FormField>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <button
            onClick={() => setStep("form")}
            style={{
              padding: "12px 16px",
              backgroundColor: "white",
              border: "1px solid var(--line)",
              borderRadius: "7px",
              color: "var(--muted)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.15s"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#f7f5f1"; e.currentTarget.style.borderColor = "var(--muted)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "white"; e.currentTarget.style.borderColor = "var(--line)"; }}
          >
            ← Back
          </button>
          <button
            onClick={handleConfirmOrder}
            style={{
              padding: "12px 16px",
              backgroundColor: "var(--green)",
              color: "white",
              border: "none",
              borderRadius: "7px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.15s"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#243d2e"; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "var(--green)"; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            ✓ Confirm Order
          </button>
        </div>
      </div>
    );
  }

  // Confirmation Step
  if (step === "confirmation") {
    return (
      <div style={{ maxWidth: "600px", margin: "0 auto", padding: "3rem 2rem", textAlign: "center" }}>
        <div style={{ fontSize: "4rem", marginBottom: "1rem", animation: "pulse 1s ease-in-out" }}>
          ✅
        </div>

        <h2 style={{
          fontSize: "28px",
          fontWeight: 500,
          margin: "0 0 12px",
          fontFamily: "Georgia, serif",
          color: "var(--green)"
        }}>
          Order Confirmed!
        </h2>

        <p style={{
          fontSize: "14px",
          color: "var(--muted)",
          margin: "0 0 2rem",
          lineHeight: 1.6
        }}>
          Your pre-order quotation has been sent to Maama Bakers. We'll confirm within 2 hours via WhatsApp.
        </p>

        {/* Next Steps Card */}
        <div style={{
          backgroundColor: "#e8f3f0",
          border: "1px solid var(--green)",
          borderRadius: "12px",
          padding: "1.5rem",
          marginBottom: "2rem",
          textAlign: "left"
        }}>
          <h3 style={{
            margin: "0 0 1rem",
            fontSize: "14px",
            fontWeight: 700,
            color: "var(--green)"
          }}>
            What happens next?
          </h3>
          <ul style={{
            margin: 0,
            paddingLeft: "1.5rem",
            listStyle: "none",
            display: "grid",
            gap: "10px",
            fontSize: "13px",
            color: "var(--ink)"
          }}>
            {[
              "📱 You'll receive a WhatsApp with quotation details",
              "✓ Confirm order and arrange advance payment",
              "🔔 Pickup reminder sent before your date",
              "🎁 Collect your order on the scheduled date & time"
            ].map((step, i) => (
              <li key={i} style={{ lineHeight: 1.5 }}>{step}</li>
            ))}
          </ul>
        </div>

        {/* Reference Number */}
        <div style={{
          backgroundColor: "#f7f5f1",
          border: "1px solid var(--line)",
          borderRadius: "8px",
          padding: "1rem",
          marginBottom: "2rem"
        }}>
          <p style={{ margin: "0 0 6px", fontSize: "11px", color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>
            Reference
          </p>
          <p style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "var(--ink)" }}>
            {formData.phoneNumber}
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "grid", gap: "10px" }}>
          <button
            onClick={() => {
              onClose();
              window.location.href = "/#preorders";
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
              transition: "all 0.15s"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#243d2e"; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "var(--green)"; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            View My Pre-Orders
          </button>
          <button
            onClick={onClose}
            style={{
              padding: "12px 16px",
              backgroundColor: "white",
              border: "1px solid var(--line)",
              borderRadius: "7px",
              color: "var(--muted)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.15s"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#f7f5f1"; e.currentTarget.style.borderColor = "var(--muted)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "white"; e.currentTarget.style.borderColor = "var(--line)"; }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return null;
}
