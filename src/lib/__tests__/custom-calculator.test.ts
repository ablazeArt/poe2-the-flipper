import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateCustomFlip, rateToFaustusPair } from "../custom-calculator.ts";

describe("Custom Flip Calculator", () => {
  it("calculates Exalted -> Chaos (1:28) -> Vaal (6:1) -> Exalted (5:1) accurately", () => {
    const result = calculateCustomFlip({
      startCurrencyId: "exalted",
      budget: 28,
      steps: [
        { id: "s1", toCurrencyId: "chaos", wantRatio: 1, haveRatio: 28 },
        { id: "s2", toCurrencyId: "vaal", wantRatio: 6, haveRatio: 1 },
        { id: "s3", toCurrencyId: "exalted", wantRatio: 5, haveRatio: 1 },
      ],
    });

    assert.equal(result.isClosedLoop, true);
    assert.equal(result.steps.length, 3);
    assert.ok(Math.abs(result.steps[0].outputQty - 1) < 1e-6);
    assert.equal(result.steps[0].goldFee, 160); // 1 chaos * 160 G
    assert.ok(Math.abs(result.steps[1].outputQty - 6) < 1e-6);
    assert.equal(result.steps[1].goldFee, 960); // 6 vaal * 160 G
    assert.ok(Math.abs(result.steps[2].outputQty - 30) < 1e-6);
    assert.equal(result.steps[2].goldFee, 3600); // 30 exalted * 120 G

    assert.equal(result.totalGold, 4720);
    assert.ok(result.netProfit !== null && Math.abs(result.netProfit - 2) < 1e-6);
    assert.ok(
      result.profitPer1kGold !== null &&
        Math.abs(result.profitPer1kGold - (2 / 4720) * 1000) < 1e-6
    );
  });

  it("handles open (non-loop) chains without crashing", () => {
    const result = calculateCustomFlip({
      startCurrencyId: "exalted",
      budget: 350,
      steps: [{ id: "s1", toCurrencyId: "divine", wantRatio: 1, haveRatio: 350 }],
    });

    assert.equal(result.isClosedLoop, false);
    assert.equal(result.endCurrencyId, "divine");
    assert.ok(Math.abs(result.endQty - 1) < 1e-6);
    assert.equal(result.totalGold, 800);
    assert.equal(result.netProfit, null);
    assert.equal(result.profitPer1kGold, null);
  });

  it("converts rates cleanly to Faustus want:have pairs", () => {
    assert.deepEqual(rateToFaustusPair(350), { wantRatio: 350, haveRatio: 1 });
    assert.deepEqual(rateToFaustusPair(1 / 28), { wantRatio: 1, haveRatio: 28 });
  });
});
