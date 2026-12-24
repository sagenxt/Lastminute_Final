"use client";

import { useState, useMemo, useEffect } from "react";
import { rupees } from "@/lib/menu";
import { useToast } from "@/components/Toast";

interface BulkItem {
  name: string;
  pricePerUnit: number;
  quantity: number;
}

interface MenuItem {
  name: string;
  price_paise: number;
}

interface DiscountTier {
  min: number;
  max: number;
  discount: number;
}

interface BulkOrderFormProps {
  onSubmit: (data: {
    items: BulkItem[];
    subtotal: number;
    tierPercentage: number;
    discountAmount: number;
    finalTotal: number;
  }) => void;
}

const TIERS: DiscountTier[] = [
  { min: 25, max: 49, discount: 5 },
  { min: 50, max: 99, discount: 8 },
  { min: 100, max: 999, discount: 10 },
];

const DEFAULT_BRANCH_ID = "33333333-3333-4333-8333-333333333331";

export default function BulkOrderForm({ onSubmit }: BulkOrderFormProps) {
  const { addToast } = useToast();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<BulkItem[]>([]);

  // Fetch menu items on component mount
  useEffect(() => {
    const fetchMenuItems = async () => {
      try {
        const response = await fetch(`/api/menu?branchId=${DEFAULT_BRANCH_ID}`);
        if (!response.ok) throw new Error('Failed to fetch menu');
        
        const data = await response.json();
        const products = data.products || [];
        
        // Extract items suitable for bulk orders (exclude very expensive items like cakes)
        const bulkMenuItems = products
          .filter((p: any) => {
            const price = p.product_variants[0]?.price_paise || 0;
            // Include items up to ₹200 (20000 paise) for bulk orders
            return price <= 20000;
          })
          .map((p: any): MenuItem => ({
            name: p.name,
            price_paise: p.product_variants[0]?.price_paise || 0,
          }));

        setMenuItems(bulkMenuItems);
        
        // Initialize items with the fetched menu
        const initialItems = bulkMenuItems.map((item) => ({
          name: item.name,
          pricePerUnit: Math.round(item.price_paise / 100), // Convert paise to rupees
          quantity: 0,
        }));
        setItems(initialItems);
      } catch (error) {
        console.error('Error fetching menu:', error);
        addToast('Failed to load menu items', 'warning');
      } finally {
        setLoading(false);
      }
    };

    fetchMenuItems();
  }, [addToast]);

  const totalItems = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.pricePerUnit, 0),
    [items]
  );

  const currentTier = useMemo(() => {
    return TIERS.find((t) => totalItems >= t.min && totalItems <= t.max);
  }, [totalItems]);

  const discountAmount = useMemo(() => {
    if (!currentTier || subtotal === 0) return 0;
    return Math.floor((subtotal * currentTier.discount) / 100);
  }, [currentTier, subtotal]);

  const finalTotal = useMemo(() => subtotal - discountAmount, [subtotal, discountAmount]);

  const handleQuantityChange = (index: number, value: number) => {
    const newItems = [...items];
    newItems[index].quantity = Math.max(0, value);
    setItems(newItems);
  };

  const handleIncrement = (index: number) => {
    handleQuantityChange(index, items[index].quantity + 1);
  };

  const handleDecrement = (index: number) => {
    handleQuantityChange(index, Math.max(0, items[index].quantity - 1));
  };

  const isValid = items.some((item) => item.quantity > 0);

  const handleSubmit = () => {
    if (!isValid) {
      addToast("Please add at least one item to your order", "warning");
      return;
    }
    onSubmit({
      items: items.filter((item) => item.quantity > 0),
      subtotal,
      tierPercentage: currentTier?.discount || 0,
      discountAmount,
      finalTotal,
    });
  };

  return (
    <div className="bg-white rounded-lg p-6 max-w-2xl mx-auto">
      {/* Title */}
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Bulk Order - Select Items</h2>

      {/* Loading State */}
      {loading ? (
        <div className="text-center py-12">
          <p className="text-gray-500">Loading menu items...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">No items available</p>
        </div>
      ) : (
        <>
          {/* Items Selection */}
          <div className="mb-8">
            <div className="space-y-4">
              {items.map((item, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-green-600 transition-colors"
            >
              <div className="flex-1">
                <p className="font-semibold text-gray-900">{item.name}</p>
                <p className="text-sm text-gray-600">₹{item.pricePerUnit} per unit</p>
              </div>

              <div className="flex items-center gap-3">
                {/* Quantity Controls */}
                <div className="flex items-center border border-gray-300 rounded-lg">
                  <button
                    onClick={() => handleDecrement(index)}
                    className="px-3 py-2 hover:bg-gray-100 font-semibold text-gray-700"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => handleQuantityChange(index, parseInt(e.target.value) || 0)}
                    className="w-16 px-2 py-2 text-center border-l border-r border-gray-300 font-semibold"
                    min="0"
                  />
                  <button
                    onClick={() => handleIncrement(index)}
                    className="px-3 py-2 hover:bg-gray-100 font-semibold text-gray-700"
                  >
                    +
                  </button>
                </div>

                {/* Line Total */}
                <div className="text-right min-w-20">
                  <p className="font-bold text-green-700">
                    ₹{item.quantity * item.pricePerUnit}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tier Indicator */}
      <div className="mb-8 p-6 bg-gradient-to-r from-green-50 to-green-50 rounded-lg border border-green-200">
        <p className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
          Discount Tiers
        </p>
        <div className="flex gap-2 flex-wrap">
          {TIERS.map((tier) => (
            <div
              key={`${tier.min}-${tier.max}`}
              className={`flex-1 min-w-32 px-4 py-3 rounded-lg text-center font-semibold transition-all transform ${
                currentTier?.min === tier.min && currentTier?.max === tier.max
                  ? "bg-green-700 text-white scale-105 shadow-lg"
                  : "bg-white border-2 border-gray-300 text-gray-700"
              }`}
            >
              <div className="text-lg">{tier.discount}%</div>
              <div className="text-xs mt-1 opacity-90">
                {tier.min}-{tier.max} units
              </div>
            </div>
          ))}
        </div>
        {totalItems === 0 && (
          <p className="text-sm text-gray-600 mt-3">📦 Add items to see your discount tier</p>
        )}
        {totalItems > 0 && currentTier && (
          <p className="text-sm text-green-700 font-semibold mt-3">
            ✓ You qualify for {currentTier.discount}% discount ({totalItems} units)
          </p>
        )}
        {totalItems > 0 && !currentTier && (
          <p className="text-sm text-orange-600 font-semibold mt-3">
            ⚠ Add {25 - totalItems} more items to unlock 5% discount
          </p>
        )}
      </div>

      {/* Price Calculation Section */}
      <div className="mb-8 p-6 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
        <div className="flex justify-between items-center text-gray-700">
          <span>Subtotal:</span>
          <span className="font-semibold">₹{subtotal}</span>
        </div>

        {currentTier && discountAmount > 0 && (
          <div className="flex justify-between items-center text-green-700 font-semibold bg-green-50 px-3 py-2 rounded">
            <span>Discount ({currentTier.discount}%):</span>
            <span>-₹{discountAmount}</span>
          </div>
        )}

        <div className="border-t-2 border-gray-300 pt-3">
          <div className="flex justify-between items-center text-2xl font-bold text-gray-900">
            <span>Total:</span>
            <span className="text-green-700">₹{finalTotal}</span>
          </div>
        </div>
      </div>

      {/* Quote Pending Badge */}
      <div className="mb-8 p-4 bg-amber-50 border-l-4 border-amber-400 rounded">
        <div className="flex gap-3">
          <div className="text-2xl">📝</div>
          <div>
            <p className="font-semibold text-amber-900">Quote Pending Approval</p>
            <p className="text-sm text-amber-800 mt-1">
              Manager can approve or adjust the discount tier after submission. Final price will be confirmed via WhatsApp.
            </p>
          </div>
        </div>
      </div>

      {/* Validation Message */}
      {!isValid && (
        <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-400 rounded">
          <p className="text-sm text-red-700 font-semibold">
            Please select at least 1 item with quantity greater than 0
          </p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={() => {
            setItems(items.map((item) => ({ ...item, quantity: 0 })));
          }}
          className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
        >
          Clear All
        </button>
        <button
          onClick={handleSubmit}
          disabled={!isValid}
          className={`flex-1 px-4 py-3 font-semibold rounded-lg transition-all transform ${
            isValid
              ? "bg-green-700 text-white hover:bg-green-800 hover:scale-105 cursor-pointer"
              : "bg-gray-300 text-gray-500 cursor-not-allowed"
          }`}
        >
          Continue to Review
        </button>
      </div>
        </>
      )}
    </div>
  );
}
