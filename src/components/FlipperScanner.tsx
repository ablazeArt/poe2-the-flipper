"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { findArbitrageRoutes } from "@/lib/arbitrage";
import {
  EXCHANGE_CATEGORIES,
  type ExchangeCategoryId,
} from "@/lib/categories";
import { routeToCustomDraft } from "@/lib/custom-calculator";
import { DICTIONARY, type Lang } from "@/lib/i18n";
import type {
  ArbitrageRoute,
  CurrencyItem,
  HopMode,
  LeagueInfo,
  MarketSnapshot,
} from "@/lib/types";
import { CurrencyBadge } from "./CurrencyBadge";
import {
  createDefaultCustomDraft,
  CustomCalculator,
  type CustomDraftState,
} from "./CustomCalculator";
import { GoldFeeDrawer } from "./GoldFeeDrawer";

type SortKey =
  | "profitPer1kGold"
  | "netProfit"
  | "roiPercent"
  | "totalGold"
  | "bottleneckVolume";

type SortDir = "desc" | "asc";

const GOLD_OVERRIDE_STORAGE_KEY = "poe2-flipper:gold-fee-overrides:v1";
const LANG_STORAGE_KEY = "poe2-flipper:lang:v1";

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

function formatRatioValue(v: number): string {
  if (!Number.isFinite(v) || v <= 0) return "0";
  if (v >= 100) return Math.round(v).toLocaleString("en-US");
  if (v >= 10) return Number(v.toFixed(1)).toLocaleString("en-US");
  return Number(v.toFixed(2)).toLocaleString("en-US");
}

/**
 * Formats an exchange rate (want per 1 have) in Faustus in-game notation (I Want : I Have),
 * always keeping 1 on the smaller side (e.g. "350 : 1" or "1 : 50.9").
 */
function formatFaustusRatio(effectiveRate: number): { wantPart: string; havePart: string } {
  if (!Number.isFinite(effectiveRate) || effectiveRate <= 0) {
    return { wantPart: "0", havePart: "1" };
  }
  if (effectiveRate >= 1) {
    return { wantPart: formatRatioValue(effectiveRate), havePart: "1" };
  }
  return { wantPart: "1", havePart: formatRatioValue(1 / effectiveRate) };
}

function getDefaultBudgetForCurrency(currencyId: string): number {
  if (currencyId === "divine") return 5;
  if (currencyId === "chaos") return 50;
  if (currencyId === "annul") return 10;
  return 100;
}

function getBudgetPresets(currencyId: string): number[] {
  if (currencyId === "divine") return [1, 5, 10, 25];
  if (currencyId === "chaos") return [20, 50, 100, 250];
  if (currencyId === "annul") return [5, 10, 25, 50];
  return [50, 100, 500, 1000];
}

export function FlipperScanner() {
  const [lang, setLang] = useState<Lang>("en");
  const t = DICTIONARY[lang];

  const [activeTab, setActiveTab] = useState<"scanner" | "custom">("scanner");
  const [customDraft, setCustomDraft] = useState<CustomDraftState>(() =>
    createDefaultCustomDraft()
  );

  const [leagues, setLeagues] = useState<LeagueInfo[]>([]);
  const [selectedLeague, setSelectedLeague] = useState<string>("");
  const [selectedCategory, setSelectedCategory] =
    useState<ExchangeCategoryId>("Currency");
  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(null);
  const [loadingLeagues, setLoadingLeagues] = useState<boolean>(true);
  const [loadingMarket, setLoadingMarket] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [startCurrencyId, setStartCurrencyId] = useState<string>("exalted");
  const [budgetInput, setBudgetInput] = useState<string>("100");
  const [hopMode, setHopMode] = useState<HopMode>("all");
  const [targetSpreadPercent, setTargetSpreadPercent] = useState<number>(0);
  const [minLiquidity, setMinLiquidity] = useState<number>(0);
  const [slippagePercent, setSlippagePercent] = useState<number>(0);
  const [profitableOnly, setProfitableOnly] = useState<boolean>(true);

  const [sortKey, setSortKey] = useState<SortKey>("profitPer1kGold");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [expandedRouteId, setExpandedRouteId] = useState<string | null>(null);

  const [goldDrawerOpen, setGoldDrawerOpen] = useState<boolean>(false);
  const [goldOverrides, setGoldOverrides] = useState<Record<string, number>>(
    {}
  );

  // Load saved language and Gold Fee overrides from localStorage
  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === "en" || savedLang === "th") {
        setLang(savedLang);
        document.documentElement.lang = savedLang;
      }
      const raw = window.localStorage.getItem(GOLD_OVERRIDE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === "object") {
          setGoldOverrides(parsed);
        }
      }
    } catch {
      // Ignore storage read issues
    }
  }, []);

  const handleLangChange = useCallback((next: Lang) => {
    setLang(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage write issues
    }
  }, []);

  const handleGoldOverrideChange = useCallback(
    (currencyId: string, value: number | null) => {
      setGoldOverrides((prev) => {
        const next = { ...prev };
        if (value === null) {
          delete next[currencyId];
        } else {
          next[currencyId] = value;
        }
        try {
          window.localStorage.setItem(
            GOLD_OVERRIDE_STORAGE_KEY,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage write issues
        }
        return next;
      });
    },
    []
  );

  const handleResetGoldOverrides = useCallback(() => {
    setGoldOverrides({});
    try {
      window.localStorage.removeItem(GOLD_OVERRIDE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const loadMarket = useCallback(
    async (
      league: string,
      category: ExchangeCategoryId,
      forceRefresh = false
    ) => {
      if (!league) return;
      setLoadingMarket(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/market?league=${encodeURIComponent(league)}&category=${encodeURIComponent(
            category
          )}${forceRefresh ? "&refresh=1" : ""}`
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `Market API error (${res.status})`);
        }
        const marketData = data as MarketSnapshot;
        setSnapshot(marketData);
        setExpandedRouteId(null);

        setStartCurrencyId((current) => {
          if (marketData.currencies[current]) return current;
          if (marketData.currencies.exalted) return "exalted";
          if (marketData.currencies.divine) return "divine";
          const first = Object.keys(marketData.currencies)[0];
          return first ?? current;
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to fetch market data from poe.ninja"
        );
      } finally {
        setLoadingMarket(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    async function initLeagues() {
      setLoadingLeagues(true);
      setError(null);
      try {
        const res = await fetch("/api/leagues");
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `Leagues API error (${res.status})`);
        }
        const list = (data.leagues ?? []) as LeagueInfo[];
        if (!active) return;
        setLeagues(list);
        if (list.length > 0) {
          const defaultLeague = list[0].id;
          setSelectedLeague(defaultLeague);
          void loadMarket(defaultLeague, "Currency", false);
        } else {
          setError("No leagues returned from poe.ninja");
        }
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to connect to poe.ninja leagues API"
        );
      } finally {
        if (active) setLoadingLeagues(false);
      }
    }
    void initLeagues();
    return () => {
      active = false;
    };
  }, [loadMarket]);

  const availableCurrencies = useMemo<CurrencyItem[]>(() => {
    if (!snapshot) return [];
    const connectedIds = new Set<string>();
    for (const edge of snapshot.edges) {
      connectedIds.add(edge.from);
      connectedIds.add(edge.to);
    }
    const anchorOrder = new Map<string, number>([
      ["exalted", 0],
      ["divine", 1],
      ["chaos", 2],
    ]);
    return Object.values(snapshot.currencies)
      .filter((c) => connectedIds.has(c.id))
      .sort((a, b) => {
        const aRank = anchorOrder.get(a.id);
        const bRank = anchorOrder.get(b.id);
        if (aRank !== undefined && bRank !== undefined) return aRank - bRank;
        if (aRank !== undefined) return -1;
        if (bRank !== undefined) return 1;
        return b.volumePrimaryValue - a.volumePrimaryValue;
      });
  }, [snapshot]);

  const allSnapshotCurrencies = useMemo<CurrencyItem[]>(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.currencies).sort(
      (a, b) => b.volumePrimaryValue - a.volumePrimaryValue
    );
  }, [snapshot]);

  const handleCustomizeRoute = useCallback((route: ArbitrageRoute) => {
    const draft = routeToCustomDraft(route);
    setCustomDraft({
      startCurrencyId: draft.startCurrencyId,
      budgetInput: String(draft.budget),
      steps: draft.steps,
      fromScanner: true,
    });
    setActiveTab("custom");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const budget = useMemo(() => {
    const parsed = Number(budgetInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [budgetInput]);

  const routes = useMemo<ArbitrageRoute[]>(() => {
    if (!snapshot || budget <= 0) return [];
    const computed = findArbitrageRoutes(snapshot, {
      startCurrencyId,
      budget,
      hopMode,
      targetSpreadPercent,
      slippagePercent,
      minBottleneckVolume: minLiquidity,
      includeNegative: !profitableOnly,
      goldFeeOverrides: goldOverrides,
    });

    const scoped =
      snapshot.category && snapshot.category !== "Currency"
        ? computed.filter((route) =>
            route.path.some(
              (id) => snapshot.currencies[id]?.category === snapshot.category
            )
          )
        : computed;

    return [...scoped].sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortDir === "desc" ? -diff : diff;
    });
  }, [
    snapshot,
    startCurrencyId,
    budget,
    hopMode,
    targetSpreadPercent,
    slippagePercent,
    minLiquidity,
    profitableOnly,
    goldOverrides,
    sortKey,
    sortDir,
  ]);

  const topProfitableRoute = useMemo(() => {
    if (routes.length === 0) return null;
    const best = routes.reduce((acc, item) =>
      item.profitPer1kGold > acc.profitPer1kGold ? item : acc
    );
    return best.netProfit > 0 ? best : null;
  }, [routes]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const handleCurrencyChange = (nextId: string) => {
    setStartCurrencyId(nextId);
    setBudgetInput(String(getDefaultBudgetForCurrency(nextId)));
    setExpandedRouteId(null);
  };

  const handleRefreshAll = useCallback(async () => {
    if (!selectedLeague) return;
    try {
      const res = await fetch("/api/leagues?refresh=1");
      if (res.ok) {
        const data = await res.json();
        const list = (data.leagues ?? []) as LeagueInfo[];
        if (list.length > 0) {
          setLeagues(list);
          const stillExists = list.some((l) => l.id === selectedLeague);
          const targetLeague = stillExists ? selectedLeague : list[0].id;
          if (!stillExists) setSelectedLeague(targetLeague);
          await loadMarket(targetLeague, selectedCategory, true);
          return;
        }
      }
    } catch {
      // Fall back to refreshing current league market
    }
    await loadMarket(selectedLeague, selectedCategory, true);
  }, [selectedLeague, selectedCategory, loadMarket]);

  const handleCategoryChange = useCallback(
    (nextCategory: ExchangeCategoryId) => {
      if (nextCategory === selectedCategory) return;
      setSelectedCategory(nextCategory);
      setExpandedRouteId(null);
      if (selectedLeague) {
        void loadMarket(selectedLeague, nextCategory, false);
      }
    },
    [selectedCategory, selectedLeague, loadMarket]
  );

  const startCurrency = snapshot?.currencies[startCurrencyId];
  const shortStartName =
    startCurrency?.name.replace(/\s+Orb$/i, "") ?? startCurrencyId;
  const primaryUnit =
    snapshot?.primaryCurrency === "exalted"
      ? "Ex"
      : snapshot?.primaryCurrency === "chaos"
        ? "Chaos"
        : "Div";
  const presets = getBudgetPresets(startCurrencyId);
  const overrideCount = Object.keys(goldOverrides).length;

  const formattedFetchedAt = snapshot?.fetchedAt
    ? new Date(snapshot.fetchedAt).toLocaleTimeString(
        lang === "th" ? "th-TH" : "en-US",
        {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }
      )
    : null;

  const leagueHasNoMarketData =
    snapshot !== null && snapshot.pairsFetchedCount === 0;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Ledger Header */}
      <header className="border-b border-[#2A241E] bg-[#141210]">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
              className="h-8 w-8 shrink-0"
            >
              <rect
                x="1"
                y="1"
                width="30"
                height="30"
                rx="6"
                fill="#1B1712"
                stroke="#7A6032"
                strokeWidth="1.5"
              />
              <path
                d="M16 6.5V24.5"
                stroke="#E5B85C"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M11 25.5H21"
                stroke="#E5B85C"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="16" cy="6.5" r="1.7" fill="#F2D082" />
              <path
                d="M6.5 10.5H25.5"
                stroke="#E5B85C"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M7.5 10.5L5 17.5H10L7.5 10.5Z"
                stroke="#D4A44C"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M4.2 17.5C4.2 19.6 5.7 21 7.5 21C9.3 21 10.8 19.6 10.8 17.5H4.2Z"
                fill="#E5B85C"
              />
              <path
                d="M24.5 10.5L22 17.5H27L24.5 10.5Z"
                stroke="#D4A44C"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M21.2 17.5C21.2 19.6 22.7 21 24.5 21C26.3 21 27.8 19.6 27.8 17.5H21.2Z"
                fill="#E5B85C"
              />
            </svg>
            <div>
              <h1 className="font-display text-xl font-bold tracking-wider text-[#ECE6DA] sm:text-2xl">
                POE2 THE FLIPPER
              </h1>
              <p className="mt-0.5 text-xs text-[#B8AE9E]">{t.appSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* League Select */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="league-select"
                className="text-xs font-medium text-[#B8AE9E]"
              >
                {t.leagueLabel}
              </label>
              <div className="relative">
                <select
                  id="league-select"
                  value={selectedLeague}
                  disabled={loadingLeagues || loadingMarket || leagues.length === 0}
                  onChange={(e) => {
                    const nextLeague = e.target.value;
                    setSelectedLeague(nextLeague);
                    void loadMarket(nextLeague, selectedCategory, false);
                  }}
                  className="h-11 rounded border border-[#352E27] bg-[#0E0D0B] px-3 py-2 text-sm leading-normal text-[#ECE6DA] transition-colors hover:border-[#55493C] disabled:opacity-50"
                >
                  {leagues.length === 0 ? (
                    <option value="">{t.loadingLeaguesOption}</option>
                  ) : (
                    leagues.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Language Toggle */}
            <div
              role="group"
              aria-label={t.langToggleLabel}
              className="inline-flex h-11 items-center rounded border border-[#352E27] bg-[#0E0D0B] p-0.5"
            >
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => handleLangChange("en")}
                className={`h-full rounded-sm px-3 text-xs font-semibold transition-colors ${
                  lang === "en"
                    ? "bg-[#2A241D] text-[#E5B85C]"
                    : "text-[#B8AE9E] hover:text-[#ECE6DA]"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={lang === "th"}
                onClick={() => handleLangChange("th")}
                className={`h-full rounded-sm px-3 text-xs font-semibold transition-colors ${
                  lang === "th"
                    ? "bg-[#2A241D] text-[#E5B85C]"
                    : "text-[#B8AE9E] hover:text-[#ECE6DA]"
                }`}
              >
                TH
              </button>
            </div>

            {/* Gold Fee Calibration */}
            <button
              type="button"
              onClick={() => setGoldDrawerOpen(true)}
              className="h-11 rounded border border-[#352E27] bg-[#1B1814] px-3.5 text-sm font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
            >
              {t.goldFeeBtn}
              {overrideCount > 0 ? ` (${overrideCount})` : ""}
            </button>

            {/* Primary Refresh CTA */}
            <button
              type="button"
              disabled={!selectedLeague || loadingMarket}
              onClick={() => void handleRefreshAll()}
              className="inline-flex h-11 items-center gap-2 rounded bg-[#D4A44C] px-4 text-sm font-semibold text-[#12100D] transition-colors hover:bg-[#E5B85C] active:bg-[#C2923B] disabled:opacity-50"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className={loadingMarket ? "animate-spin" : ""}
              >
                <path
                  d="M13.5 8A5.5 5.5 0 1 1 11.89 4.11M13.5 2.5v2.75h-2.75"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{loadingMarket ? t.scanningBtn : t.refreshBtn}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {/* Primary View Tabs & Category Bar */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Workspace mode">
              <div
                role="tablist"
                className="inline-flex rounded-md border border-[#2A241E] bg-[#141210] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "scanner"}
                  onClick={() => setActiveTab("scanner")}
                  className={`h-11 rounded px-4 text-sm font-semibold transition-colors ${
                    activeTab === "scanner"
                      ? "bg-[#2A2319] text-[#E5B85C]"
                      : "text-[#B8AE9E] hover:text-[#ECE6DA]"
                  }`}
                >
                  {t.tabScanner}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "custom"}
                  onClick={() => setActiveTab("custom")}
                  className={`h-11 rounded px-4 text-sm font-semibold transition-colors ${
                    activeTab === "custom"
                      ? "bg-[#2A2319] text-[#E5B85C]"
                      : "text-[#B8AE9E] hover:text-[#ECE6DA]"
                  }`}
                >
                  {t.tabCustom}
                </button>
              </div>
            </nav>

            {loadingMarket && snapshot && (
              <span
                aria-live="polite"
                className="text-xs font-medium text-[#E5B85C]"
              >
                {t.loadingCategoryDesc(
                  selectedLeague,
                  EXCHANGE_CATEGORIES.find((c) => c.id === selectedCategory)?.[
                    lang === "th" ? "labelTh" : "labelEn"
                  ] ?? selectedCategory
                )}
              </span>
            )}
          </div>

          {/* 12 Exchange Categories Selector */}
          <div
            role="group"
            aria-label={t.categoryLabel}
            className="flex flex-wrap items-center gap-1.5"
          >
            {EXCHANGE_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={loadingLeagues}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`min-h-[38px] rounded border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
                    isSelected
                      ? "border-[#D4A44C] bg-[#2A2319] text-[#E5B85C]"
                      : "border-[#2A241E] bg-[#141210] text-[#B8AE9E] hover:border-[#4A4137] hover:text-[#ECE6DA]"
                  }`}
                >
                  {lang === "th" ? cat.labelTh : cat.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === "custom" ? (
          <CustomCalculator
            draft={customDraft}
            onChangeDraft={setCustomDraft}
            currencies={allSnapshotCurrencies}
            snapshot={snapshot}
            goldOverrides={goldOverrides}
            t={t}
          />
        ) : (
          <>
        {/* Control Strip: 2-tier layout separating core capital settings from market filters */}
        <section
          aria-label={t.controlsAriaLabel}
          className="rounded-md border border-[#2A241E] bg-[#171512] p-4 sm:p-5"
        >
          {/* Tier 1: Core Capital & Flip Mode */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Start Currency */}
            <div>
              <label
                htmlFor="start-currency"
                className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
              >
                {t.startCurrencyLabel}
              </label>
              <div className="relative">
                <select
                  id="start-currency"
                  value={startCurrencyId}
                  disabled={!snapshot || availableCurrencies.length === 0}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                  className="h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 py-2 text-sm leading-normal text-[#ECE6DA] transition-colors hover:border-[#55493C] disabled:opacity-50"
                >
                  {availableCurrencies.length === 0 ? (
                    <option value={startCurrencyId}>{startCurrencyId}</option>
                  ) : (
                    availableCurrencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Starting Budget */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="budget-input"
                  className="text-xs font-medium text-[#B8AE9E]"
                >
                  {t.budgetLabel(shortStartName)}
                </label>
                <div className="flex items-center gap-1">
                  {presets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBudgetInput(String(preset))}
                      className={`font-mono-num min-h-[26px] rounded px-2 text-xs transition-colors ${
                        Number(budgetInput) === preset
                          ? "border border-[#D4A44C]/60 bg-[#D4A44C]/20 text-[#E5B85C]"
                          : "border border-transparent bg-[#221E1A] text-[#B8AE9E] hover:text-[#ECE6DA]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="budget-input"
                type="number"
                min={0.1}
                step="any"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                placeholder={t.budgetPlaceholder}
                className="font-mono-num h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 text-sm text-[#ECE6DA] placeholder:text-[#8E8475] focus:border-[#D4A44C]"
              />
            </div>

            {/* Hop Mode */}
            <div>
              <label
                htmlFor="hop-mode"
                className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
              >
                {t.hopModeLabel}
              </label>
              <div className="relative">
                <select
                  id="hop-mode"
                  value={hopMode}
                  onChange={(e) => {
                    setHopMode(e.target.value as HopMode);
                    setExpandedRouteId(null);
                  }}
                  className="h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 py-2 text-sm leading-normal text-[#ECE6DA] transition-colors hover:border-[#55493C]"
                >
                  <option value="all">{t.hopModeAll}</option>
                  <option value="2-hop">{t.hopMode2}</option>
                  <option value="3-hop">{t.hopMode3}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tier 2: Market Friction & Spread Filters */}
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#24201B] pt-4 md:grid-cols-3">
            {/* 2-Hop Target Spread */}
            <div>
              <label
                htmlFor="target-spread"
                className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
              >
                {t.targetSpreadLabel}
              </label>
              <div className="relative">
                <select
                  id="target-spread"
                  value={targetSpreadPercent}
                  disabled={hopMode === "3-hop"}
                  onChange={(e) => setTargetSpreadPercent(Number(e.target.value))}
                  className="h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 py-2 text-sm leading-normal text-[#ECE6DA] transition-colors hover:border-[#55493C] disabled:opacity-45"
                >
                  <option value={0}>{t.spreadReal}</option>
                  <option value={1}>{t.spreadSim(1)}</option>
                  <option value={2}>{t.spreadSim(2)}</option>
                  <option value={3}>{t.spreadSim(3)}</option>
                  <option value={5}>{t.spreadSim(5)}</option>
                </select>
              </div>
            </div>

            {/* Min Liquidity */}
            <div>
              <label
                htmlFor="min-liquidity"
                className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
              >
                {t.minLiquidityLabel}
              </label>
              <div className="relative">
                <select
                  id="min-liquidity"
                  value={minLiquidity}
                  onChange={(e) => setMinLiquidity(Number(e.target.value))}
                  className="h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 py-2 text-sm leading-normal text-[#ECE6DA] transition-colors hover:border-[#55493C]"
                >
                  <option value={0}>{t.liqAll}</option>
                  <option value={20}>{t.liqMedium(primaryUnit)}</option>
                  <option value={100}>{t.liqHigh(primaryUnit)}</option>
                </select>
              </div>
            </div>

            {/* Slippage Buffer */}
            <div>
              <label
                htmlFor="slippage-select"
                className="mb-1.5 block text-xs font-medium text-[#B8AE9E]"
              >
                {t.slippageLabel}
              </label>
              <div className="relative">
                <select
                  id="slippage-select"
                  value={slippagePercent}
                  onChange={(e) => setSlippagePercent(Number(e.target.value))}
                  className="h-11 w-full rounded border border-[#352E27] bg-[#0E0D0B] px-3 py-2 text-sm leading-normal text-[#ECE6DA] transition-colors hover:border-[#55493C]"
                >
                  <option value={0}>{t.slippageNone}</option>
                  <option value={0.5}>{t.slippagePerLeg(0.5)}</option>
                  <option value={1}>{t.slippagePerLeg(1)}</option>
                  <option value={2}>{t.slippagePerLeg(2)}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Live Market Metadata Strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#24201B] pt-3">
            <label
              htmlFor="profitable-only"
              className="inline-flex min-h-[44px] items-center gap-2.5 text-sm text-[#ECE6DA]"
            >
              <input
                id="profitable-only"
                type="checkbox"
                checked={profitableOnly}
                onChange={(e) => setProfitableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-[#4A4137] bg-[#0E0D0B] accent-[#D4A44C]"
              />
              <span>{t.profitableOnlyLabel}</span>
            </label>

            {snapshot && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#B8AE9E]">
                {snapshot.pairsFetchedCount > 0 && snapshot.exaltedPerDivine > 0 && (
                  <span>
                    1 Divine ={" "}
                    <strong className="font-mono-num text-[#ECE6DA]">
                      {formatNumber(snapshot.exaltedPerDivine, 1)} Exalted
                    </strong>
                  </span>
                )}
                <span>
                  {t.pairsScanned}:{" "}
                  <strong className="font-mono-num text-[#ECE6DA]">
                    {snapshot.pairsFetchedCount}
                  </strong>
                </span>
                <span>
                  {t.routesFound}:{" "}
                  <strong className="font-mono-num text-[#E5B85C]">
                    {routes.length}
                  </strong>
                </span>
                {formattedFetchedAt && (
                  <span>
                    {t.updatedAt}:{" "}
                    <strong className="font-mono-num text-[#ECE6DA]">
                      {formattedFetchedAt}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Top Profit / 1k Gold Spotlight (real data from #1 ranked route) */}
        {snapshot && topProfitableRoute && (
          <section
            aria-label={t.topRouteLabel}
            className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#4A3B22] bg-[#1C1812] px-4 py-3.5 sm:px-5"
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#E5B85C]">
                {t.topRouteLabel}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm">
                <span
                  className={`mr-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    topProfitableRoute.hopCount === 2
                      ? "bg-[#1C2630] text-[#93C5FD]"
                      : "bg-[#2E2518] text-[#E5B85C]"
                  }`}
                >
                  {t.hopBadge(topProfitableRoute.hopCount)}
                </span>
                <CurrencyBadge
                  id={topProfitableRoute.legs[0].fromId}
                  name={topProfitableRoute.legs[0].fromName}
                  image={topProfitableRoute.legs[0].fromImage}
                  compact
                />
                {topProfitableRoute.legs.map((leg, idx) => (
                  <Fragment key={`top-leg-${idx}`}>
                    <span aria-hidden="true" className="text-[#A59B8C]">
                      →
                    </span>
                    <CurrencyBadge
                      id={leg.toId}
                      name={leg.toName}
                      image={leg.toImage}
                      compact
                    />
                  </Fragment>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="text-right">
                <div className="text-[11px] text-[#B8AE9E]">
                  {t.colProfitPer1kGold}
                </div>
                <div className="font-mono-num text-base font-semibold text-[#E5B85C]">
                  +{formatNumber(topProfitableRoute.profitPer1kGold, 3)}{" "}
                  <span className="text-xs font-normal text-[#B8AE9E]">
                    {shortStartName}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-[#B8AE9E]">
                  {t.colNetProfit}
                </div>
                <div className="font-mono-num text-base font-semibold text-[#4ADE80]">
                  +{formatNumber(topProfitableRoute.netProfit, 2)}{" "}
                  <span className="text-xs font-normal text-[#B8AE9E]">
                    ({topProfitableRoute.roiPercent.toFixed(1)}%)
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-[#B8AE9E]">
                  {t.colTotalGold}
                </div>
                <div className="font-mono-num text-sm font-medium text-[#ECE6DA]">
                  {formatGold(topProfitableRoute.totalGold)} G
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCustomizeRoute(topProfitableRoute)}
                  className="h-11 rounded border border-[#352E27] bg-[#141210] px-3.5 text-xs font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
                >
                  {t.customizeRouteBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedRouteId((prev) =>
                      prev === topProfitableRoute.id
                        ? null
                        : topProfitableRoute.id
                    )
                  }
                  className="h-11 rounded border border-[#6E562E] bg-[#262016] px-3.5 text-xs font-semibold text-[#E5B85C] transition-colors hover:border-[#D4A44C] hover:bg-[#30281A]"
                >
                  {expandedRouteId === topProfitableRoute.id
                    ? t.hideStepsBtn
                    : t.inspectStepsBtn}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#7F1D1D] bg-[#241212] p-4"
          >
            <div>
              <h2 className="text-sm font-semibold text-[#FCA5A5]">
                {t.errorTitle}
              </h2>
              <p className="mt-1 text-xs text-[#F2C6C6]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (selectedLeague) {
                  void loadMarket(selectedLeague, selectedCategory, true);
                } else {
                  window.location.reload();
                }
              }}
              className="h-11 rounded border border-[#991B1B] bg-[#3B1818] px-4 text-sm font-medium text-[#FEE2E2] transition-colors hover:bg-[#4C1D1D]"
            >
              {t.retryBtn}
            </button>
          </div>
        )}

        {/* Loading State */}
        {(loadingLeagues || (loadingMarket && !snapshot)) && !error && (
          <section
            aria-live="polite"
            className="rounded-md border border-[#2A241E] bg-[#171512] p-10 text-center"
          >
            <p className="font-display text-base font-semibold tracking-wide text-[#E5B85C]">
              {t.loadingTitle}
            </p>
            <p className="mt-2 text-sm text-[#B8AE9E]">
              {t.loadingDesc(selectedLeague)}
            </p>
          </section>
        )}

        {/* Empty State */}
        {!loadingLeagues && !loadingMarket && !error && snapshot && routes.length === 0 && (
          <section className="rounded-md border border-[#2A241E] bg-[#171512] p-8 text-center">
            {leagueHasNoMarketData ? (
              <>
                <h2 className="font-display text-base font-semibold text-[#ECE6DA]">
                  {t.emptyNoDataTitle(selectedLeague)}
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[#B8AE9E]">
                  {t.emptyNoDataDesc}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {leagues
                    .filter((l) => l.id !== selectedLeague)
                    .slice(0, 4)
                    .map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setSelectedLeague(l.id);
                          void loadMarket(l.id, selectedCategory, false);
                        }}
                        className="h-11 rounded border border-[#352E27] bg-[#1E1A16] px-4 text-sm font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
                      >
                        {t.switchToLeague(l.name)}
                      </button>
                    ))}
                </div>
              </>
            ) : (
              <>
                <h2 className="font-display text-base font-semibold text-[#ECE6DA]">
                  {t.emptyFilteredTitle}
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[#B8AE9E]">
                  {budget <= 0
                    ? t.emptyBudgetDesc
                    : hopMode === "2-hop" && targetSpreadPercent === 0
                      ? t.empty2HopDesc
                      : profitableOnly
                        ? t.emptyProfitableDesc
                        : t.emptyLiquidityDesc}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {hopMode !== "3-hop" && targetSpreadPercent === 0 && (
                    <button
                      type="button"
                      onClick={() => setTargetSpreadPercent(2)}
                      className="h-11 rounded bg-[#D4A44C] px-4 text-sm font-semibold text-[#12100D] transition-colors hover:bg-[#E5B85C]"
                    >
                      {t.simulate2HopBtn}
                    </button>
                  )}
                  {profitableOnly && (
                    <button
                      type="button"
                      onClick={() => setProfitableOnly(false)}
                      className="h-11 rounded border border-[#352E27] bg-[#1E1A16] px-4 text-sm font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C]"
                    >
                      {t.showAllRoutesBtn}
                    </button>
                  )}
                  {(minLiquidity > 0 || slippagePercent > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setMinLiquidity(0);
                        setSlippagePercent(0);
                      }}
                      className="h-11 rounded border border-[#352E27] bg-[#1E1A16] px-4 text-sm font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C]"
                    >
                      {t.resetFiltersBtn}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* Primary Arbitrage Ledger Table */}
        {snapshot && routes.length > 0 && (
          <section
            aria-label={t.tableAriaLabel}
            className="overflow-hidden rounded-md border border-[#2A241E] bg-[#171512]"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2E2822] bg-[#12100E] text-xs font-medium text-[#B8AE9E]">
                    <th scope="col" className="px-4 py-3.5">
                      {t.colRoute}
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "profitPer1kGold"
                          ? sortDir === "desc"
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                      className="px-4 py-3.5 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort("profitPer1kGold")}
                        className={`inline-flex items-center gap-1 font-semibold transition-colors hover:text-[#E5B85C] ${
                          sortKey === "profitPer1kGold"
                            ? "text-[#E5B85C]"
                            : "text-[#D4A44C]"
                        }`}
                      >
                        <span>{t.colProfitPer1kGold}</span>
                        {sortKey === "profitPer1kGold" && (
                          <span aria-hidden="true">
                            {sortDir === "desc" ? "↓" : "↑"}
                          </span>
                        )}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "netProfit"
                          ? sortDir === "desc"
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                      className="px-4 py-3.5 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort("netProfit")}
                        className={`inline-flex items-center gap-1 transition-colors hover:text-[#ECE6DA] ${
                          sortKey === "netProfit" ? "text-[#ECE6DA]" : ""
                        }`}
                      >
                        <span>{t.colNetProfit}</span>
                        {sortKey === "netProfit" && (
                          <span aria-hidden="true">
                            {sortDir === "desc" ? "↓" : "↑"}
                          </span>
                        )}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "roiPercent"
                          ? sortDir === "desc"
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                      className="px-4 py-3.5 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort("roiPercent")}
                        className={`inline-flex items-center gap-1 transition-colors hover:text-[#ECE6DA] ${
                          sortKey === "roiPercent" ? "text-[#ECE6DA]" : ""
                        }`}
                      >
                        <span>{t.colRoi}</span>
                        {sortKey === "roiPercent" && (
                          <span aria-hidden="true">
                            {sortDir === "desc" ? "↓" : "↑"}
                          </span>
                        )}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "totalGold"
                          ? sortDir === "desc"
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                      className="px-4 py-3.5 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort("totalGold")}
                        className={`inline-flex items-center gap-1 transition-colors hover:text-[#ECE6DA] ${
                          sortKey === "totalGold" ? "text-[#ECE6DA]" : ""
                        }`}
                      >
                        <span>{t.colTotalGold}</span>
                        {sortKey === "totalGold" && (
                          <span aria-hidden="true">
                            {sortDir === "desc" ? "↓" : "↑"}
                          </span>
                        )}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "bottleneckVolume"
                          ? sortDir === "desc"
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                      className="px-4 py-3.5 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort("bottleneckVolume")}
                        className={`inline-flex items-center gap-1 transition-colors hover:text-[#ECE6DA] ${
                          sortKey === "bottleneckVolume" ? "text-[#ECE6DA]" : ""
                        }`}
                      >
                        <span>{t.colLiquidity}</span>
                        {sortKey === "bottleneckVolume" && (
                          <span aria-hidden="true">
                            {sortDir === "desc" ? "↓" : "↑"}
                          </span>
                        )}
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      {t.colAction}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#24201B]">
                  {routes.slice(0, 80).map((route) => {
                    const isExpanded = expandedRouteId === route.id;
                    const isProfit = route.netProfit > 0;

                    return (
                      <Fragment key={route.id}>
                        <tr
                          className={`transition-colors ${
                            isExpanded
                              ? "bg-[#221E19]"
                              : "hover:bg-[#1D1A16]"
                          }`}
                        >
                          {/* Route Path */}
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                              <span
                                className={`mr-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                  route.hopCount === 2
                                    ? "bg-[#1C2630] text-[#93C5FD]"
                                    : "bg-[#2A2319] text-[#E5B85C]"
                                }`}
                              >
                                {t.hopBadge(route.hopCount)}
                              </span>
                              <CurrencyBadge
                                id={route.legs[0].fromId}
                                name={route.legs[0].fromName}
                                image={route.legs[0].fromImage}
                                compact
                              />
                              {route.legs.map((leg, i) => (
                                <Fragment key={`${route.id}-path-${i}`}>
                                  <span
                                    aria-hidden="true"
                                    className="text-[#A59B8C]"
                                  >
                                    →
                                  </span>
                                  <CurrencyBadge
                                    id={leg.toId}
                                    name={leg.toName}
                                    image={leg.toImage}
                                    compact
                                  />
                                </Fragment>
                              ))}
                            </div>
                          </td>

                          {/* Profit / 1k Gold */}
                          <td className="font-mono-num px-4 py-3.5 text-right">
                            <div
                              className={`font-semibold ${
                                isProfit ? "text-[#E5B85C]" : "text-[#F87171]"
                              }`}
                            >
                              {isProfit ? "+" : ""}
                              {formatNumber(route.profitPer1kGold, 3)}{" "}
                              <span className="text-xs font-normal text-[#B8AE9E]">
                                {shortStartName}
                              </span>
                            </div>
                            {route.startCurrencyId !== "exalted" && (
                              <div className="text-[11px] text-[#A59B8C]">
                                {isProfit ? "+" : ""}
                                {formatNumber(route.profitExaltPer1kGold, 2)} Ex / 1k G
                              </div>
                            )}
                          </td>

                          {/* Net Profit */}
                          <td className="font-mono-num px-4 py-3.5 text-right">
                            <div
                              className={`font-medium ${
                                isProfit ? "text-[#4ADE80]" : "text-[#F87171]"
                              }`}
                            >
                              {isProfit ? "+" : ""}
                              {formatNumber(route.netProfit, 2)}{" "}
                              <span className="text-xs font-normal text-[#B8AE9E]">
                                {shortStartName}
                              </span>
                            </div>
                            {route.startCurrencyId !== "exalted" && (
                              <div className="text-[11px] text-[#A59B8C]">
                                ≈ {isProfit ? "+" : ""}
                                {formatNumber(route.netProfitExalt, 1)} Ex
                              </div>
                            )}
                          </td>

                          {/* ROI % */}
                          <td
                            className={`font-mono-num px-4 py-3.5 text-right font-medium ${
                              isProfit ? "text-[#4ADE80]" : "text-[#F87171]"
                            }`}
                          >
                            {isProfit ? "+" : ""}
                            {route.roiPercent.toFixed(2)}%
                          </td>

                          {/* Total Gold */}
                          <td className="font-mono-num px-4 py-3.5 text-right text-[#ECE6DA]">
                            {formatGold(route.totalGold)}{" "}
                            <span className="text-xs text-[#A59B8C]">G</span>
                          </td>

                          {/* Liquidity */}
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex flex-col items-end">
                              <span
                                className={`rounded px-2 py-0.5 text-xs font-medium ${
                                  route.liquidityTier === "High"
                                    ? "bg-[#143324] text-[#86EFAC]"
                                    : route.liquidityTier === "Medium"
                                      ? "bg-[#332712] text-[#FCD34D]"
                                      : "bg-[#331B1B] text-[#FCA5A5]"
                                }`}
                              >
                                {route.liquidityTier}
                              </span>
                              <span className="font-mono-num mt-0.5 text-[11px] text-[#A59B8C]">
                                {formatNumber(route.bottleneckVolume, 1)} {primaryUnit}/hr
                              </span>
                            </div>
                          </td>

                          {/* Expand & Customize Buttons */}
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCustomizeRoute(route)}
                                className="inline-flex h-11 items-center rounded border border-[#352E27] bg-[#141210] px-2.5 text-xs font-medium text-[#B8AE9E] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
                              >
                                {t.customizeRouteBtn}
                              </button>
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                aria-controls={`route-detail-${route.id}`}
                                onClick={() =>
                                  setExpandedRouteId(isExpanded ? null : route.id)
                                }
                                className="inline-flex h-11 items-center gap-1.5 rounded border border-[#352E27] bg-[#141210] px-3 text-xs font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
                              >
                                <span>
                                  {isExpanded ? t.hideStepsBtn : t.inspectStepsBtn}
                                </span>
                                <span aria-hidden="true">
                                  {isExpanded ? "▴" : "▾"}
                                </span>
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expanded Execution Ledger (Faustus I Want : I Have layout) */}
                        {isExpanded && (
                          <tr
                            id={`route-detail-${route.id}`}
                            className="bg-[#12100D]"
                          >
                            <td colSpan={7} className="px-4 py-4 sm:px-6">
                              {/* Profit Summary Strip */}
                              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 rounded border border-[#2C2620] bg-[#181512] px-4 py-2.5 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[#B8AE9E]">
                                    {t.summaryStart}:
                                  </span>
                                  <strong className="font-mono-num text-[#ECE6DA]">
                                    {formatNumber(route.budget, 2)} {shortStartName}
                                  </strong>
                                  <span aria-hidden="true" className="text-[#A59B8C]">
                                    →
                                  </span>
                                  <span className="text-[#B8AE9E]">
                                    {t.summaryEnd}:
                                  </span>
                                  <strong className="font-mono-num text-[#ECE6DA]">
                                    {formatNumber(route.endQty, 2)} {shortStartName}
                                  </strong>
                                  <span aria-hidden="true" className="text-[#A59B8C]">
                                    =
                                  </span>
                                  <span className="text-[#B8AE9E]">
                                    {t.summaryProfit}:
                                  </span>
                                  <strong
                                    className={`font-mono-num ${
                                      isProfit ? "text-[#4ADE80]" : "text-[#F87171]"
                                    }`}
                                  >
                                    {isProfit ? "+" : ""}
                                    {formatNumber(route.netProfit, 2)} {shortStartName} (
                                    {isProfit ? "+" : ""}
                                    {route.roiPercent.toFixed(2)}%)
                                  </strong>
                                </div>
                                <div className="font-mono-num text-[#E5B85C]">
                                  {t.colTotalGold}: {formatGold(route.totalGold)} G
                                </div>
                              </div>

                              {/* Faustus Step Cards */}
                              <div className="flex flex-col gap-2.5">
                                {route.legs.map((leg, idx) => {
                                  const ratio = formatFaustusRatio(leg.effectiveRate);
                                  const wantShort = leg.toName.replace(/\s+Orb$/i, "");
                                  const haveShort = leg.fromName.replace(/\s+Orb$/i, "");

                                  return (
                                    <div
                                      key={`${route.id}-leg-${idx}`}
                                      className="rounded border border-[#2C2620] bg-[#181512] p-3.5"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26211C] pb-2">
                                        <span className="text-xs font-semibold text-[#E5B85C]">
                                          {t.legTitle(idx, wantShort)}
                                        </span>
                                        <div className="flex items-center gap-3 text-[11px] text-[#B8AE9E]">
                                          <span>
                                            {t.legPairVolume}:{" "}
                                            <strong className="font-mono-num text-[#ECE6DA]">
                                              {formatNumber(leg.volumePrimaryValue, 1)}{" "}
                                              {primaryUnit}/hr
                                            </strong>
                                          </span>
                                          <span className="rounded bg-[#221E1A] px-1.5 py-0.5 text-[#B8AE9E]">
                                            {leg.edgeSource === "direct"
                                              ? t.edgeDirect
                                              : t.edgeInferred}
                                          </span>
                                        </div>
                                      </div>

                                      {/* Faustus 3-column bar: I WANT | RATIO | I HAVE */}
                                      <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
                                        {/* Left: I WANT (Receive) */}
                                        <div className="rounded border border-[#2D3823] bg-[#141A12] px-3 py-2.5">
                                          <div className="text-[11px] font-semibold text-[#A3C977]">
                                            {t.legWantHeader}
                                          </div>
                                          <div className="mt-1.5 flex items-center justify-between gap-2">
                                            <CurrencyBadge
                                              id={leg.toId}
                                              name={leg.toName}
                                              image={leg.toImage}
                                              compact
                                            />
                                            <span className="font-mono-num text-sm font-semibold text-[#ECE6DA]">
                                              {formatNumber(leg.outputQty, 2)}
                                            </span>
                                          </div>
                                        </div>

                                        {/* Center: Market Ratio (I Want : I Have) */}
                                        <div className="flex flex-col items-center justify-center rounded border border-[#352E27] bg-[#110F0D] px-4 py-2 text-center">
                                          <span className="text-[10px] font-medium text-[#B8AE9E]">
                                            {t.legRatioHeader}
                                          </span>
                                          <span className="font-mono-num mt-0.5 text-base font-bold tracking-tight text-[#E5B85C]">
                                            {ratio.wantPart} : {ratio.havePart}
                                          </span>
                                          <span className="font-mono-num mt-0.5 text-[11px] text-[#A59B8C]">
                                            {ratio.wantPart} {wantShort} = {ratio.havePart} {haveShort}
                                          </span>
                                        </div>

                                        {/* Right: I HAVE (Pay) */}
                                        <div className="rounded border border-[#3C3021] bg-[#1B1611] px-3 py-2.5">
                                          <div className="text-[11px] font-semibold text-[#D9A75A]">
                                            {t.legHaveHeader}
                                          </div>
                                          <div className="mt-1.5 flex items-center justify-between gap-2">
                                            <span className="font-mono-num text-sm font-semibold text-[#ECE6DA]">
                                              {formatNumber(leg.inputQty, 2)}
                                            </span>
                                            <CurrencyBadge
                                              id={leg.fromId}
                                              name={leg.fromName}
                                              image={leg.fromImage}
                                              compact
                                            />
                                          </div>
                                        </div>
                                      </div>

                                      {/* Gold Fee Footer */}
                                      <div className="mt-2.5 flex items-center justify-between border-t border-[#24201B] pt-2 text-xs">
                                        <span className="text-[#B8AE9E]">
                                          {t.legGoldCost(leg.goldPerUnit)}
                                        </span>
                                        <span className="font-mono-num font-semibold text-[#E5B85C]">
                                          {formatGold(leg.goldFee)} G
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              <p className="mt-3 text-xs text-[#A59B8C]">
                                {route.hopCount === 2 && targetSpreadPercent > 0
                                  ? t.note2HopSim(targetSpreadPercent)
                                  : t.noteHourlyAvg}
                              </p>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
          </>
        )}
      </main>

      <footer className="border-t border-[#24201B] bg-[#12100E]">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[#A59B8C] sm:px-6">
          <span>{t.footerLeft}</span>
          <span>
            {t.footerRightPrefix}{" "}
            <a
              href="https://poe.ninja/poe2/economy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#E5B85C] underline-offset-4 hover:underline"
            >
              poe.ninja PoE2 Economy
            </a>{" "}
            {t.footerRightSuffix}
          </span>
        </div>
      </footer>

      <GoldFeeDrawer
        open={goldDrawerOpen}
        onClose={() => setGoldDrawerOpen(false)}
        currencies={availableCurrencies}
        overrides={goldOverrides}
        onChangeOverride={handleGoldOverrideChange}
        onResetAll={handleResetGoldOverrides}
        t={t}
      />
    </div>
  );
}
