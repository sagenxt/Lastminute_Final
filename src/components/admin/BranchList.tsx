"use client";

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

interface BranchListProps {
  branches: Branch[];
  onEdit: (branch: Branch) => void;
  onDelete: (branchId: string) => void;
}

export default function BranchList({ branches, onEdit, onDelete }: BranchListProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              Branch Name
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              City
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              Phone
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              Hours
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {branches.map((branch) => (
            <tr key={branch.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-6 py-4 text-sm">
                <div>
                  <p className="font-medium text-gray-900">{branch.name}</p>
                  <p className="text-gray-600 text-xs mt-1">{branch.address}</p>
                </div>
              </td>
              <td className="px-6 py-4 text-sm text-gray-700">{branch.city}</td>
              <td className="px-6 py-4 text-sm text-gray-700">{branch.phone}</td>
              <td className="px-6 py-4 text-sm text-gray-700">
                {branch.opening_time && branch.closing_time
                  ? `${branch.opening_time} - ${branch.closing_time}`
                  : "Not set"}
              </td>
              <td className="px-6 py-4 text-sm">
                <div className="flex gap-2">
                  <button
                    onClick={() => onEdit(branch)}
                    className="px-3 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-md transition-colors text-sm font-medium"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(branch.id)}
                    className="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded-md transition-colors text-sm font-medium"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
