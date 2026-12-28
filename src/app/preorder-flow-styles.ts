// Responsive inline styles for preorder-flow component

export const responsiveGridStyles = (isMobile: boolean, isTablet: boolean) => ({
  grid: {
    maxWidth: isMobile ? "100%" : isTablet ? "100%" : "1400px",
    margin: "0 auto",
    display: "grid" as const,
    gridTemplateColumns: isMobile ? "1fr" : isTablet ? "120px 1fr 200px" : "220px 1fr 320px",
    gap: isMobile ? "1rem" : isTablet ? "1.5rem" : "2rem",
    gridAutoRows: "max-content" as const,
    padding: isMobile ? "1rem" : isTablet ? "1.5rem" : "2.5rem 2rem",
  },

  // LEFT SIDEBAR
  sidebar: {
    backgroundColor: "#fff",
    borderRadius: "12px",
    border: "1px solid var(--line)",
    padding: isMobile ? "1rem" : isTablet ? "1rem" : "1.5rem",
    height: "fit-content",
    position: isMobile ? "relative" as const : "sticky" as const,
    top: isMobile ? undefined : "2rem",
    display: isMobile ? "none" : "block",
  },

  // Categories - Mobile Horizontal, Desktop Vertical
  categoriesContainer: {
    display: "flex" as const,
    flexDirection: isMobile ? "row" as const : ("column" as const),
    gap: isMobile ? "0.75rem" : "0.5rem",
    overflowX: isMobile ? "auto" as const : "visible",
    paddingBottom: isMobile ? "0.5rem" : 0,
    WebkitOverflowScrolling: "touch" as any,
  },

  categoryButton: (isActive: boolean) => ({
    display: "flex" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    padding: isMobile ? "0.5rem 0.75rem" : "0.75rem 1rem",
    minHeight: "44px",
    minWidth: isMobile ? "fit-content" : "auto",
    whiteSpace: isMobile ? "nowrap" as const : "normal" as const,
    border: `2px solid ${isActive ? "var(--green)" : "transparent"}`,
    borderRadius: "10px",
    backgroundColor: isActive ? "#e8f3f0" : "#fafafa",
    cursor: "pointer",
    transition: "all 0.2s ease",
    fontSize: isMobile ? "12px" : "14px",
    fontWeight: isActive ? 700 : 600,
    color: isActive ? "var(--green)" : "var(--ink)",
    textAlign: "left" as const,
    flexShrink: 0,
  }),

  // CENTER - PRODUCTS
  productsContainer: {
    backgroundColor: "#fff",
    borderRadius: "12px",
    border: "1px solid var(--line)",
    padding: isMobile ? "1rem" : isTablet ? "1.5rem" : "2rem",
  },

  productsGrid: {
    display: "grid" as const,
    gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : isTablet ? "repeat(3, 1fr)" : "repeat(auto-fill, minmax(230px, 1fr))",
    gap: isMobile ? "0.75rem" : isTablet ? "1rem" : "1.5rem",
  },

  productCard: (isSelected: boolean) => ({
    backgroundColor: "#fff",
    border: `2px solid ${isSelected ? "var(--green)" : "var(--line)"}`,
    borderRadius: "12px",
    padding: isMobile ? "0.75rem" : "1rem",
    cursor: "pointer",
    transition: "all 0.2s ease",
    boxShadow: isSelected ? "0 4px 12px rgba(15,77,60,0.15)" : "0 1px 3px rgba(0,0,0,0.05)",
  }),

  // RIGHT SIDEBAR - BASKET
  basketContainer: {
    backgroundColor: "#fff",
    borderRadius: "12px",
    border: "1px solid var(--line)",
    padding: isMobile ? "1rem" : isTablet ? "1rem" : "1.5rem",
    height: "fit-content",
    position: isMobile ? "relative" as const : "sticky" as const,
    top: isMobile ? undefined : "2rem",
    display: isMobile ? "none" : "block",
  },

  // Mobile-specific: Floating basket at bottom
  mobileBasketFixed: {
    position: "fixed" as const,
    bottom: 0,
    left: 0,
    right: 0,
    background: "#fff",
    borderTop: "1px solid var(--line)",
    padding: "1rem",
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    zIndex: 50,
  },

  // Quantity Controls
  quantityControl: {
    display: "flex" as const,
    gap: "0.5rem",
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },

  quantityButton: {
    minHeight: "44px",
    minWidth: "44px",
    padding: "0",
    border: "none",
    borderRadius: "6px",
    backgroundColor: "var(--green)",
    color: "#fff",
    cursor: "pointer",
    fontSize: "16px",
    fontWeight: 700,
    display: "flex" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },

  quantityInput: {
    minHeight: "44px",
    padding: "0.5rem",
    textAlign: "center" as const,
    width: "50px",
    fontSize: "16px",
    border: "1px solid var(--line)",
    borderRadius: "6px",
  },

  // Buttons
  actionButton: (variant: "primary" | "secondary" = "primary") => ({
    minHeight: "44px",
    padding: variant === "primary" ? "0.75rem 1.5rem" : "0.75rem 1rem",
    backgroundColor: variant === "primary" ? "var(--green)" : "#fff",
    color: variant === "primary" ? "#fff" : "var(--muted)",
    border: variant === "primary" ? "none" : "1px solid var(--line)",
    borderRadius: "7px",
    fontSize: isMobile ? "13px" : "14px",
    fontWeight: 700,
    cursor: "pointer",
    transition: "all 0.15s",
    width: isMobile ? "100%" : "auto",
  }),

  // Form Fields
  formField: {
    marginBottom: "1.5rem",
  },

  formLabel: {
    display: "grid" as const,
    gap: "0.5rem",
    marginBottom: "0.5rem",
  },

  formInput: {
    minHeight: "44px",
    padding: "0.75rem",
    border: "1px solid var(--line)",
    borderRadius: "7px",
    fontSize: "16px",
    width: "100%",
    outlineColor: "var(--orange)",
  },
});

export type ResponsiveStyles = ReturnType<typeof responsiveGridStyles>;
