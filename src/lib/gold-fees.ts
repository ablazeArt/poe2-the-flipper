import goldFeeData from "../data/gold-fees.json" with { type: "json" };

export const DEFAULT_GOLD_FEES: Record<string, number> = goldFeeData.fees;
export const DEFAULT_FALLBACK_GOLD_FEE: number =
  goldFeeData._meta.defaultFallbackGold;

export function getGoldFeePerUnit(
  currencyId: string,
  overrides?: Record<string, number>
): number {
  if (overrides && typeof overrides[currencyId] === "number" && overrides[currencyId] >= 0) {
    return overrides[currencyId];
  }
  if (typeof DEFAULT_GOLD_FEES[currencyId] === "number") {
    return DEFAULT_GOLD_FEES[currencyId];
  }
  return DEFAULT_FALLBACK_GOLD_FEE;
}

export function calculateLegGoldFee(
  targetCurrencyId: string,
  quantityReceived: number,
  overrides?: Record<string, number>
): { goldFee: number; goldPerUnit: number } {
  const goldPerUnit = getGoldFeePerUnit(targetCurrencyId, overrides);
  if (!Number.isFinite(quantityReceived) || quantityReceived <= 0) {
    return { goldFee: 0, goldPerUnit };
  }
  return {
    goldFee: Math.ceil(quantityReceived * goldPerUnit),
    goldPerUnit,
  };
}
