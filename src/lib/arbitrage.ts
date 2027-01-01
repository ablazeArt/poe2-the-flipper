import { calculateLegGoldFee } from "./gold-fees.ts";
import type {
  ArbitrageLeg,
  ArbitrageParams,
  ArbitrageRoute,
  ExchangeEdge,
  LiquidityTier,
  MarketSnapshot,
} from "./types.ts";

export function classifyLiquidity(bottleneckVolume: number): LiquidityTier {
  if (bottleneckVolume >= 100) return "High";
  if (bottleneckVolume >= 20) return "Medium";
  return "Low";
}

export function findArbitrageRoutes(
  snapshot: MarketSnapshot,
  params: ArbitrageParams
): ArbitrageRoute[] {
  const {
    startCurrencyId,
    budget,
    hopMode = "all",
    targetSpreadPercent = 0,
    slippagePercent = 0,
    minBottleneckVolume = 0,
    includeNegative = false,
    goldFeeOverrides,
  } = params;

  if (!Number.isFinite(budget) || budget <= 0) {
    return [];
  }

  const startCurrency = snapshot.currencies[startCurrencyId];
  if (!startCurrency) {
    return [];
  }

  // Build adjacency map: fromId -> Map<toId, ExchangeEdge>
  const adjacency = new Map<string, Map<string, ExchangeEdge>>();
  for (const edge of snapshot.edges) {
    if (
      !Number.isFinite(edge.rate) ||
      edge.rate <= 0 ||
      !Number.isFinite(edge.volumePrimaryValue) ||
      edge.volumePrimaryValue <= 0 ||
      edge.from === edge.to
    ) {
      continue;
    }
    let neighbors = adjacency.get(edge.from);
    if (!neighbors) {
      neighbors = new Map();
      adjacency.set(edge.from, neighbors);
    }
    // Prefer direct edge over inferred edge if both exist
    const existing = neighbors.get(edge.to);
    if (!existing || (existing.source === "inferred" && edge.source === "direct")) {
      neighbors.set(edge.to, edge);
    }
  }

  const firstHops = adjacency.get(startCurrencyId);
  if (!firstHops) {
    return [];
  }

  const slippageFactor = Math.max(0, 1 - slippagePercent / 100);
  const spreadFactor = 1 + Math.max(0, targetSpreadPercent) / 100;
  const exaltedPerPrimary =
    snapshot.exaltedPerPrimary > 0 ? snapshot.exaltedPerPrimary : 1;
  const routes: ArbitrageRoute[] = [];

  const includeTwoHop = hopMode === "all" || hopMode === "2-hop";
  const includeThreeHop = hopMode === "all" || hopMode === "3-hop";

  for (const [bId, edgeAB] of firstHops.entries()) {
    if (bId === startCurrencyId) continue;
    const bCurrency = snapshot.currencies[bId];
    if (!bCurrency) continue;

    const secondHops = adjacency.get(bId);
    if (!secondHops) continue;

    // 2-Hop Flip: A -> B -> A
    if (includeTwoHop) {
      const edgeBA = secondHops.get(startCurrencyId);
      if (edgeBA) {
        const bottleneckVolume = Math.min(
          edgeAB.volumePrimaryValue,
          edgeBA.volumePrimaryValue
        );
        if (bottleneckVolume >= minBottleneckVolume) {
          const effectiveRate1 = edgeAB.rate * slippageFactor;
          const qtyB = budget * effectiveRate1;
          const fee1 = calculateLegGoldFee(
            bId,
            qtyB,
            goldFeeOverrides,
            bCurrency.category
          );

          const effectiveRate2 = edgeBA.rate * spreadFactor * slippageFactor;
          const endQty = qtyB * effectiveRate2;
          const fee2 = calculateLegGoldFee(
            startCurrencyId,
            endQty,
            goldFeeOverrides,
            startCurrency.category
          );

          const netProfit = endQty - budget;
          if (includeNegative || netProfit > 0) {
            const totalGold = fee1.goldFee + fee2.goldFee;
            const roiPercent = (netProfit / budget) * 100;
            const netProfitPrimary = netProfit * startCurrency.primaryValue;
            const netProfitExalt = netProfitPrimary * exaltedPerPrimary;
            const profitPer1kGold =
              totalGold > 0 ? (netProfit / totalGold) * 1000 : 0;
            const profitExaltPer1kGold =
              totalGold > 0 ? (netProfitExalt / totalGold) * 1000 : 0;

            const leg1: ArbitrageLeg = {
              fromId: startCurrencyId,
              toId: bId,
              fromName: startCurrency.name,
              toName: bCurrency.name,
              fromImage: startCurrency.image,
              toImage: bCurrency.image,
              inputQty: budget,
              outputQty: qtyB,
              rate: edgeAB.rate,
              effectiveRate: effectiveRate1,
              goldFee: fee1.goldFee,
              goldPerUnit: fee1.goldPerUnit,
              volumePrimaryValue: edgeAB.volumePrimaryValue,
              edgeSource: edgeAB.source,
            };

            const leg2: ArbitrageLeg = {
              fromId: bId,
              toId: startCurrencyId,
              fromName: bCurrency.name,
              toName: startCurrency.name,
              fromImage: bCurrency.image,
              toImage: startCurrency.image,
              inputQty: qtyB,
              outputQty: endQty,
              rate: edgeBA.rate,
              effectiveRate: effectiveRate2,
              goldFee: fee2.goldFee,
              goldPerUnit: fee2.goldPerUnit,
              volumePrimaryValue: edgeBA.volumePrimaryValue,
              edgeSource: edgeBA.source,
            };

            routes.push({
              id: `2h:${startCurrencyId}->${bId}->${startCurrencyId}`,
              hopCount: 2,
              path: [startCurrencyId, bId, startCurrencyId],
              startCurrencyId,
              startCurrencyName: startCurrency.name,
              budget,
              endQty,
              netProfit,
              netProfitExalt,
              netProfitPrimary,
              roiPercent,
              totalGold,
              profitPer1kGold,
              profitExaltPer1kGold,
              bottleneckVolume,
              liquidityTier: classifyLiquidity(bottleneckVolume),
              legs: [leg1, leg2],
            });
          }
        }
      }
    }

    // 3-Hop Triangular Arbitrage: A -> B -> C -> A
    if (includeThreeHop) {
      for (const [cId, edgeBC] of secondHops.entries()) {
        if (cId === startCurrencyId || cId === bId) continue;
        const thirdHops = adjacency.get(cId);
        if (!thirdHops) continue;

        const edgeCA = thirdHops.get(startCurrencyId);
        if (!edgeCA) continue;

        const bottleneckVolume = Math.min(
          edgeAB.volumePrimaryValue,
          edgeBC.volumePrimaryValue,
          edgeCA.volumePrimaryValue
        );

        if (bottleneckVolume < minBottleneckVolume) {
          continue;
        }

        const cCurrency = snapshot.currencies[cId];
        if (!cCurrency) continue;

        const effectiveRate1 = edgeAB.rate * slippageFactor;
        const qtyB = budget * effectiveRate1;
        const fee1 = calculateLegGoldFee(
          bId,
          qtyB,
          goldFeeOverrides,
          bCurrency.category
        );

        const effectiveRate2 = edgeBC.rate * slippageFactor;
        const qtyC = qtyB * effectiveRate2;
        const fee2 = calculateLegGoldFee(
          cId,
          qtyC,
          goldFeeOverrides,
          cCurrency.category
        );

        const effectiveRate3 = edgeCA.rate * slippageFactor;
        const endQty = qtyC * effectiveRate3;
        const fee3 = calculateLegGoldFee(
          startCurrencyId,
          endQty,
          goldFeeOverrides,
          startCurrency.category
        );

        const netProfit = endQty - budget;
        if (!includeNegative && netProfit <= 0) {
          continue;
        }

        const totalGold = fee1.goldFee + fee2.goldFee + fee3.goldFee;
        const roiPercent = (netProfit / budget) * 100;
        const netProfitPrimary = netProfit * startCurrency.primaryValue;
        const netProfitExalt = netProfitPrimary * exaltedPerPrimary;

        const profitPer1kGold =
          totalGold > 0 ? (netProfit / totalGold) * 1000 : 0;
        const profitExaltPer1kGold =
          totalGold > 0 ? (netProfitExalt / totalGold) * 1000 : 0;

        const leg1: ArbitrageLeg = {
          fromId: startCurrencyId,
          toId: bId,
          fromName: startCurrency.name,
          toName: bCurrency.name,
          fromImage: startCurrency.image,
          toImage: bCurrency.image,
          inputQty: budget,
          outputQty: qtyB,
          rate: edgeAB.rate,
          effectiveRate: effectiveRate1,
          goldFee: fee1.goldFee,
          goldPerUnit: fee1.goldPerUnit,
          volumePrimaryValue: edgeAB.volumePrimaryValue,
          edgeSource: edgeAB.source,
        };

        const leg2: ArbitrageLeg = {
          fromId: bId,
          toId: cId,
          fromName: bCurrency.name,
          toName: cCurrency.name,
          fromImage: bCurrency.image,
          toImage: cCurrency.image,
          inputQty: qtyB,
          outputQty: qtyC,
          rate: edgeBC.rate,
          effectiveRate: effectiveRate2,
          goldFee: fee2.goldFee,
          goldPerUnit: fee2.goldPerUnit,
          volumePrimaryValue: edgeBC.volumePrimaryValue,
          edgeSource: edgeBC.source,
        };

        const leg3: ArbitrageLeg = {
          fromId: cId,
          toId: startCurrencyId,
          fromName: cCurrency.name,
          toName: startCurrency.name,
          fromImage: cCurrency.image,
          toImage: startCurrency.image,
          inputQty: qtyC,
          outputQty: endQty,
          rate: edgeCA.rate,
          effectiveRate: effectiveRate3,
          goldFee: fee3.goldFee,
          goldPerUnit: fee3.goldPerUnit,
          volumePrimaryValue: edgeCA.volumePrimaryValue,
          edgeSource: edgeCA.source,
        };

        routes.push({
          id: `3h:${startCurrencyId}->${bId}->${cId}->${startCurrencyId}`,
          hopCount: 3,
          path: [startCurrencyId, bId, cId, startCurrencyId],
          startCurrencyId,
          startCurrencyName: startCurrency.name,
          budget,
          endQty,
          netProfit,
          netProfitExalt,
          netProfitPrimary,
          roiPercent,
          totalGold,
          profitPer1kGold,
          profitExaltPer1kGold,
          bottleneckVolume,
          liquidityTier: classifyLiquidity(bottleneckVolume),
          legs: [leg1, leg2, leg3],
        });
      }
    }
  }

  // Default sort: Profit per 1k Gold descending
  routes.sort((a, b) => b.profitPer1kGold - a.profitPer1kGold);
  return routes;
}

export const findTriangularArbitrageRoutes = findArbitrageRoutes;
