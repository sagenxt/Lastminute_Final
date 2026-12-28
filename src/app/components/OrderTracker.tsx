"use client";

import { useState, useEffect } from "react";
import { rupees } from "@/lib/menu";

interface OrderStatus {
  id: string;
  status: "confirmed" | "preparing" | "ready" | "completed";
  timestamp?: string;
}

interface TrackedOrder {
  orderId: string;
  customerName: string;
  phoneNumber: string;
  orderType: string;
  items: Array<{ name: string; quantity: number }>;
  totalPrice: number;
  pickupDate: string;
  pickupTime: string;
  estimatedPickupTime?: string;
  storeLocation: string;
  storePhone: string;
  statusTimeline: OrderStatus[];
  currentStatus: "confirmed" | "preparing" | "ready" | "completed";
  notes?: string;
}

interface OrderTrackerProps {
  orderId?: string;
  onClose?: () => void;
  demoData?: TrackedOrder;
}

function StatusTimeline({ timeline, currentStatus }: { timeline: OrderStatus[]; currentStatus: string }) {
  const statusLabels: Record<string, string> = {
    confirmed: "Order Confirmed",
    preparing: "In Preparation",
    ready: "Ready for Pickup",
    completed: "Picked Up",
  };

  const statusIcons: Record<string, string> = {
    confirmed: "✓",
    preparing: "🔄",
    ready: "✓",
    completed: "✓",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {["confirmed", "preparing", "ready", "completed"].map((status, idx) => {
        const isActive = status === currentStatus;
        const isCompleted = ["confirmed", "preparing", "ready", "completed"].indexOf(status) <= 
                            ["confirmed", "preparing", "ready", "completed"].indexOf(currentStatus);

        return (
          <div key={status}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              {/* Timeline Circle */}
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  minWidth: "32px",
                  borderRadius: "50%",
                  backgroundColor: isActive ? "var(--orange)" : isCompleted ? "var(--green)" : "#e8e3dc",
                  color: isActive || isCompleted ? "white" : "var(--muted)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "16px",
                  fontWeight: 700,
                  position: "relative",
                }}
              >
                {statusIcons[status as keyof typeof statusIcons]}
              </div>

              {/* Timeline Content */}
              <div style={{ flex: 1, paddingTop: "2px" }}>
                <div
                  style={{
                    fontSize: "14px",
                    fontWeight: 700,
                    color: isActive ? "var(--orange)" : "var(--ink)",
                    marginBottom: "4px",
                  }}
                >
                  {statusLabels[status as keyof typeof statusLabels]}
                </div>
                {timeline[idx]?.timestamp && (
                  <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                    {timeline[idx].timestamp}
                  </div>
                )}
                {isActive && (
                  <div style={{ fontSize: "12px", color: "var(--green)", fontWeight: 600, marginTop: "4px" }}>
                    Currently processing...
                  </div>
                )}
              </div>
            </div>

            {/* Timeline Connector */}
            {idx < 3 && (
              <div
                style={{
                  marginLeft: "15px",
                  width: "2px",
                  height: "32px",
                  backgroundColor: isCompleted ? "var(--green)" : "#e8e3dc",
                  margin: "8px 0 0 15px",
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function OrderTracker({ orderId, onClose, demoData }: OrderTrackerProps) {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (demoData) {
      setOrder(demoData);
      setLoading(false);
      return;
    }

    // Demo data if no order ID provided
    if (!orderId) {
      const demo: TrackedOrder = {
        orderId: "ORD-2024-45823",
        customerName: "Rahul Kumar",
        phoneNumber: "+91 98765 43210",
        orderType: "Custom Cake",
        items: [{ name: "Chocolate Birthday Cake (Custom)", quantity: 1 }],
        totalPrice: 2500,
        pickupDate: "2024-12-28",
        pickupTime: "04:00 PM",
        estimatedPickupTime: "03:45 PM - 04:15 PM",
        storeLocation: "Maama Bakers, MG Road, Bangalore",
        storePhone: "+91 80101 12345",
        statusTimeline: [
          { id: "1", status: "confirmed", timestamp: "Dec 24, 10:30 AM" },
          { id: "2", status: "preparing", timestamp: "Dec 24, 11:15 AM" },
          { id: "3", status: "ready", timestamp: undefined },
          { id: "4", status: "completed", timestamp: undefined },
        ],
        currentStatus: "preparing",
        notes: "Adding extra sprinkles on top as requested. Will be ready by 3:45 PM.",
      };
      setOrder(demo);
      setLoading(false);
    }
  }, [orderId, demoData]);

  if (loading) {
    return (
      <div style={{ maxWidth: "700px", margin: "0 auto", padding: "2.5rem 2rem", textAlign: "center" }}>
        <p>Loading order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div style={{ maxWidth: "700px", margin: "0 auto", padding: "2.5rem 2rem", textAlign: "center" }}>
        <p>Order not found</p>
      </div>
    );
  }

  return (
    <div
      style={{
        maxWidth: "900px",
        margin: "0 auto",
        padding: "2.5rem 2rem",
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: "2.5rem" }}>
        {onClose && (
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
              marginBottom: "1rem",
              transition: "color 0.2s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--green)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--muted)";
            }}
          >
            ← Back
          </button>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "8px", marginBottom: "1rem" }}>
          <h2
            style={{
              fontSize: "28px",
              fontWeight: 500,
              margin: 0,
              fontFamily: "Georgia, serif",
              color: "var(--ink)",
            }}
          >
            Order Tracking
          </h2>
          <p style={{ fontSize: "14px", color: "var(--muted)", margin: 0 }}>
            Order ID: <strong style={{ color: "var(--ink)" }}>{order.orderId}</strong>
          </p>
        </div>
      </div>

      {/* Main Content - Responsive Layout */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: "2rem",
          marginBottom: "2rem",
        }}
      >
        {/* Timeline Section */}
        <div
          style={{
            backgroundColor: "white",
            border: "1px solid var(--line)",
            borderRadius: "12px",
            padding: "2rem",
            order: 1,
          }}
        >
          <h3
            style={{
              fontSize: "14px",
              fontWeight: 700,
              color: "var(--muted)",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              margin: "0 0 1.5rem",
            }}
          >
            Status Timeline
          </h3>
          <StatusTimeline timeline={order.statusTimeline} currentStatus={order.currentStatus} />
        </div>

        {/* Details Section */}
        <div
          style={{
            backgroundColor: "white",
            border: "1px solid var(--line)",
            borderRadius: "12px",
            padding: "2rem",
            order: 2,
          }}
        >
          <div style={{ marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
            <h3
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "var(--muted)",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                margin: "0 0 1rem",
              }}
            >
              Pickup Details
            </h3>
            <div style={{ display: "grid", gap: "12px", fontSize: "14px" }}>
              <div>
                <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>
                  Date & Time
                </p>
                <p style={{ margin: 0, color: "var(--ink)", fontSize: "14px", fontWeight: 500 }}>
                  {order.pickupDate} at {order.pickupTime}
                </p>
              </div>
              {order.estimatedPickupTime && (
                <div>
                  <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>
                    Estimated Time
                  </p>
                  <p style={{ margin: 0, color: "var(--green)", fontSize: "14px", fontWeight: 500 }}>
                    {order.estimatedPickupTime}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div style={{ marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
            <h3
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "var(--muted)",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                margin: "0 0 1rem",
              }}
            >
              Store Location
            </h3>
            <div>
              <p style={{ margin: "0 0 6px", color: "var(--ink)", fontSize: "14px", fontWeight: 500 }}>
                {order.storeLocation}
              </p>
              <p style={{ margin: 0, color: "var(--muted)", fontSize: "13px" }}>
                📞 {order.storePhone}
              </p>
            </div>
          </div>

          <div style={{ marginBottom: "1.5rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--line)" }}>
            <h3
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "var(--muted)",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                margin: "0 0 1rem",
              }}
            >
              Your Order
            </h3>
            {order.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: "10px",
                  marginBottom: idx < order.items.length - 1 ? "10px" : 0,
                  borderBottom: idx < order.items.length - 1 ? "1px solid #f0ede8" : "none",
                }}
              >
                <span style={{ color: "var(--ink)", fontSize: "14px", fontWeight: 500 }}>
                  {item.quantity}× {item.name}
                </span>
              </div>
            ))}
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "14px", color: "var(--muted)", fontWeight: 700 }}>Total</span>
              <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--green)" }}>
                {rupees(order.totalPrice)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Notes Section */}
      {order.notes && (
        <div
          style={{
            backgroundColor: "#f0f8f5",
            border: "1px solid var(--green)",
            borderRadius: "12px",
            padding: "1.5rem",
            marginBottom: "2rem",
          }}
        >
          <h3
            style={{
              margin: "0 0 10px",
              fontSize: "13px",
              fontWeight: 700,
              color: "var(--green)",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            📝 Special Notes
          </h3>
          <p style={{ margin: 0, fontSize: "13px", color: "var(--ink)", lineHeight: 1.6 }}>
            {order.notes}
          </p>
        </div>
      )}

      {/* Customer Info */}
      <div
        style={{
          backgroundColor: "white",
          border: "1px solid var(--line)",
          borderRadius: "12px",
          padding: "1.5rem",
          marginBottom: "2rem",
        }}
      >
        <h3
          style={{
            fontSize: "14px",
            fontWeight: 700,
            color: "var(--muted)",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            margin: "0 0 1rem",
          }}
        >
          Customer Information
        </h3>
        <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
          <div>
            <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>Name</p>
            <p style={{ margin: 0, color: "var(--ink)", fontWeight: 500 }}>{order.customerName}</p>
          </div>
          <div>
            <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: "12px", fontWeight: 700 }}>Phone</p>
            <p style={{ margin: 0, color: "var(--ink)", fontWeight: 500 }}>{order.phoneNumber}</p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: "grid", gap: "10px" }}>
        <button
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
          📞 Contact Store
        </button>
        {onClose && (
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
            ← Close
          </button>
        )}
      </div>
    </div>
  );
}
