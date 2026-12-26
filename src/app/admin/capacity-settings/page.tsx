"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/Toast";

interface CapacityLimit {
  id: string;
  order_type: string;
  capacity_per_day: number;
  start_date: string;
  end_date: string | null;
  status: "active" | "suspended" | "archived";
  created_at: string;
  updated_at: string;
  ordersPlacedToday?: number;
  availableToday?: number;
}

export default function CapacitySettingsPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>("");
  const [capacityLimits, setCapacityLimits] = useState<CapacityLimit[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    orderType: "",
    capacityPerDay: 50,
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    status: "active" as const,
  });

  // Fetch branches on mount
  useEffect(() => {
    fetchBranches();
  }, []);

  // Fetch capacity limits when branch changes
  useEffect(() => {
    if (selectedBranch) {
      fetchCapacityLimits();
    }
  }, [selectedBranch]);

  async function fetchBranches() {
    try {
      const response = await fetch("/api/branches");
      if (response.ok) {
        const data = await response.json();
        setBranches(data);
        if (data.length > 0) {
          setSelectedBranch(data[0].id);
        }
      }
    } catch (error) {
      console.error("Failed to fetch branches:", error);
    }
  }

  async function fetchCapacityLimits() {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/admin/capacity?branchId=${selectedBranch}`
      );
      if (response.ok) {
        const data = await response.json();
        setCapacityLimits(data);
      }
    } catch (error) {
      console.error("Failed to fetch capacity limits:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveCapacity(e: React.FormEvent) {
    e.preventDefault();

    try {
      const response = await fetch("/api/admin/capacity", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: selectedBranch,
          orderType: formData.orderType,
          capacityPerDay: formData.capacityPerDay,
          startDate: formData.startDate,
          endDate: formData.endDate || undefined,
          status: formData.status,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        addToast("Capacity settings updated successfully", "success");
        setEditingId(null);
        setFormData({
          orderType: "",
          capacityPerDay: 50,
          startDate: new Date().toISOString().split("T")[0],
          endDate: "",
          status: "active",
        });
        fetchCapacityLimits();
      } else {
        const error = await response.json();
        addToast(`Unable to update capacity: ${error.error || "Please try again"}`, "error");
      }
    } catch (error) {
      console.error("Error saving capacity:", error);
      addToast("An unexpected error occurred. Please try again.", "error");
    }
  }

  const orderTypeLabels: Record<string, string> = {
    scheduled: "Scheduled Orders",
    cake: "Custom Cakes",
    bulk: "Bulk Orders",
    box: "Snack Boxes",
  };

  const getOccupancyColor = (available: number, capacity: number) => {
    const percentage = ((capacity - available) / capacity) * 100;
    if (percentage >= 100) return "text-red-600";
    if (percentage >= 80) return "text-orange-600";
    if (percentage >= 50) return "text-yellow-600";
    return "text-green-600";
  };

  return (
    <div className="p-8 bg-white min-h-screen">
      <h1 className="text-3xl font-bold mb-8">Capacity Management</h1>

      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">Select Branch</label>
        <select
          value={selectedBranch}
          onChange={(e) => setSelectedBranch(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
        >
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-8">
        {/* Current Capacity Status */}
        <div className="bg-gray-50 p-6 rounded-lg">
          <h2 className="text-xl font-semibold mb-4">Today's Capacity Status</h2>
          {loading ? (
            <p>Loading...</p>
          ) : (
            <div className="space-y-3">
              {capacityLimits.length === 0 ? (
                <p className="text-gray-500">No capacity limits configured</p>
              ) : (
                capacityLimits.map((limit) => (
                  <div
                    key={limit.id}
                    className="flex justify-between items-center p-3 bg-white rounded"
                  >
                    <span className="font-medium">
                      {orderTypeLabels[limit.order_type]}
                    </span>
                    <div className="text-right">
                      <div className={`font-bold ${getOccupancyColor(limit.availableToday || 0, limit.capacity_per_day)}`}>
                        {limit.availableToday || 0} / {limit.capacity_per_day}
                      </div>
                      <div className="text-xs text-gray-500">
                        {limit.ordersPlacedToday || 0} placed
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Add/Edit Capacity Form */}
        <div className="bg-gray-50 p-6 rounded-lg">
          <h2 className="text-xl font-semibold mb-4">
            {editingId ? "Edit Capacity Limit" : "Add New Capacity Limit"}
          </h2>
          <form onSubmit={handleSaveCapacity} className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1">Order Type</label>
              <select
                value={formData.orderType}
                onChange={(e) => setFormData({ ...formData, orderType: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded"
                required
              >
                <option value="">Select order type</option>
                <option value="scheduled">Scheduled Orders</option>
                <option value="cake">Custom Cakes</option>
                <option value="bulk">Bulk Orders</option>
                <option value="box">Snack Boxes</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Capacity Per Day</label>
              <input
                type="number"
                min="1"
                value={formData.capacityPerDay}
                onChange={(e) =>
                  setFormData({ ...formData, capacityPerDay: parseInt(e.target.value) })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Start Date</label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">End Date (Optional)</label>
              <input
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 rounded font-medium hover:bg-blue-700"
            >
              Save Capacity
            </button>
          </form>
        </div>
      </div>

      {/* Capacity Limits Table */}
      <div className="bg-gray-50 p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-4">All Capacity Limits</h2>
        {loading ? (
          <p>Loading...</p>
        ) : capacityLimits.length === 0 ? (
          <p className="text-gray-500">No capacity limits configured for this branch</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-white border-b">
                <tr>
                  <th className="px-4 py-2 text-left font-semibold">Order Type</th>
                  <th className="px-4 py-2 text-left font-semibold">Capacity</th>
                  <th className="px-4 py-2 text-left font-semibold">Today's Usage</th>
                  <th className="px-4 py-2 text-left font-semibold">Valid From</th>
                  <th className="px-4 py-2 text-left font-semibold">Valid Until</th>
                  <th className="px-4 py-2 text-left font-semibold">Status</th>
                  <th className="px-4 py-2 text-left font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {capacityLimits.map((limit) => (
                  <tr key={limit.id} className="border-b hover:bg-white">
                    <td className="px-4 py-2">{orderTypeLabels[limit.order_type]}</td>
                    <td className="px-4 py-2 font-semibold">{limit.capacity_per_day}</td>
                    <td className="px-4 py-2">
                      <span className={getOccupancyColor(limit.availableToday || 0, limit.capacity_per_day)}>
                        {limit.ordersPlacedToday || 0} / {limit.capacity_per_day}
                      </span>
                    </td>
                    <td className="px-4 py-2">{new Date(limit.start_date).toLocaleDateString()}</td>
                    <td className="px-4 py-2">
                      {limit.end_date ? new Date(limit.end_date).toLocaleDateString() : "N/A"}
                    </td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        limit.status === "active"
                          ? "bg-green-100 text-green-800"
                          : limit.status === "suspended"
                          ? "bg-yellow-100 text-yellow-800"
                          : "bg-gray-100 text-gray-800"
                      }`}>
                        {limit.status}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <button
                        onClick={() => {
                          setEditingId(limit.id);
                          setFormData({
                            orderType: limit.order_type,
                            capacityPerDay: limit.capacity_per_day,
                            startDate: limit.start_date,
                            endDate: limit.end_date || "",
                            status: limit.status,
                          });
                        }}
                        className="text-blue-600 hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
