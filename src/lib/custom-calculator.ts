import { calculateLegGoldFee } from "./gold-fees.ts";
import type { ArbitrageRoute, MarketSnapshot } from "./types.ts";

export interface CustomStepInput {
  id: string;
  toCurrencyId: string;
  wantRatio: number;
  haveRatio: number;
}

export interface CustomStepResult {
  id: string;
  fromCurrencyId: string;
  toCurrencyId: string;
  inputQty: number;
  outputQty: number;
  wantRatio: number;
  haveRatio: number;
  effectiveRate: number;
  goldFee: number;
  goldPerUnit: number;
}

export interface CustomCalculationResult {
  startCurrencyId: string;
  endCurrencyId: string;
  isClosedLoop: boolean;
  budget: number;
  endQty: number;
  netProfit: number | null;
  roiPercent: number | null;
  totalGold: number;
  profitPer1kGold: number | null;
  steps: CustomStepResult[];
}

export function calculateCustomFlip(params: {
  startCurrencyId: string;
  budget: number;
  steps: CustomStepInput[];
  goldFeeOverrides?: Record<string, number>;
  currencyCategories?: Record<string, string | undefined>;
}): CustomCalculationResult {
  const { startCurrencyId, budget, steps, goldFeeOverrides, currencyCategories } =
    params;

  const safeBudget = Number.isFinite(budget) && budget > 0 ? budget : 0;
  let currentCurrencyId = startCurrencyId;
  let currentQty = safeBudget;
  let totalGold = 0;

  const computedSteps: CustomStepResult[] = [];

  for (const step of steps) {
    const validRatio =
      Number.isFinite(step.wantRatio) &&
      step.wantRatio > 0 &&
      Number.isFinite(step.haveRatio) &&
      step.haveRatio > 0;

    const effectiveRate = validRatio ? step.wantRatio / step.haveRatio : 0;
    const outputQty = currentQty > 0 && effectiveRate > 0 ? currentQty * effectiveRate : 0;
    const fee = calculateLegGoldFee(
      step.toCurrencyId,
      outputQty,
      goldFeeOverrides,
      currencyCategories?.[step.toCurrencyId]
    );

    computedSteps.push({
      id: step.id,
      fromCurrencyId: currentCurrencyId,
      toCurrencyId: step.toCurrencyId,
      inputQty: currentQty,
      outputQty,
      wantRatio: step.wantRatio,
      haveRatio: step.haveRatio,
      effectiveRate,
      goldFee: fee.goldFee,
      goldPerUnit: fee.goldPerUnit,
    });

    totalGold += fee.goldFee;
    currentCurrencyId = step.toCurrencyId;
    currentQty = outputQty;
  }

  const isClosedLoop =
    computedSteps.length > 0 && currentCurrencyId === startCurrencyId;
  const netProfit = isClosedLoop && safeBudget > 0 ? currentQty - safeBudget : null;
  const roiPercent =
    netProfit !== null && safeBudget > 0 ? (netProfit / safeBudget) * 100 : null;
  const profitPer1kGold =
    netProfit !== null && totalGold > 0 ? (netProfit / totalGold) * 1000 : null;

  return {
    startCurrencyId,
    endCurrencyId: currentCurrencyId,
    isClosedLoop,
    budget: safeBudget,
    endQty: currentQty,
    netProfit,
    roiPercent,
    totalGold,
    profitPer1kGold,
    steps: computedSteps,
  };
}

function roundRatio(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 1;
  if (v >= 100) return Math.round(v);
  if (v >= 10) return Number(v.toFixed(1));
  return Number(v.toFixed(2));
}

export function rateToFaustusPair(rate: number): {
  wantRatio: number;
  haveRatio: number;
} {
  if (!Number.isFinite(rate) || rate <= 0) {
    return { wantRatio: 1, haveRatio: 1 };
  }
  if (rate >= 1) {
    return { wantRatio: roundRatio(rate), haveRatio: 1 };
  }
  return { wantRatio: 1, haveRatio: roundRatio(1 / rate) };
}

export function routeToCustomDraft(route: ArbitrageRoute): {
  startCurrencyId: string;
  budget: number;
  steps: CustomStepInput[];
} {
  return {
    startCurrencyId: route.startCurrencyId,
    budget: route.budget,
    steps: route.legs.map((leg, idx) => {
      const pair = rateToFaustusPair(leg.effectiveRate);
      return {
        id: `step-${idx + 1}-${leg.toId}`,
        toCurrencyId: leg.toId,
        wantRatio: pair.wantRatio,
        haveRatio: pair.haveRatio,
      };
    }),
  };
}

export function lookupMarketRatio(
  snapshot: MarketSnapshot | null,
  fromId: string,
  toId: string
): { wantRatio: number; haveRatio: number } | null {
  if (!snapshot || !fromId || !toId || fromId === toId) return null;
  const direct = snapshot.edges.find(
    (e) => e.from === fromId && e.to === toId && e.source === "direct"
  );
  const edge =
    direct ?? snapshot.edges.find((e) => e.from === fromId && e.to === toId);
  if (edge && edge.rate > 0) {
    return rateToFaustusPair(edge.rate);
  }
  const fromC = snapshot.currencies[fromId];
  const toC = snapshot.currencies[toId];
  if (fromC?.primaryValue > 0 && toC?.primaryValue > 0) {
    return rateToFaustusPair(fromC.primaryValue / toC.primaryValue);
  }
  return null;
}
