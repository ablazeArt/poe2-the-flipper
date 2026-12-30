"use client";

import { useMemo } from "react";
import {
  calculateCustomFlip,
  lookupMarketRatio,
  type CustomStepInput,
} from "@/lib/custom-calculator";
import type { Copy } from "@/lib/i18n";
import type { CurrencyItem, MarketSnapshot } from "@/lib/types";
import { CurrencyBadge } from "./CurrencyBadge";

export interface CustomDraftState {
  startCurrencyId: string;
  budgetInput: string;
  steps: CustomStepInput[];
  fromScanner: boolean;
}

interface CustomCalculatorProps {
  draft: CustomDraftState;
  onChangeDraft: (next: CustomDraftState) => void;
  currencies: CurrencyItem[];
  snapshot: MarketSnapshot | null;
  goldOverrides: Record<string, number>;
  t: Copy;
}

const FALLBACK_CURRENCIES: CurrencyItem[] = [
  { id: "exalted", name: "Exalted Orb", detailsId: "exalted-orb", image: "", primaryValue: 0, volumePrimaryValue: 0, maxVolumeCurrency: "", maxVolumeRate: 0, sparklineChange: null },
  { id: "chaos", name: "Chaos Orb", detailsId: "chaos-orb", image: "", primaryValue: 0, volumePrimaryValue: 0, maxVolumeCurrency: "", maxVolumeRate: 0, sparklineChange: null },
  { id: "divine", name: "Divine Orb", detailsId: "divine-orb", image: "", primaryValue: 0, volumePrimaryValue: 0, maxVolumeCurrency: "", maxVolumeRate: 0, sparklineChange: null },
  { id: "vaal", name: "Vaal Orb", detailsId: "vaal-orb", image: "", primaryValue: 0, volumePrimaryValue: 0, maxVolumeCurrency: "", maxVolumeRate: 0, sparklineChange: null },
  { id: "alch", name: "Orb of Alchemy", detailsId: "orb-of-alchemy", image: "", primaryValue: 0, volumePrimaryValue: 0, maxVolumeCurrency: "", maxVolumeRate: 0, sparklineChange: null },
  { id: "annul", name: "Orb of Annulment", detailsId: "orb-of-annulment", image: "", primaryValue: 0, volumePrimaryValue: 0, maxVolumeCurrency: "", maxVolumeRate: 0, sparklineChange: null },
  { id: "regal", name: "Regal Orb", detailsId: "regal-orb", image: "", primaryValue: 0, volumePrimaryValue: 0, maxVolumeCurrency: "", maxVolumeRate: 0, sparklineChange: null },
];

function formatNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return value.toLocaleString("en-US", {
      maximumFractionDigits: Math.min(maxDecimals, 1),
    });
  }
  if (abs > 0 && abs < 0.01) {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function formatGold(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return Math.round(value).toLocaleString("en-US");
}

export function createDefaultCustomDraft(): CustomDraftState {
  return {
    startCurrencyId: "exalted",
    budgetInput: "28",
    steps: [
      { id: "step-1", toCurrencyId: "chaos", wantRatio: 1, haveRatio: 28 },
      { id: "step-2", toCurrencyId: "vaal", wantRatio: 6, haveRatio: 1 },
      { id: "step-3", toCurrencyId: "exalted", wantRatio: 5, haveRatio: 1 },
    ],
    fromScanner: false,
  };
}

export function CustomCalculator({
  draft,
  onChangeDraft,
  currencies,
  snapshot,
  goldOverrides,
  t,
}: CustomCalculatorProps) {
  const currencyList = currencies.length > 0 ? currencies : FALLBACK_CURRENCIES;

  const currencyMap = useMemo(() => {
    const map = new Map<string, CurrencyItem>();
    for (const c of currencyList) {
      map.set(c.id, c);
    }
    return map;
  }, [currencyList]);

  const budget = useMemo(() => {
    const parsed = Number(draft.budgetInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [draft.budgetInput]);

  const result = useMemo(
    () =>
      calculateCustomFlip({
        startCurrencyId: draft.startCurrencyId,
        budget,
        steps: draft.steps,
        goldFeeOverrides: goldOverrides,
      }),
    [draft.startCurrencyId, budget, draft.steps, goldOverrides]
  );

  const getCurrencyInfo = (id: string) => {
    const found = currencyMap.get(id);
    return {
      id,
      name: found?.name ?? id,
      shortName: (found?.name ?? id).replace(/\s+Orb$/i, ""),
      image: found?.image ?? "",
    };
  };

  const startInfo = getCurrencyInfo(draft.startCurrencyId);
  const endInfo = getCurrencyInfo(result.endCurrencyId);
  const isProfit = result.netProfit !== null && result.netProfit > 0;

  const handleUpdateStep = (
    index: number,
    patch: Partial<CustomStepInput>
  ) => {
    const nextSteps = draft.steps.map((step, i) =>
      i === index ? { ...step, ...patch } : step
    );
    onChangeDraft({ ...draft, steps: nextSteps, fromScanner: false });
  };

  const handleAddStep = (targetCurrencyId?: string) => {
    if (draft.steps.length >= 5) return;
    const prevCurrencyId =
      draft.steps.length > 0
        ? draft.steps[draft.steps.length - 1].toCurrencyId
        : draft.startCurrencyId;
    const nextTarget =
      targetCurrencyId ??
      (prevCurrencyId !== draft.startCurrencyId
        ? draft.startCurrencyId
        : currencyList.find((c) => c.id !== prevCurrencyId)?.id ?? "chaos");

    const marketPair = lookupMarketRatio(snapshot, prevCurrencyId, nextTarget);
    const nextSteps: CustomStepInput[] = [
      ...draft.steps,
      {
        id: `step-${Date.now()}-${draft.steps.length + 1}`,
        toCurrencyId: nextTarget,
        wantRatio: marketPair?.wantRatio ?? 1,
        haveRatio: marketPair?.haveRatio ?? 1,
      },
    ];
    onChangeDraft({ ...draft, steps: nextSteps, fromScanner: false });
  };

  const handleRemoveStep = (index: number) => {
    if (draft.steps.length <= 1) return;
    const nextSteps = draft.steps.filter((_, i) => i !== index);
    onChangeDraft({ ...draft, steps: nextSteps, fromScanner: false });
  };

  const handleFillAllMarketRates = () => {
    if (!snapshot) return;
    let prevId = draft.startCurrencyId;
    const nextSteps = draft.steps.map((step) => {
      const pair = lookupMarketRatio(snapshot, prevId, step.toCurrencyId);
      prevId = step.toCurrencyId;
      if (!pair) return step;
      return {
        ...step,
        wantRatio: pair.wantRatio,
        haveRatio: pair.haveRatio,
      };
    });
    onChangeDraft({ ...draft, steps: nextSteps, fromScanner: false });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Top Setup Bar */}
      <section className="rounded-md border border-[#2A241E] bg-[#171512] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-semibold tracking-wide text-[#ECE6DA]">
                {t.customTitle}
              </h2>
              {draft.fromScanner && (
                <span className="rounded bg-[#2A2319] px-2 py-0.5 text-[11px] font-medium text-[#E5B85C]">
                  {t.customLoadedFromScanner}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#B8AE9E]">{t.customSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeDraft(createDefaultCustomDraft())}
              className="h-11 rounded border border-[#352E27] bg-[#1B1814] px-3 text-xs font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
            >
              {t.customLoadExample}
            </button>
            <button
              type="button"
              disabled={!snapshot}
              onClick={handleFillAllMarketRates}
              className="h-11 rounded border border-[#352E27] bg-[#1B1814] px-3 text-xs font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C] disabled:opacity-45"
            >
              {t.customFillMarket}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#24201B] pt-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="custom-start-currency"
              className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
            >
              {t.startCurrencyLabel}
            </label>
            <select
              id="custom-start-currency"
              value={draft.startCurrencyId}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  startCurrencyId: e.target.value,
                  fromScanner: false,
                })
              }
              className="h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 py-2 text-sm leading-normal text-[#ECE6DA] transition-colors hover:border-[#55493C]"
            >
              {currencyList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="custom-budget-input"
              className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
            >
              {t.budgetLabel(startInfo.shortName)}
            </label>
            <input
              id="custom-budget-input"
              type="number"
              min={0.01}
              step="any"
              value={draft.budgetInput}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  budgetInput: e.target.value,
                  fromScanner: false,
                })
              }
              placeholder={t.budgetPlaceholder}
              className="font-mono-num h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 text-sm text-[#ECE6DA] placeholder:text-[#8E8475] focus:border-[#D4A44C]"
            />
          </div>
        </div>
      </section>

      {/* Live Result Summary Strip */}
      <section
        aria-live="polite"
        className="rounded-md border border-[#4A3B22] bg-[#1C1812] px-4 py-4 sm:px-5"
      >
        {result.isClosedLoop && result.netProfit !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-[#B8AE9E]">{t.summaryStart}:</span>
              <strong className="font-mono-num text-[#ECE6DA]">
                {formatNumber(result.budget, 2)} {startInfo.shortName}
              </strong>
              <span aria-hidden="true" className="text-[#A59B8C]">
                →
              </span>
              <span className="text-[#B8AE9E]">{t.summaryEnd}:</span>
              <strong className="font-mono-num text-[#ECE6DA]">
                {formatNumber(result.endQty, 2)} {endInfo.shortName}
              </strong>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div className="text-right">
                <div className="text-[11px] text-[#B8AE9E]">
                  {t.colProfitPer1kGold}
                </div>
                <div
                  className={`font-mono-num text-lg font-bold ${
                    isProfit ? "text-[#E5B85C]" : "text-[#F87171]"
                  }`}
                >
                  {isProfit ? "+" : ""}
                  {formatNumber(result.profitPer1kGold ?? 0, 3)}{" "}
                  <span className="text-xs font-normal text-[#B8AE9E]">
                    {startInfo.shortName}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-[#B8AE9E]">
                  {t.colNetProfit}
                </div>
                <div
                  className={`font-mono-num text-lg font-semibold ${
                    isProfit ? "text-[#4ADE80]" : "text-[#F87171]"
                  }`}
                >
                  {isProfit ? "+" : ""}
                  {formatNumber(result.netProfit, 2)} {startInfo.shortName}{" "}
                  <span className="text-xs font-normal text-[#B8AE9E]">
                    ({isProfit ? "+" : ""}
                    {(result.roiPercent ?? 0).toFixed(2)}%)
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-[#B8AE9E]">
                  {t.colTotalGold}
                </div>
                <div className="font-mono-num text-base font-semibold text-[#ECE6DA]">
                  {formatGold(result.totalGold)} G
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-[#B8AE9E]">{t.summaryStart}:</span>
                <strong className="font-mono-num text-[#ECE6DA]">
                  {formatNumber(result.budget, 2)} {startInfo.shortName}
                </strong>
                <span aria-hidden="true" className="text-[#A59B8C]">
                  →
                </span>
                <span className="text-[#B8AE9E]">{t.summaryEnd}:</span>
                <strong className="font-mono-num text-[#ECE6DA]">
                  {formatNumber(result.endQty, 2)} {endInfo.shortName}
                </strong>
                <span className="ml-2 font-mono-num text-xs text-[#E5B85C]">
                  ({t.colTotalGold}: {formatGold(result.totalGold)} G)
                </span>
              </div>
              <p className="mt-1 text-xs text-[#B8AE9E]">
                {t.customOpenChainNote}
              </p>
            </div>

            {draft.steps.length < 5 && (
              <button
                type="button"
                onClick={() => handleAddStep(draft.startCurrencyId)}
                className="h-11 rounded bg-[#D4A44C] px-4 text-xs font-semibold text-[#12100D] transition-colors hover:bg-[#E5B85C]"
              >
                {t.customCloseLoop(startInfo.shortName)}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Editable Faustus Step Cards */}
      <section className="flex flex-col gap-3">
        {result.steps.map((stepResult, idx) => {
          const stepInput = draft.steps[idx];
          const wantInfo = getCurrencyInfo(stepResult.toCurrencyId);
          const haveInfo = getCurrencyInfo(stepResult.fromCurrencyId);
          const marketPair = lookupMarketRatio(
            snapshot,
            stepResult.fromCurrencyId,
            stepResult.toCurrencyId
          );

          return (
            <div
              key={stepResult.id}
              className="rounded-md border border-[#2C2620] bg-[#171512] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26211C] pb-2.5">
                <span className="text-xs font-semibold text-[#E5B85C]">
                  {t.legTitle(idx, wantInfo.shortName)}
                </span>
                <div className="flex items-center gap-2">
                  {marketPair && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateStep(idx, {
                          wantRatio: marketPair.wantRatio,
                          haveRatio: marketPair.haveRatio,
                        })
                      }
                      className="min-h-[32px] rounded border border-[#352E27] bg-[#12100E] px-2.5 text-[11px] font-medium text-[#B8AE9E] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
                    >
                      {t.customUseMarketRate} ({marketPair.wantRatio} :{" "}
                      {marketPair.haveRatio})
                    </button>
                  )}
                  {draft.steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStep(idx)}
                      className="min-h-[32px] rounded border border-[#3A2424] bg-[#1B1212] px-2.5 text-[11px] font-medium text-[#FCA5A5] transition-colors hover:border-[#EF4444]"
                    >
                      {t.customRemoveStep}
                    </button>
                  )}
                </div>
              </div>

              {/* Faustus 3-column bar: I WANT | Editable Ratio | I HAVE */}
              <div className="mt-3 grid grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
                {/* Left: I WANT (Receive) */}
                <div className="rounded border border-[#2D3823] bg-[#141A12] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`custom-step-to-${idx}`}
                      className="text-[11px] font-semibold text-[#A3C977]"
                    >
                      {t.legWantHeader}
                    </label>
                    <span className="font-mono-num text-sm font-semibold text-[#ECE6DA]">
                      {formatNumber(stepResult.outputQty, 2)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <select
                      id={`custom-step-to-${idx}`}
                      value={stepInput.toCurrencyId}
                      onChange={(e) => {
                        const nextTo = e.target.value;
                        const autoPair = lookupMarketRatio(
                          snapshot,
                          stepResult.fromCurrencyId,
                          nextTo
                        );
                        handleUpdateStep(idx, {
                          toCurrencyId: nextTo,
                          ...(autoPair ? autoPair : {}),
                        });
                      }}
                      className="h-10 w-full rounded border border-[#35442A] bg-[#0E130D] px-2.5 py-1.5 text-sm leading-normal text-[#ECE6DA]"
                    >
                      {currencyList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Center: Editable Faustus Ratio (Want : Have) */}
                <div className="flex flex-col items-center justify-center rounded border border-[#352E27] bg-[#110F0D] px-4 py-2.5">
                  <span className="text-[10px] font-medium text-[#B8AE9E]">
                    {t.legRatioHeader}
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="number"
                      min={0.0001}
                      step="any"
                      aria-label={t.customWantInputAria(idx + 1)}
                      value={stepInput.wantRatio}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        handleUpdateStep(idx, {
                          wantRatio: Number.isFinite(val) ? val : 0,
                        });
                      }}
                      className="font-mono-num h-10 w-20 rounded border border-[#3C342B] bg-[#191613] px-2 text-center text-sm font-bold text-[#E5B85C] focus:border-[#D4A44C]"
                    />
                    <span
                      aria-hidden="true"
                      className="font-mono-num text-base font-bold text-[#B8AE9E]"
                    >
                      :
                    </span>
                    <input
                      type="number"
                      min={0.0001}
                      step="any"
                      aria-label={t.customHaveInputAria(idx + 1)}
                      value={stepInput.haveRatio}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        handleUpdateStep(idx, {
                          haveRatio: Number.isFinite(val) ? val : 0,
                        });
                      }}
                      className="font-mono-num h-10 w-20 rounded border border-[#3C342B] bg-[#191613] px-2 text-center text-sm font-bold text-[#E5B85C] focus:border-[#D4A44C]"
                    />
                  </div>
                  <span className="font-mono-num mt-1 text-[11px] text-[#A59B8C]">
                    {stepInput.wantRatio} {wantInfo.shortName} ={" "}
                    {stepInput.haveRatio} {haveInfo.shortName}
                  </span>
                </div>

                {/* Right: I HAVE (Pay - chained from previous step) */}
                <div className="rounded border border-[#3C3021] bg-[#1B1611] px-3 py-2.5">
                  <div className="text-[11px] font-semibold text-[#D9A75A]">
                    {t.legHaveHeader}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-sm font-semibold text-[#ECE6DA]">
                      {formatNumber(stepResult.inputQty, 2)}
                    </span>
                    <CurrencyBadge
                      id={haveInfo.id}
                      name={haveInfo.name}
                      image={haveInfo.image}
                      compact
                    />
                  </div>
                </div>
              </div>

              {/* Step Gold Fee */}
              <div className="mt-3 flex items-center justify-between border-t border-[#24201B] pt-2 text-xs">
                <span className="text-[#B8AE9E]">
                  {t.legGoldCost(stepResult.goldPerUnit)}
                </span>
                <span className="font-mono-num font-semibold text-[#E5B85C]">
                  {formatGold(stepResult.goldFee)} G
                </span>
              </div>
            </div>
          );
        })}

        {draft.steps.length < 5 && (
          <div>
            <button
              type="button"
              onClick={() => handleAddStep()}
              className="h-11 rounded border border-dashed border-[#4A4137] bg-[#141210] px-4 text-xs font-semibold text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
            >
              {t.customAddStep}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
