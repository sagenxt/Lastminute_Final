"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    const checkAdminAccess = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        
        if (userError || !user) {
          router.push("/");
          return;
        }

        // Check if user is admin
        const { data, error } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .single();

        if (error || data?.role !== "admin") {
          router.push("/");
          return;
        }

        setIsAdmin(true);
        setUserEmail(user.email || "");
        setLoading(false);
      } catch (error) {
        console.error("Admin auth check failed:", error);
        router.push("/");
      }
    };

    checkAdminAccess();
  }, [router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="text-center bg-white p-8 rounded-lg shadow">
          <p className="text-red-600 font-semibold mb-4">Access Denied</p>
          <p className="text-gray-600 mb-4">You do not have admin privileges.</p>
          <Link href="/" className="text-blue-600 hover:underline">
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-900 text-white shadow-lg">
        <div className="p-6 border-b border-gray-700">
          <h1 className="text-2xl font-bold">LastMinute Admin</h1>
          <p className="text-sm text-gray-400 mt-2 break-all">{userEmail}</p>
        </div>

        <nav className="mt-6 px-4">
          <div className="mb-6">
            <h3 className="text-xs font-semibold text-gray-400 uppercase mb-3">
              Management
            </h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/admin"
                  className="block px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  Dashboard
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/branches"
                  className="block px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  Branches
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/users"
                  className="block px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  Users
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/orders"
                  className="block px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  Orders
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/preorders"
                  className="block px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  Pre-Orders
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-gray-400 uppercase mb-3">
              Account
            </h3>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={async () => {
                    await supabase.auth.signOut();
                    router.push("/");
                  }}
                  className="w-full text-left px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  Sign Out
                </button>
              </li>
            </ul>
          </div>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-8">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
