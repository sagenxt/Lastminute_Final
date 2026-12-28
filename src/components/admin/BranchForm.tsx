"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Branch {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  email?: string;
  opening_time?: string;
  closing_time?: string;
  created_at: string;
  updated_at: string;
}

interface BranchFormProps {
  branch?: Branch;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function BranchForm({ branch, onSuccess, onCancel }: BranchFormProps) {
  const [formData, setFormData] = useState({
    name: branch?.name || "",
    address: branch?.address || "",
    city: branch?.city || "",
    phone: branch?.phone || "",
    email: branch?.email || "",
    opening_time: branch?.opening_time || "09:00",
    closing_time: branch?.closing_time || "21:00",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // Validate required fields
      if (!formData.name || !formData.address || !formData.city || !formData.phone) {
        throw new Error("Please fill in all required fields");
      }

      let result;

      if (branch?.id) {
        // Update existing branch
        const { data, error: updateError } = await supabase
          .from("branches")
          .update({
            name: formData.name,
            address: formData.address,
            city: formData.city,
            phone: formData.phone,
            email: formData.email,
            opening_time: formData.opening_time,
            closing_time: formData.closing_time,
            updated_at: new Date().toISOString(),
          })
          .eq("id", branch.id)
          .select();

        if (updateError) {
          throw updateError;
        }
        result = data;
      } else {
        // Create new branch
        const { data, error: insertError } = await supabase
          .from("branches")
          .insert([
            {
              name: formData.name,
              address: formData.address,
              city: formData.city,
              phone: formData.phone,
              email: formData.email,
              opening_time: formData.opening_time,
              closing_time: formData.closing_time,
            },
          ])
          .select();

        if (insertError) {
          throw insertError;
        }
        result = data;
      }

      if (!result || result.length === 0) {
        throw new Error("No data returned from server");
      }

      setLoading(false);
      onSuccess();
    } catch (err) {
      console.error("Form submission error:", err);
      setError(err instanceof Error ? err.message : "Failed to save branch");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          <p className="font-medium">Error</p>
          <p className="text-sm">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Branch Name */}
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
            Branch Name *
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="e.g., Downtown Branch"
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* City */}
        <div>
          <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
            City *
          </label>
          <input
            type="text"
            id="city"
            name="city"
            value={formData.city}
            onChange={handleChange}
            placeholder="e.g., Mumbai"
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Phone */}
        <div>
          <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
            Phone Number *
          </label>
          <input
            type="tel"
            id="phone"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="e.g., +91-9876543210"
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Email */}
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
            Email
          </label>
          <input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="e.g., branch@lastminute.com"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Opening Time */}
        <div>
          <label htmlFor="opening_time" className="block text-sm font-medium text-gray-700 mb-2">
            Opening Time
          </label>
          <input
            type="time"
            id="opening_time"
            name="opening_time"
            value={formData.opening_time}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Closing Time */}
        <div>
          <label htmlFor="closing_time" className="block text-sm font-medium text-gray-700 mb-2">
            Closing Time
          </label>
          <input
            type="time"
            id="closing_time"
            name="closing_time"
            value={formData.closing_time}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Address */}
      <div>
        <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-2">
          Address *
        </label>
        <textarea
          id="address"
          name="address"
          value={formData.address}
          onChange={handleChange}
          placeholder="Enter full address"
          required
          rows={3}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Form Actions */}
      <div className="flex gap-4 pt-4">
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium py-2 px-4 rounded-lg transition-colors"
        >
          {loading ? "Saving..." : branch ? "Update Branch" : "Create Branch"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 border border-gray-300 hover:border-gray-400 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
