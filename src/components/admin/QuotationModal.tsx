"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface PreOrder {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  booking_type: string;
  pickup_date: string;
  status: string;
  total_amount_paise: number;
  advance_due_paise: number;
  advance_paid_paise?: number;
  specification?: {
    items: Array<{ name: string; quantity: number; pricePerUnit: number }>;
    type: string;
    notes?: string;
    design_reference_image_url?: string;
  };
  created_at: string;
  branch_id: string;
}

interface QuotationModalProps {
  isOpen: boolean;
  preorder: PreOrder;
  onClose: () => void;
  onAction: () => Promise<void>;
}

export default function QuotationModal({
  isOpen,
  preorder,
  onClose,
  onAction,
}: QuotationModalProps) {
  const [finalPrice, setFinalPrice] = useState(preorder.total_amount_paise / 100);
  const [advanceAmount, setAdvanceAmount] = useState(preorder.advance_due_paise / 100);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [action, setAction] = useState<"approve" | "revise" | "reject" | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  if (!isOpen) return null;

  const handleApprove = async () => {
    setLoading(true);
    setError("");

    try {
      const finalPricePaise = Math.round(finalPrice * 100);
      const advancePaise = Math.round(advanceAmount * 100);

      const response = await fetch(
        `/api/admin/preorders/${preorder.id}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            final_price: finalPricePaise,
            advance_due: advancePaise,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to approve quotation");
      }

      await onAction();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve quotation");
    } finally {
      setLoading(false);
    }
  };

  const handleRevise = async () => {
    setLoading(true);
    setError("");

    try {
      const finalPricePaise = Math.round(finalPrice * 100);
      const advancePaise = Math.round(advanceAmount * 100);

      const response = await fetch(
        `/api/admin/preorders/${preorder.id}/revise`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            final_price: finalPricePaise,
            advance_due: advancePaise,
            message: "Manager is revising your quotation. We'll contact you shortly.",
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to send revision request");
      }

      await onAction();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send revision request");
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      setError("Please provide a rejection reason");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/preorders/${preorder.id}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason: rejectionReason,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to reject quotation");
      }

      await onAction();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject quotation");
    } finally {
      setLoading(false);
    }
  };

  const balanceAmount = finalPrice - advanceAmount;
  const isCustomCake = preorder.booking_type === "custom-cake";
  const isBulkOrder = preorder.booking_type === "bulk-order";
  const totalItems =
    preorder.specification?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-[100]">
          <div className="bg-white rounded-lg p-8 flex flex-col items-center gap-4 shadow-2xl">
            <div className="w-12 h-12 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="text-gray-700 font-medium">Processing...</p>
          </div>
        </div>
      )}
      
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 sticky top-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Review Quotation</h2>
              <p className="text-blue-100 mt-1">{preorder.customer_name}</p>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-blue-800 rounded-lg p-2 transition-colors"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* Customer Info */}
          <div className="grid grid-cols-2 gap-4 mb-6 pb-6 border-b border-gray-200">
            <div>
              <p className="text-xs text-gray-600 font-semibold uppercase">Phone</p>
              <p className="text-sm text-gray-900 mt-1">{preorder.customer_phone}</p>
            </div>
            <div>
              <p className="text-xs text-gray-600 font-semibold uppercase">Email</p>
              <p className="text-sm text-gray-900 mt-1">
                {preorder.customer_email || "N/A"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600 font-semibold uppercase">Pickup Date</p>
              <p className="text-sm text-gray-900 mt-1">
                {new Date(preorder.pickup_date).toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600 font-semibold uppercase">Order Type</p>
              <p className="text-sm text-gray-900 mt-1">
                {preorder.booking_type.replace(/-/g, " ")}
              </p>
            </div>
          </div>

          {/* Items */}
          <div className="mb-6 pb-6 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900 mb-3">Items ({totalItems})</h3>
            <div className="space-y-2 bg-gray-50 rounded-lg p-4">
              {preorder.specification?.items?.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-gray-700">
                    {item.name} × {item.quantity}
                  </span>
                  {item.pricePerUnit && (
                    <span className="text-gray-900 font-medium">
                      ₹{(item.pricePerUnit * item.quantity).toFixed(2)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Custom Cake Info */}
          {isCustomCake && preorder.specification?.design_reference_image_url && (
            <div className="mb-6 pb-6 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900 mb-3">Design Reference</h3>
              <div className="bg-gray-100 rounded-lg overflow-hidden">
                <img
                  src={preorder.specification.design_reference_image_url}
                  alt="Design reference"
                  className="w-full h-48 object-cover"
                />
              </div>
              {preorder.specification?.notes && (
                <p className="text-sm text-gray-700 mt-3">{preorder.specification.notes}</p>
              )}
            </div>
          )}

          {/* Bulk Order Info */}
          {isBulkOrder && (
            <div className="mb-6 pb-6 border-b border-gray-200 bg-blue-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-2">Bulk Order Info</h3>
              <p className="text-sm text-gray-700">Total Quantity: {totalItems} items</p>
              {totalItems >= 50 && (
                <p className="text-sm text-blue-700 mt-2 font-medium">
                  💡 Recommended: 10% volume discount available
                </p>
              )}
              {totalItems >= 100 && (
                <p className="text-sm text-blue-700 font-medium">
                  💡 Recommended: 15% volume discount available
                </p>
              )}
            </div>
          )}

          {/* Pricing Section */}
          {!action && (
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <h3 className="font-semibold text-gray-900 mb-4">Pricing</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm text-gray-700 font-medium">Final Price</label>
                  <div className="flex items-center gap-1">
                    <span className="text-gray-900">₹</span>
                    <input
                      type="number"
                      value={finalPrice}
                      onChange={(e) => setFinalPrice(Number(e.target.value))}
                      className="w-24 px-3 py-1 border border-gray-300 rounded-lg text-right font-semibold"
                      disabled={loading}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-sm text-gray-700 font-medium">Advance Due</label>
                  <div className="flex items-center gap-1">
                    <span className="text-gray-900">₹</span>
                    <input
                      type="number"
                      value={advanceAmount}
                      onChange={(e) => setAdvanceAmount(Number(e.target.value))}
                      className="w-24 px-3 py-1 border border-gray-300 rounded-lg text-right font-semibold"
                      disabled={loading}
                    />
                  </div>
                </div>
                <div className="bg-blue-100 rounded px-3 py-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-blue-900 font-medium">Balance Due</span>
                    <span className="text-blue-900 font-bold">
                      ₹{balanceAmount.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Action Selection */}
          {!action ? (
            <div className="flex gap-3">
              <button
                onClick={() => setAction("approve")}
                disabled={loading}
                className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50"
              >
                ✓ Approve
              </button>
              <button
                onClick={() => setAction("revise")}
                disabled={loading}
                className="flex-1 px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium disabled:opacity-50"
              >
                ◇ Revise
              </button>
              <button
                onClick={() => setAction("reject")}
                disabled={loading}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50"
              >
                ✕ Reject
              </button>
            </div>
          ) : action === "reject" ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Rejection Reason
                </label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Please provide a reason for rejection..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={4}
                  disabled={loading}
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setAction(null)}
                  disabled={loading}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReject}
                  disabled={loading || !rejectionReason.trim()}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={() => setAction(null)}
                disabled={loading}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={action === "approve" ? handleApprove : handleRevise}
                disabled={loading}
                className={`flex-1 px-4 py-2 text-white rounded-lg transition-colors font-medium ${
                  action === "approve"
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-orange-600 hover:bg-orange-700"
                } disabled:opacity-50`}
              >
                {action === "approve"
                  ? "Confirm Approval"
                  : "Send Revision Request"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
