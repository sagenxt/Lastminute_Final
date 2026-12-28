"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import QuotationModal from "@/components/admin/QuotationModal";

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

type TabType =
  | "pending_quotation"
  | "awaiting_payment"
  | "confirmed"
  | "ready_for_pickup"
  | "completed";

const TABS: { label: string; value: TabType; color: string }[] = [
  { label: "Pending Quotation", value: "pending_quotation", color: "bg-yellow-50" },
  { label: "Awaiting Payment", value: "awaiting_payment", color: "bg-orange-50" },
  { label: "Confirmed", value: "confirmed", color: "bg-blue-50" },
  { label: "Ready for Pickup", value: "ready_for_pickup", color: "bg-green-50" },
  { label: "Completed", value: "completed", color: "bg-gray-50" },
];

export default function PreOrdersDashboard() {
  const [activeTab, setActiveTab] = useState<TabType>("pending_quotation");
  const [preorders, setPreorders] = useState<PreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [counts, setCounts] = useState<Record<TabType, number>>({} as Record<TabType, number>);
  const [selectedPreorder, setSelectedPreorder] = useState<PreOrder | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [userBranchId, setUserBranchId] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserBranch = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setError("Not authenticated");
          setLoading(false);
          return;
        }

        const { data: userData } = await supabase
          .from("users")
          .select("branch_id, role")
          .eq("id", user.id)
          .single();

        if (userData?.branch_id) {
          setUserBranchId(userData.branch_id);
        }
      } catch (err) {
        console.error("Failed to fetch user branch:", err);
      }
    };

    fetchUserBranch();
  }, []);

  useEffect(() => {
    if (!userBranchId) return;
    fetchPreorders();
  }, [userBranchId, activeTab]);

  const fetchPreorders = async () => {
    setLoading(true);
    try {
      const { data, error: fetchError } = await supabase
        .from("preorders")
        .select("*")
        .eq("branch_id", userBranchId)
        .eq("status", activeTab)
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;

      setPreorders(data || []);

      // Fetch all counts
      const counts: Record<TabType, number> = {} as Record<TabType, number>;
      for (const tab of TABS) {
        const { count } = await supabase
          .from("preorders")
          .select("id", { count: "exact" })
          .eq("branch_id", userBranchId)
          .eq("status", tab.value);
        counts[tab.value] = count || 0;
      }
      setCounts(counts);
      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch preorders:", err);
      setError(err instanceof Error ? err.message : "Failed to load preorders");
      setLoading(false);
    }
  };

  const handleOpenQuotation = (preorder: PreOrder) => {
    setSelectedPreorder(preorder);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedPreorder(null);
  };

  const handleQuotationAction = async () => {
    await fetchPreorders();
    handleCloseModal();
  };

  if (loading && preorders.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading pre-orders...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
        <p className="font-semibold">Error</p>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Pre-Orders Dashboard</h1>
          <p className="text-gray-600 mt-2">Manage quotations and track pre-orders</p>
        </div>
        <Link
          href="/admin"
          className="text-blue-600 hover:text-blue-800 text-sm font-medium"
        >
          ← Back to Admin
        </Link>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow mb-6">
        <div className="flex border-b border-gray-200 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`flex-1 px-4 py-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.value
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <span>{tab.label}</span>
                <span className="bg-gray-200 text-gray-700 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  {counts[tab.value] || 0}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Preorders List */}
      <div className="space-y-4">
        {preorders.length === 0 ? (
          <div className="bg-gray-50 rounded-lg p-8 text-center">
            <svg
              className="w-12 h-12 text-gray-400 mx-auto mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
              />
            </svg>
            <p className="text-gray-600 font-medium">No pre-orders found</p>
            <p className="text-gray-500 text-sm mt-1">
              {activeTab === "pending_quotation"
                ? "All quotations are up-to-date"
                : "Nothing to show for this status"}
            </p>
          </div>
        ) : (
          preorders.map((preorder) => (
            <div
              key={preorder.id}
              className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow"
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {preorder.customer_name}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {preorder.customer_phone}
                      {preorder.customer_email && ` • ${preorder.customer_email}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                      {preorder.booking_type.replace(/-/g, " ")}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 pb-4 border-b border-gray-200">
                  <div>
                    <p className="text-xs text-gray-600 font-medium uppercase">Pickup Date</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">
                      {new Date(preorder.pickup_date).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 font-medium uppercase">Total Amount</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">
                      ₹{(preorder.total_amount_paise / 100).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 font-medium uppercase">Advance Due</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">
                      ₹{(preorder.advance_due_paise / 100).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 font-medium uppercase">Advance Paid</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">
                      ₹{((preorder.advance_paid_paise || 0) / 100).toFixed(2)}
                    </p>
                  </div>
                </div>

                {preorder.specification?.items && (
                  <div className="mb-4 pb-4 border-b border-gray-200">
                    <p className="text-xs text-gray-600 font-medium uppercase mb-2">Items</p>
                    <div className="space-y-1">
                      {preorder.specification.items.map((item, idx) => (
                        <p key={idx} className="text-sm text-gray-700">
                          {item.name} × {item.quantity}
                          {item.pricePerUnit && (
                            <span className="text-gray-600">
                              {" "}
                              @ ₹{item.pricePerUnit.toFixed(2)}
                            </span>
                          )}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {preorder.specification?.notes && (
                  <div className="mb-4 pb-4 border-b border-gray-200">
                    <p className="text-xs text-gray-600 font-medium uppercase mb-2">Notes</p>
                    <p className="text-sm text-gray-700">{preorder.specification.notes}</p>
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  {activeTab === "pending_quotation" && (
                    <button
                      onClick={() => handleOpenQuotation(preorder)}
                      className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                    >
                      <svg
                        className="w-4 h-4 mr-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                        />
                      </svg>
                      Review Quotation
                    </button>
                  )}
                  <Link
                    href={`/admin/preorders/${preorder.id}`}
                    className="inline-flex items-center px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
                  >
                    <svg
                      className="w-4 h-4 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Quotation Modal */}
      {selectedPreorder && (
        <QuotationModal
          isOpen={showModal}
          preorder={selectedPreorder}
          onClose={handleCloseModal}
          onAction={handleQuotationAction}
        />
      )}
    </div>
  );
}
