import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyLiquidity, findArbitrageRoutes } from "../arbitrage.ts";
import { getGoldFeePerUnit } from "../gold-fees.ts";
import type { MarketSnapshot } from "../types.ts";

const mockSnapshot: MarketSnapshot = {
  league: "Conquerors of Wraeclast",
  category: "Currency",
  fetchedAt: "2026-12-13T16:00:00Z",
  primaryCurrency: "divine",
  secondaryCurrency: "chaos",
  exaltedPerPrimary: 400,
  exaltedPerDivine: 400,
  pairsFetchedCount: 6,
  currencies: {
    exalted: {
      id: "exalted",
      name: "Exalted Orb",
      detailsId: "exalted-orb",
      image: "",
      primaryValue: 0.0025,
      volumePrimaryValue: 500,
      maxVolumeCurrency: "divine",
      maxVolumeRate: 400,
      sparklineChange: 2.1,
    },
    chaos: {
      id: "chaos",
      name: "Chaos Orb",
      detailsId: "chaos-orb",
      image: "",
      primaryValue: 0.08,
      volumePrimaryValue: 1200,
      maxVolumeCurrency: "divine",
      maxVolumeRate: 12.5,
      sparklineChange: -1.0,
    },
    divine: {
      id: "divine",
      name: "Divine Orb",
      detailsId: "divine-orb",
      image: "",
      primaryValue: 1,
      volumePrimaryValue: 2000,
      maxVolumeCurrency: "chaos",
      maxVolumeRate: 0.08,
      sparklineChange: 0.5,
    },
  },
  edges: [
    // Profitable 3-hop cycle: exalted -> chaos -> divine -> exalted
    // 100 ex -> 3.3 chaos -> 0.2706 div -> 108.24 ex (+8.24 ex)
    { from: "exalted", to: "chaos", rate: 0.033, volumePrimaryValue: 150, source: "direct" },
    { from: "chaos", to: "divine", rate: 0.082, volumePrimaryValue: 500, source: "direct" },
    { from: "divine", to: "exalted", rate: 400, volumePrimaryValue: 220, source: "direct" },
    // Reverse edges
    { from: "exalted", to: "divine", rate: 0.0025, volumePrimaryValue: 200, source: "direct" },
    { from: "divine", to: "chaos", rate: 12.0, volumePrimaryValue: 400, source: "direct" },
    { from: "chaos", to: "exalted", rate: 30.0, volumePrimaryValue: 120, source: "direct" },
  ],
};

describe("Arbitrage Engine (2-Hop & 3-Hop)", () => {
  it("finds profitable 3-hop loops and computes Profit per 1k Gold accurately", () => {
    const routes = findArbitrageRoutes(mockSnapshot, {
      startCurrencyId: "exalted",
      budget: 100,
      hopMode: "3-hop",
      slippagePercent: 0,
      minBottleneckVolume: 0,
      includeNegative: false,
    });

    assert.equal(routes.length, 1);
    const route = routes[0];
    assert.equal(route.hopCount, 3);
    assert.deepEqual(route.path, ["exalted", "chaos", "divine", "exalted"]);
    assert.ok(Math.abs(route.endQty - 108.24) < 0.001);
    assert.ok(Math.abs(route.netProfit - 8.24) < 0.001);
    assert.ok(route.totalGold > 0);
    assert.ok(route.profitPer1kGold > 0);
    assert.equal(route.bottleneckVolume, 150);
    assert.equal(route.liquidityTier, "High");
  });

  it("finds 2-hop direct flip routes (A -> B -> A) with target spread", () => {
    const routes = findArbitrageRoutes(mockSnapshot, {
      startCurrencyId: "exalted",
      budget: 100,
      hopMode: "2-hop",
      targetSpreadPercent: 2,
      slippagePercent: 0,
      includeNegative: false,
    });

    // exalted -> divine -> exalted: 100 * 0.0025 * 400 * 1.02 = 102 (+2 ex)
    assert.ok(routes.length >= 1);
    const divFlip = routes.find((r) => r.id === "2h:exalted->divine->exalted");
    assert.ok(divFlip);
    assert.equal(divFlip.hopCount, 2);
    assert.equal(divFlip.legs.length, 2);
    assert.ok(Math.abs(divFlip.netProfit - 2) < 0.001);
    assert.equal(divFlip.bottleneckVolume, 200);
  });

  it("combines 2-hop and 3-hop routes when hopMode is 'all'", () => {
    const routes = findArbitrageRoutes(mockSnapshot, {
      startCurrencyId: "exalted",
      budget: 100,
      hopMode: "all",
      targetSpreadPercent: 2,
      includeNegative: false,
    });

    assert.ok(routes.some((r) => r.hopCount === 2));
    assert.ok(routes.some((r) => r.hopCount === 3));
  });

  it("applies slippage per leg and filters out routes that become unprofitable", () => {
    const routes = findArbitrageRoutes(mockSnapshot, {
      startCurrencyId: "exalted",
      budget: 100,
      hopMode: "3-hop",
      slippagePercent: 3,
      includeNegative: false,
    });
    assert.equal(routes.length, 0);
  });

  it("respects custom gold fee overrides", () => {
    const normal = findArbitrageRoutes(mockSnapshot, {
      startCurrencyId: "exalted",
      budget: 100,
      hopMode: "3-hop",
    })[0];

    const custom = findArbitrageRoutes(mockSnapshot, {
      startCurrencyId: "exalted",
      budget: 100,
      hopMode: "3-hop",
      goldFeeOverrides: { chaos: 1000, divine: 5000, exalted: 500 },
    })[0];

    assert.ok(custom.totalGold > normal.totalGold);
    assert.ok(custom.profitPer1kGold < normal.profitPer1kGold);
  });

  it("classifies liquidity tiers correctly", () => {
    assert.equal(classifyLiquidity(150), "High");
    assert.equal(classifyLiquidity(50), "Medium");
    assert.equal(classifyLiquidity(5), "Low");
  });

  it("uses accurate PoE2DB in-game gold fees per received unit", () => {
    assert.equal(getGoldFeePerUnit("exalted"), 120);
    assert.equal(getGoldFeePerUnit("chaos"), 160);
    assert.equal(getGoldFeePerUnit("divine"), 800);
    assert.equal(getGoldFeePerUnit("annul"), 1000);
    assert.equal(getGoldFeePerUnit("perfect-chaos-orb"), 1500);
    assert.equal(getGoldFeePerUnit("hinekoras-lock"), 6000);
    assert.equal(getGoldFeePerUnit("mirror"), 25000);
  });
});
