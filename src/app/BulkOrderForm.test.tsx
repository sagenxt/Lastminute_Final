import { describe, it, expect } from "@jest/globals";

describe("BulkOrderForm - Tier Logic", () => {
  const TIERS = [
    { min: 25, max: 49, discount: 5 },
    { min: 50, max: 99, discount: 8 },
    { min: 100, max: 999, discount: 10 },
  ];

  function calculateTier(totalItems: number) {
    return TIERS.find((t) => totalItems >= t.min && totalItems <= t.max);
  }

  function calculateDiscount(subtotal: number, tierPercentage: number) {
    return Math.floor((subtotal * tierPercentage) / 100);
  }

  it("should identify 25-49 items as 5% tier", () => {
    const tier = calculateTier(30);
    expect(tier?.discount).toBe(5);
  });

  it("should identify 50-99 items as 8% tier", () => {
    const tier = calculateTier(75);
    expect(tier?.discount).toBe(8);
  });

  it("should identify 100+ items as 10% tier", () => {
    const tier = calculateTier(150);
    expect(tier?.discount).toBe(10);
  });

  it("should return undefined for < 25 items", () => {
    const tier = calculateTier(10);
    expect(tier).toBeUndefined();
  });

  it("should calculate discount correctly", () => {
    const subtotal = 10000;
    const discount = calculateDiscount(subtotal, 5);
    expect(discount).toBe(500);
  });

  it("should calculate final total correctly", () => {
    const subtotal = 10000;
    const tierPercentage = 5;
    const discount = calculateDiscount(subtotal, tierPercentage);
    const finalTotal = subtotal - discount;
    expect(finalTotal).toBe(9500);
  });

  it("should calculate advance payment as 40% of final total", () => {
    const subtotal = 10000;
    const discount = calculateDiscount(subtotal, 5);
    const finalTotal = subtotal - discount;
    const advance = Math.floor(finalTotal * 0.4);
    expect(advance).toBe(3800);
  });

  it("should handle tier boundary at 49 items", () => {
    const tier49 = calculateTier(49);
    expect(tier49?.discount).toBe(5);
  });

  it("should handle tier boundary at 50 items", () => {
    const tier50 = calculateTier(50);
    expect(tier50?.discount).toBe(8);
  });

  it("should handle tier boundary at 99 items", () => {
    const tier99 = calculateTier(99);
    expect(tier99?.discount).toBe(8);
  });

  it("should handle tier boundary at 100 items", () => {
    const tier100 = calculateTier(100);
    expect(tier100?.discount).toBe(10);
  });
});
