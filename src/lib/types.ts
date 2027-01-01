export interface LeagueInfo {
  id: string;
  name: string;
}

export interface CurrencyItem {
  id: string;
  name: string;
  detailsId: string;
  category?: string;
  image: string;
  primaryValue: number;
  volumePrimaryValue: number;
  maxVolumeCurrency: string;
  maxVolumeRate: number;
  sparklineChange: number | null;
}

export interface ExchangeEdge {
  from: string;
  to: string;
  rate: number;
  volumePrimaryValue: number;
  source: "direct" | "inferred";
}

export interface MarketSnapshot {
  league: string;
  category: string;
  fetchedAt: string;
  primaryCurrency: string;
  secondaryCurrency: string;
  exaltedPerPrimary: number;
  exaltedPerDivine: number;
  currencies: Record<string, CurrencyItem>;
  edges: ExchangeEdge[];
  pairsFetchedCount: number;
}

export type LiquidityTier = "High" | "Medium" | "Low";
export type HopMode = "all" | "2-hop" | "3-hop";

export interface ArbitrageLeg {
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  fromImage: string;
  toImage: string;
  inputQty: number;
  outputQty: number;
  rate: number;
  effectiveRate: number;
  goldFee: number;
  goldPerUnit: number;
  volumePrimaryValue: number;
  edgeSource: "direct" | "inferred";
}

export interface ArbitrageRoute {
  id: string;
  hopCount: 2 | 3;
  path: string[];
  startCurrencyId: string;
  startCurrencyName: string;
  budget: number;
  endQty: number;
  netProfit: number;
  netProfitExalt: number;
  netProfitPrimary: number;
  roiPercent: number;
  totalGold: number;
  profitPer1kGold: number;
  profitExaltPer1kGold: number;
  bottleneckVolume: number;
  liquidityTier: LiquidityTier;
  legs: ArbitrageLeg[];
}

export interface ArbitrageParams {
  startCurrencyId: string;
  budget: number;
  hopMode?: HopMode;
  targetSpreadPercent?: number;
  slippagePercent?: number;
  minBottleneckVolume?: number;
  includeNegative?: boolean;
  goldFeeOverrides?: Record<string, number>;
}
