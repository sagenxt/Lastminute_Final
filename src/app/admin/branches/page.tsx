"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import BranchForm from "@/components/admin/BranchForm";
import BranchList from "@/components/admin/BranchList";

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

export default function BranchesPage() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from("branches")
        .select("*")
        .order("created_at", { ascending: false });

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      setBranches(data || []);
      setError("");
    } catch (err) {
      console.error("Failed to fetch branches:", err);
      setError(err instanceof Error ? err.message : "Failed to load branches");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (branchId: string) => {
    if (!confirm("Are you sure you want to delete this branch?")) {
      return;
    }

    try {
      const { error: deleteError } = await supabase
        .from("branches")
        .delete()
        .eq("id", branchId);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      setBranches(branches.filter((b) => b.id !== branchId));
      setSuccessMessage("Branch deleted successfully");
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err) {
      console.error("Failed to delete branch:", err);
      setError(err instanceof Error ? err.message : "Failed to delete branch");
    }
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingBranch(null);
    setSuccessMessage(
      editingBranch ? "Branch updated successfully" : "Branch created successfully"
    );
    setTimeout(() => setSuccessMessage(""), 3000);
    fetchBranches();
  };

  if (loading && branches.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading branches...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Branches</h1>
          <p className="text-gray-600 mt-2">Manage all cake shop branches</p>
        </div>
        <button
          onClick={() => {
            setShowForm(!showForm);
            setEditingBranch(null);
          }}
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
        >
          {showForm ? "Cancel" : "+ Add Branch"}
        </button>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4 text-green-700">
          <p className="font-medium">{successMessage}</p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          <p className="font-medium">Error</p>
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Form Section */}
      {showForm && (
        <div className="mb-8 bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">
            {editingBranch ? "Edit Branch" : "Create New Branch"}
          </h2>
          <BranchForm
            branch={editingBranch || undefined}
            onSuccess={handleFormSuccess}
            onCancel={() => {
              setShowForm(false);
              setEditingBranch(null);
            }}
          />
        </div>
      )}

      {/* Branches List */}
      <div className="bg-white rounded-lg shadow">
        {branches.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600 mb-4">No branches found</p>
            <button
              onClick={() => setShowForm(true)}
              className="text-blue-600 hover:text-blue-800 font-medium"
            >
              Create the first branch
            </button>
          </div>
        ) : (
          <BranchList
            branches={branches}
            onEdit={(branch) => {
              setEditingBranch(branch);
              setShowForm(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onDelete={handleDelete}
          />
        )}
      </div>
    </div>
  );
}
