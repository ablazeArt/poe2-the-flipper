"use client";

import { Fragment, useMemo } from "react";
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

function CurrencyIcon({
  id,
  name,
  image,
}: {
  id: string;
  name: string;
  image?: string;
}) {
  const shortLabel = name.replace(/\s+Orb$/i, "");
  const initials = (shortLabel || id).slice(0, 2).toUpperCase();
  const proxiedSrc =
    image && image.startsWith("https://")
      ? `/api/icon?url=${encodeURIComponent(image)}`
      : image;

  if (!proxiedSrc) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#2A241E] border border-[#3E352B] text-[10px] font-semibold text-[#D4A44C]"
      >
        {initials}
      </span>
    );
  }

  return (
    <img
      src={proxiedSrc}
      alt=""
      aria-hidden="true"
      width={20}
      height={20}
      className="h-5 w-5 shrink-0 object-contain"
    />
  );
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

  const currencyCategories = useMemo(() => {
    const map: Record<string, string | undefined> = {};
    for (const c of currencyList) {
      map[c.id] = c.category;
    }
    return map;
  }, [currencyList]);

  const result = useMemo(
    () =>
      calculateCustomFlip({
        startCurrencyId: draft.startCurrencyId,
        budget,
        steps: draft.steps,
        goldFeeOverrides: goldOverrides,
        currencyCategories,
      }),
    [draft.startCurrencyId, budget, draft.steps, goldOverrides, currencyCategories]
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

  const handleScaleBudget = (factor: number) => {
    const base = budget > 0 ? budget : 1;
    const next = Number((base * factor).toFixed(4));
    onChangeDraft({ ...draft, budgetInput: String(next), fromScanner: false });
  };

  const pathIds = [
    draft.startCurrencyId,
    ...draft.steps.map((s) => s.toCurrencyId),
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* LEFT COLUMN: Clean Left-to-Right Order Builder */}
      <div className="flex min-w-0 flex-col gap-4">
        {/* Starting Capital Bar */}
        <section className="rounded-md border border-[#2A241E] bg-[#171512] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold tracking-wide text-[#ECE6DA]">
                {t.customStartWith}
              </h2>
              {draft.fromScanner && (
                <span className="rounded bg-[#2A2319] px-2 py-0.5 text-[11px] font-medium text-[#E5B85C]">
                  {t.customLoadedFromScanner}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeDraft(createDefaultCustomDraft())}
                className="min-h-[36px] rounded border border-[#352E27] bg-[#12100E] px-2.5 text-xs font-medium text-[#B8AE9E] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
              >
                {t.customLoadExample}
              </button>
              <button
                type="button"
                disabled={!snapshot}
                onClick={handleFillAllMarketRates}
                className="min-h-[36px] rounded border border-[#352E27] bg-[#12100E] px-2.5 text-xs font-medium text-[#B8AE9E] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C] disabled:opacity-45"
              >
                {t.customFillMarket}
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-end gap-3">
            {/* Budget Amount */}
            <div className="w-36 sm:w-44">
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
                className="font-mono-num no-spinner h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 text-base font-semibold text-[#ECE6DA] placeholder:text-[#8E8475] focus:border-[#D4A44C]"
              />
            </div>

            {/* Start Currency */}
            <div className="min-w-[180px] flex-1">
              <label
                htmlFor="custom-start-currency"
                className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
              >
                {t.startCurrencyLabel}
              </label>
              <div className="flex items-center gap-2 rounded border border-[#352E27] bg-[#0E0D0B] pl-3 transition-colors focus-within:border-[#D4A44C]">
                <CurrencyIcon
                  id={startInfo.id}
                  name={startInfo.name}
                  image={startInfo.image}
                />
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
                  className="w-full bg-transparent py-2.5 pr-3 text-sm leading-normal text-[#ECE6DA] focus:outline-none"
                >
                  {currencyList.map((c) => (
                    <option
                      key={c.id}
                      value={c.id}
                      className="bg-[#141210] text-[#ECE6DA]"
                    >
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Scale Multiplier */}
            <div>
              <div className="mb-1.5 text-xs font-medium text-[#B8AE9E]">
                {t.customScaleLabel}
              </div>
              <div className="flex items-center gap-1">
                {[0.5, 2, 5, 10].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => handleScaleBudget(mult)}
                    className="font-mono-num h-11 rounded border border-[#352E27] bg-[#12100E] px-2.5 text-xs font-medium text-[#B8AE9E] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
                  >
                    ×{mult}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Visual Path Breadcrumb */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[#24201B] pt-3 text-xs">
            {pathIds.map((id, i) => {
              const info = getCurrencyInfo(id);
              return (
                <Fragment key={`crumb-${i}-${id}`}>
                  {i > 0 && (
                    <span aria-hidden="true" className="text-[#8E8475]">
                      →
                    </span>
                  )}
                  <CurrencyBadge
                    id={info.id}
                    name={info.name}
                    image={info.image}
                    compact
                  />
                </Fragment>
              );
            })}
          </div>
        </section>

        {/* Order Chain Steps (Clean Flat Rows, Left -> Right flow) */}
        <section
          aria-label={t.customRouteFlow}
          className="overflow-hidden rounded-md border border-[#2A241E] bg-[#171512]"
        >
          <div className="flex items-center justify-between border-b border-[#26211C] bg-[#12100E] px-4 py-3 sm:px-5">
            <span className="text-xs font-semibold text-[#B8AE9E]">
              {t.customRouteFlow}
            </span>
            <span className="text-xs text-[#A59B8C]">
              {t.customStepRateLabel}: {t.customYouPay} → {t.customYouGet}
            </span>
          </div>

          <div className="divide-y divide-[#24201B]">
            {result.steps.map((stepResult, idx) => {
              const stepInput = draft.steps[idx];
              const fromInfo = getCurrencyInfo(stepResult.fromCurrencyId);
              const toInfo = getCurrencyInfo(stepResult.toCurrencyId);
              const marketPair = lookupMarketRatio(
                snapshot,
                stepResult.fromCurrencyId,
                stepResult.toCurrencyId
              );

              return (
                <div key={stepResult.id} className="p-4 sm:px-5">
                  {/* Row Header: Step Number + Live Flow Sentence + Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono-num inline-flex h-6 w-6 items-center justify-center rounded bg-[#2A2319] text-xs font-bold text-[#E5B85C]">
                        {idx + 1}
                      </span>
                      <span className="font-mono-num font-semibold text-[#ECE6DA]">
                        {formatNumber(stepResult.inputQty, 2)}
                      </span>
                      <CurrencyBadge
                        id={fromInfo.id}
                        name={fromInfo.name}
                        image={fromInfo.image}
                        compact
                      />
                      <span aria-hidden="true" className="text-[#D4A44C]">
                        →
                      </span>
                      <span className="font-mono-num font-semibold text-[#4ADE80]">
                        {formatNumber(stepResult.outputQty, 2)}
                      </span>
                      <CurrencyBadge
                        id={toInfo.id}
                        name={toInfo.name}
                        image={toInfo.image}
                        compact
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs text-[#E5B85C]">
                        {formatGold(stepResult.goldFee)} G
                        <span className="ml-1 text-[11px] text-[#A59B8C]">
                          ({stepResult.goldPerUnit}/u)
                        </span>
                      </span>
                      {marketPair && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateStep(idx, {
                              wantRatio: marketPair.wantRatio,
                              haveRatio: marketPair.haveRatio,
                            })
                          }
                          className="min-h-[32px] rounded border border-[#352E27] bg-[#12100E] px-2 text-[11px] font-medium text-[#B8AE9E] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
                        >
                          {t.customUseMarketRate} ({marketPair.haveRatio}→
                          {marketPair.wantRatio})
                        </button>
                      )}
                      {draft.steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStep(idx)}
                          aria-label={`${t.customRemoveStep} ${idx + 1}`}
                          className="flex h-8 w-8 items-center justify-center rounded border border-[#352E27] bg-[#12100E] text-[#A59B8C] transition-colors hover:border-[#EF4444] hover:text-[#FCA5A5]"
                        >
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                            />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clean Single-Line Rate Editor: [haveRatio] FromCurrency  →  [wantRatio] [ToCurrency Select] */}
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    {/* Pay Ratio Input with attached From Currency label */}
                    <div className="flex h-11 items-center rounded border border-[#352E27] bg-[#0E0D0B] focus-within:border-[#D4A44C]">
                      <span className="pl-2.5 text-[11px] font-medium text-[#A59B8C]">
                        {t.customYouPay}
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
                        className="font-mono-num no-spinner h-full w-20 bg-transparent px-2 text-center text-sm font-bold text-[#ECE6DA] focus:outline-none"
                      />
                      <span className="flex h-full items-center gap-1.5 border-l border-[#26211C] bg-[#141210] px-2.5 text-xs font-medium text-[#B8AE9E]">
                        <CurrencyIcon
                          id={fromInfo.id}
                          name={fromInfo.name}
                          image={fromInfo.image}
                        />
                        <span>{fromInfo.shortName}</span>
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="text-sm font-semibold text-[#D4A44C]"
                    >
                      →
                    </span>

                    {/* Receive Ratio Input with attached Target Currency Select */}
                    <div className="flex h-11 min-w-[240px] flex-1 items-center rounded border border-[#352E27] bg-[#0E0D0B] focus-within:border-[#D4A44C] sm:flex-initial">
                      <span className="pl-2.5 text-[11px] font-medium text-[#A3C977]">
                        {t.customYouGet}
                      </span>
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
                        className="font-mono-num no-spinner h-full w-20 bg-transparent px-2 text-center text-sm font-bold text-[#E5B85C] focus:outline-none"
                      />
                      <div className="flex h-full flex-1 items-center gap-1.5 border-l border-[#26211C] bg-[#141210] pl-2.5">
                        <CurrencyIcon
                          id={toInfo.id}
                          name={toInfo.name}
                          image={toInfo.image}
                        />
                        <select
                          id={`custom-step-to-${idx}`}
                          aria-label={t.legTitle(idx, toInfo.shortName)}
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
                          className="w-full min-w-[130px] bg-transparent py-2 pr-2.5 text-xs font-medium leading-normal text-[#ECE6DA] focus:outline-none"
                        >
                          {currencyList.map((c) => (
                            <option
                              key={c.id}
                              value={c.id}
                              className="bg-[#141210] text-[#ECE6DA]"
                            >
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Step Footer */}
          {draft.steps.length < 5 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#24201B] bg-[#13110E] px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() => handleAddStep()}
                className="h-10 rounded border border-dashed border-[#4A4137] bg-[#181512] px-3.5 text-xs font-semibold text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
              >
                {t.customAddStep}
              </button>
              {!result.isClosedLoop && (
                <button
                  type="button"
                  onClick={() => handleAddStep(draft.startCurrencyId)}
                  className="h-10 rounded bg-[#D4A44C] px-3.5 text-xs font-semibold text-[#12100D] transition-colors hover:bg-[#E5B85C]"
                >
                  {t.customCloseLoop(startInfo.shortName)}
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {/* RIGHT COLUMN: Sticky Live Summary + Gold Distribution + Faustus Cheat Sheet */}
      <aside
        aria-live="polite"
        className="flex flex-col gap-4 lg:sticky lg:top-6"
      >
        {/* Primary Profit Card */}
        <section className="rounded-md border border-[#4A3B22] bg-[#1C1812] p-5">
          {result.isClosedLoop && result.netProfit !== null ? (
            <>
              <div className="text-xs font-medium text-[#B8AE9E]">
                {t.customProfitPer1kTitle}
              </div>
              <div
                className={`font-mono-num mt-1 text-2xl font-bold ${
                  isProfit ? "text-[#E5B85C]" : "text-[#F87171]"
                }`}
              >
                {isProfit ? "+" : ""}
                {formatNumber(result.profitPer1kGold ?? 0, 3)}{" "}
                <span className="text-sm font-normal text-[#B8AE9E]">
                  {startInfo.shortName}
                </span>
              </div>

              <dl className="mt-4 space-y-2.5 border-t border-[#2E271E] pt-3.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-xs text-[#B8AE9E]">{t.colNetProfit}</dt>
                  <dd
                    className={`font-mono-num font-semibold ${
                      isProfit ? "text-[#4ADE80]" : "text-[#F87171]"
                    }`}
                  >
                    {isProfit ? "+" : ""}
                    {formatNumber(result.netProfit, 2)} {startInfo.shortName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-xs text-[#B8AE9E]">{t.colRoi}</dt>
                  <dd
                    className={`font-mono-num font-semibold ${
                      isProfit ? "text-[#4ADE80]" : "text-[#F87171]"
                    }`}
                  >
                    {isProfit ? "+" : ""}
                    {(result.roiPercent ?? 0).toFixed(2)}%
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-xs text-[#B8AE9E]">
                    {t.summaryStart} → {t.summaryEnd}
                  </dt>
                  <dd className="font-mono-num text-xs text-[#ECE6DA]">
                    {formatNumber(result.budget, 2)} →{" "}
                    {formatNumber(result.endQty, 2)} {startInfo.shortName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#2E271E] pt-2.5">
                  <dt className="text-xs text-[#B8AE9E]">{t.colTotalGold}</dt>
                  <dd className="font-mono-num font-semibold text-[#E5B85C]">
                    {formatGold(result.totalGold)} G
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <div className="text-xs font-medium text-[#B8AE9E]">
                {t.summaryStart} → {t.summaryEnd}
              </div>
              <div className="font-mono-num mt-1.5 text-base font-semibold text-[#ECE6DA]">
                {formatNumber(result.budget, 2)} {startInfo.shortName} →{" "}
                {formatNumber(result.endQty, 2)} {endInfo.shortName}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-[#2E271E] pt-2.5 text-xs">
                <span className="text-[#B8AE9E]">{t.colTotalGold}</span>
                <span className="font-mono-num font-semibold text-[#E5B85C]">
                  {formatGold(result.totalGold)} G
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#B8AE9E]">
                {t.customOpenChainNote}
              </p>
            </>
          )}
        </section>

        {/* Gold Fee Breakdown Bar per Step */}
        <section className="rounded-md border border-[#2A241E] bg-[#171512] p-4">
          <h3 className="text-xs font-semibold text-[#B8AE9E]">
            {t.customGoldBreakdown}
          </h3>
          <ul className="mt-3 space-y-2.5">
            {result.steps.map((step, idx) => {
              const toInfo = getCurrencyInfo(step.toCurrencyId);
              const sharePct =
                result.totalGold > 0
                  ? Math.round((step.goldFee / result.totalGold) * 100)
                  : 0;
              return (
                <li key={`gold-bar-${step.id}`} className="text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#ECE6DA]">
                      #{idx + 1} {toInfo.shortName}
                    </span>
                    <span className="font-mono-num text-[#E5B85C]">
                      {formatGold(step.goldFee)} G{" "}
                      <span className="text-[#A59B8C]">({sharePct}%)</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#24201B]">
                    <div
                      className="h-full rounded-full bg-[#D4A44C]"
                      style={{ width: `${sharePct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Faustus In-Game Cheat Sheet (Exact I Want : I Have) */}
        <section className="rounded-md border border-[#2A241E] bg-[#171512] p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#B8AE9E]">
              {t.customFaustusSheet}
            </h3>
            <span className="text-[11px] text-[#A59B8C]">
              {t.customFaustusWantHave}
            </span>
          </div>
          <ol className="mt-3 space-y-2">
            {result.steps.map((step, idx) => {
              const wantInfo = getCurrencyInfo(step.toCurrencyId);
              const haveInfo = getCurrencyInfo(step.fromCurrencyId);
              return (
                <li
                  key={`faustus-${step.id}`}
                  className="flex items-center justify-between gap-2 rounded border border-[#24201B] bg-[#12100E] px-3 py-2 text-xs"
                >
                  <span className="text-[#B8AE9E]">
                    <strong className="text-[#A3C977]">
                      {formatNumber(step.outputQty, 2)} {wantInfo.shortName}
                    </strong>{" "}
                    /{" "}
                    <span className="text-[#D9A75A]">
                      {formatNumber(step.inputQty, 2)} {haveInfo.shortName}
                    </span>
                  </span>
                  <span className="font-mono-num shrink-0 font-bold text-[#E5B85C]">
                    {step.wantRatio} : {step.haveRatio}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </aside>
    </div>
  );
}
