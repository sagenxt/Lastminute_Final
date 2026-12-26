export function Skeleton({
  width = "100%",
  height = "1rem",
  variant = "text",
  count = 1,
  className = "",
}: {
  width?: string | number;
  height?: string | number;
  variant?: "text" | "circular" | "rectangular";
  count?: number;
  className?: string;
}) {
  const style: React.CSSProperties = {
    width: typeof width === "number" ? `${width}px` : width,
    height: typeof height === "number" ? `${height}px` : height,
    borderRadius: variant === "circular" ? "50%" : variant === "rectangular" ? "4px" : "4px",
    backgroundColor: "#e0e0e0",
    animation: "skeleton-loading 1.5s infinite",
  };

  return (
    <>
      <style>{`
        @keyframes skeleton-loading {
          0% { background-color: #e0e0e0; }
          50% { background-color: #f0f0f0; }
          100% { background-color: #e0e0e0; }
        }
      `}</style>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={style}
          className={className}
          aria-hidden="true"
        />
      ))}
    </>
  );
}

export function ProductSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}>
      <Skeleton width="100%" height={160} variant="rectangular" />
      <Skeleton width="80%" height="1rem" />
      <Skeleton width="60%" height="1rem" />
    </div>
  );
}

export function MenuSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem" }}>
      {Array.from({ length: count }).map((_, i) => (
        <ProductSkeleton key={i} />
      ))}
    </div>
  );
}

export function OrderSkeleton() {
  return (
    <div style={{ padding: "1rem", border: "1px solid #e0e0e0", borderRadius: "8px", marginBottom: "1rem" }}>
      <Skeleton width="40%" height="1.2rem" style={{ marginBottom: "0.5rem" }} />
      <Skeleton width="30%" height="1rem" style={{ marginBottom: "0.5rem" }} />
      <Skeleton width="50%" height="1rem" />
    </div>
  );
}
