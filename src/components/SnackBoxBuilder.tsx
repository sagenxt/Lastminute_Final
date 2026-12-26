'use client';

import { useState, useMemo, useEffect } from 'react';
import { useToast } from './Toast';

interface MenuItem {
  id: string;
  name: string;
  price_paise: number;
  dietary_labels: string[];
}

interface SnackItem {
  id: string;
  name: string;
  price: number;
  dietary: string[];
}

interface SnackBoxBuilderProps {
  onSubmit: (data: {
    guestCount: number;
    selectedItems: Array<{ id: string; name: string; quantity: number; price: number }>;
    packaging: string;
    totalPrice: number;
  }) => void;
  onCancel: () => void;
}

const PACKAGING_OPTIONS = [
  { id: 'paper', label: 'Paper box', cost: 5 },
  { id: 'cardboard', label: 'Cardboard', cost: 10 },
  { id: 'premium', label: 'Premium box', cost: 15 },
];

const DEFAULT_BRANCH_ID = "33333333-3333-4333-8333-333333333331";

export default function SnackBoxBuilder({ onSubmit, onCancel }: SnackBoxBuilderProps) {
  const { addToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [guestCount, setGuestCount] = useState(1);
  const [filterType, setFilterType] = useState<'all' | 'veg' | 'non-veg' | 'eggless'>('all');
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [packaging, setPackaging] = useState('paper');
  const [snackItems, setSnackItems] = useState<SnackItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch menu items on component mount
  useEffect(() => {
    const fetchMenuItems = async () => {
      try {
        const response = await fetch(`/api/menu?branchId=${DEFAULT_BRANCH_ID}`);
        if (!response.ok) throw new Error('Failed to fetch menu');
        
        const data = await response.json();
        const products = data.products || [];
        
        // Extract items suitable for snack boxes (exclude very expensive items like cakes)
        const snackBoxItems = products
          .filter((p: any) => {
            const price = p.product_variants[0]?.price_paise || 0;
            // Include items up to ₹200 (20000 paise) for snack boxes
            return price <= 20000;
          })
          .map((p: any, idx: number) => ({
            id: `item-${idx}`,
            name: p.name,
            price: Math.round(p.product_variants[0]?.price_paise / 100 || 0), // Convert paise to rupees
            dietary: p.dietary_labels || [],
          }));

        setSnackItems(snackBoxItems);
      } catch (error) {
        console.error('Error fetching menu:', error);
        addToast('Failed to load menu items', 'warning');
      } finally {
        setLoading(false);
      }
    };

    fetchMenuItems();
  }, [addToast]);

  const filteredItems = useMemo(() => {
    return snackItems.filter((item) => {
      if (filterType === 'all') return true;
      if (filterType === 'veg') return !item.dietary.includes('non_vegetarian');
      if (filterType === 'non-veg') return item.dietary.includes('non_vegetarian');
      if (filterType === 'eggless') return !item.dietary.includes('non_vegetarian') && !item.dietary.includes('contains_egg');
      return true;
    });
  }, [filterType, snackItems]);

  const getItemPrice = (itemId: string): number => {
    const item = snackItems.find((i) => i.id === itemId);
    return item?.price || 0;
  };

  const getItemName = (itemId: string): string => {
    const item = snackItems.find((i) => i.id === itemId);
    return item?.name || '';
  };

  const selectedItemsList = Array.from(selectedItems).map((id) => ({
    id,
    name: getItemName(id),
    quantity: quantities[id] || 0,
    price: getItemPrice(id),
  }));

  const itemsCost = selectedItemsList.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const packagingCost = PACKAGING_OPTIONS.find((p) => p.id === packaging)?.cost || 0;
  const costPerBox = itemsCost + packagingCost;
  const totalBoxes = guestCount;
  const grandTotal = costPerBox * totalBoxes;

  const handleStep1Next = () => {
    if (guestCount < 1) {
      addToast('Please enter a valid number of guests', 'warning');
      return;
    }
    setStep(2);
  };

  const handleStep2Next = () => {
    if (selectedItems.size === 0) {
      addToast('Please select at least one item', 'warning');
      return;
    }
    setStep(3);
  };

  const handleStep3Next = () => {
    const hasQuantity = selectedItemsList.some((item) => item.quantity > 0);
    if (!hasQuantity) {
      addToast('Please specify quantities for your selected items', 'warning');
      return;
    }
    setStep(4);
  };

  const handleQuantityChange = (itemId: string, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [itemId]: Math.max(0, (prev[itemId] || 0) + delta),
    }));
  };

  const handleItemToggle = (itemId: string) => {
    setSelectedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
        setQuantities((q) => {
          const newQ = { ...q };
          delete newQ[itemId];
          return newQ;
        });
      } else {
        newSet.add(itemId);
        setQuantities((q) => ({ ...q, [itemId]: 0 }));
      }
      return newSet;
    });
  };

  const handleConfirmOrder = () => {
    onSubmit({
      guestCount,
      selectedItems: selectedItemsList.filter((item) => item.quantity > 0),
      packaging,
      totalPrice: grandTotal,
    });
  };

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6">
      {/* Step Indicator */}
      <div className="mb-6 flex justify-center items-center gap-2">
        {[1, 2, 3, 4].map((s) => (
          <div key={s} className="flex items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                step === s
                  ? 'bg-green-900 text-white'
                  : step > s
                    ? 'bg-green-100 text-green-900'
                    : 'bg-gray-200 text-gray-600'
              }`}
            >
              {s}
            </div>
            {s < 4 && <div className="w-8 h-1 bg-gray-300 mx-1"></div>}
          </div>
        ))}
      </div>

      {/* Step 1: Set the Brief */}
      {step === 1 && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Step 1: Set the Brief</h2>
          <div className="mb-6">
            <label className="block text-gray-700 font-semibold mb-2">Number of Guests</label>
            <input
              type="number"
              min="1"
              value={guestCount}
              onChange={(e) => setGuestCount(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-900 focus:border-transparent"
            />
            <p className="text-sm text-gray-600 mt-2">Budget per person: No limit</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleStep1Next}
              className="flex-1 px-4 py-2 bg-green-900 text-white rounded-lg hover:bg-green-800 transition"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Filter Items */}
      {step === 2 && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Step 2: Filter Items</h2>
          
          <div className="mb-6 flex flex-wrap gap-2">
            {['all', 'veg', 'non-veg', 'eggless'].map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type as typeof filterType)}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  filterType === type
                    ? 'bg-green-900 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {type === 'all' ? '[All]' : type === 'non-veg' ? '[Non-veg]' : `[${type.charAt(0).toUpperCase() + type.slice(1)}]`}
              </button>
            ))}
          </div>

          <div className="mb-6 space-y-3 max-h-96 overflow-y-auto">
            {filteredItems.map((item) => (
              <label
                key={item.id}
                className="flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedItems.has(item.id)}
                  onChange={() => handleItemToggle(item.id)}
                  className="w-5 h-5 text-green-900 rounded focus:ring-2 focus:ring-green-900"
                />
                <span className="ml-3 flex-1 font-medium text-gray-700">{item.name}</span>
                <span className="text-green-900 font-semibold">₹{item.price}</span>
              </label>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition"
            >
              ← Back
            </button>
            <button
              onClick={handleStep2Next}
              className="flex-1 px-4 py-2 bg-green-900 text-white rounded-lg hover:bg-green-800 transition"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Edit Box Contents */}
      {step === 3 && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Step 3: Edit Box Contents</h2>

          <div className="mb-6 space-y-4">
            {selectedItemsList.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
              >
                <div>
                  <p className="font-semibold text-gray-800">
                    {item.name}: ₹{item.price}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleQuantityChange(item.id, -1)}
                    className="w-8 h-8 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition font-bold"
                  >
                    −
                  </button>
                  <span className="w-10 text-center font-semibold text-gray-800">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => handleQuantityChange(item.id, 1)}
                    className="w-8 h-8 bg-green-900 text-white rounded hover:bg-green-800 transition font-bold"
                  >
                    +
                  </button>
                  <span className="w-20 text-right font-semibold text-green-900">
                    ₹{item.price * item.quantity}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">Total cost of items: </span>₹{itemsCost}
            </p>
            <p className="text-gray-700">
              <span className="font-semibold">Total per box: </span>₹{costPerBox}
            </p>
          </div>

          <div className="mb-6">
            <label className="block text-gray-700 font-semibold mb-2">Packaging</label>
            <select
              value={packaging}
              onChange={(e) => setPackaging(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-900 focus:border-transparent"
            >
              {PACKAGING_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} (+₹{opt.cost})
                </option>
              ))}
            </select>
          </div>

          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-gray-800 font-semibold">
              Per box: ₹{costPerBox} | Total boxes: {totalBoxes} | Grand total: ₹{grandTotal}
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStep(2)}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition"
            >
              ← Back
            </button>
            <button
              onClick={handleStep3Next}
              className="flex-1 px-4 py-2 bg-green-900 text-white rounded-lg hover:bg-green-800 transition"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Review & Confirm */}
      {step === 4 && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Step 4: Review & Confirm</h2>

          <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
            <p className="text-gray-700">
              <span className="font-semibold">Number of boxes: </span>{totalBoxes}
            </p>
            
            <div>
              <p className="font-semibold text-gray-700 mb-2">Contents per box:</p>
              <ul className="ml-4 space-y-1">
                {selectedItemsList
                  .filter((item) => item.quantity > 0)
                  .map((item) => (
                    <li key={item.id} className="text-gray-700">
                      {item.quantity}× {item.name}
                    </li>
                  ))}
              </ul>
            </div>

            <p className="text-gray-700">
              <span className="font-semibold">Packaging: </span>
              {PACKAGING_OPTIONS.find((p) => p.id === packaging)?.label}
            </p>

            <p className="text-gray-700">
              <span className="font-semibold">Price per box: </span>₹{costPerBox}
            </p>

            <div className="pt-3 border-t border-gray-300">
              <p className="text-2xl font-bold text-green-900">
                TOTAL AMOUNT: ₹{grandTotal}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStep(3)}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition"
            >
              ← Back
            </button>
            <button
              onClick={handleConfirmOrder}
              className="flex-1 px-4 py-2 bg-green-900 text-white rounded-lg hover:bg-green-800 transition font-semibold"
            >
              Request pre-order
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
