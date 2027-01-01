import { memoryCache } from "./cache";
import { normalizeCategory, type ExchangeCategoryId } from "./categories";
import type {
  CurrencyItem,
  ExchangeEdge,
  LeagueInfo,
  MarketSnapshot,
} from "./types";

const POE_NINJA_BASE = "https://poe.ninja";
const POE_CDN_BASE = "https://web.poecdn.com";
const USER_AGENT = "poe2-the-flipper/0.1 (Multi-Category Arbitrage Scanner)";

const LEAGUES_TTL_MS = 30 * 60 * 1000; // 30 minutes
const SNAPSHOT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CURRENCY_DETAILS = 24;
const MAX_CATEGORY_DETAILS = 20;
const CONCURRENCY_LIMIT = 6;
const ANCHOR_CURRENCY_IDS = ["divine", "exalted", "chaos"] as const;

interface RawOverviewItem {
  id: string;
  name: string;
  image?: string;
  category?: string;
  detailsId?: string;
}

interface RawOverviewLine {
  id: string;
  primaryValue: number;
  volumePrimaryValue: number;
  maxVolumeCurrency?: string;
  maxVolumeRate?: number;
  sparkline?: {
    totalChange?: number;
    data?: number[];
  };
}

interface RawOverviewResponse {
  core?: {
    items?: RawOverviewItem[];
    rates?: Record<string, number>;
    primary?: string;
    secondary?: string;
  };
  items?: RawOverviewItem[];
  lines?: RawOverviewLine[];
}

interface RawDetailsPair {
  id: string;
  rate: number;
  volumePrimaryValue: number;
}

interface RawDetailsResponse {
  item?: RawOverviewItem;
  pairs?: RawDetailsPair[];
}

interface AnchorBundle {
  primaryCurrency: string;
  secondaryCurrency: string;
  exaltedPerPrimary: number;
  exaltedPerDivine: number;
  currencies: Record<string, CurrencyItem>;
  anchorEdges: ExchangeEdge[];
}

function resolveImageUrl(path?: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/")) return `${POE_CDN_BASE}${path}`;
  return `${POE_CDN_BASE}/${path}`;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`poe.ninja responded ${res.status} for ${url}`);
  }
  return (await res.json()) as T;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => runWorker()
  );
  await Promise.all(workers);
  return results;
}

function parseOverviewItems(
  overview: RawOverviewResponse,
  category: ExchangeCategoryId
): Record<string, CurrencyItem> {
  const metaById = new Map<string, RawOverviewItem>();
  for (const item of overview.core?.items ?? []) {
    metaById.set(item.id, item);
  }
  for (const item of overview.items ?? []) {
    metaById.set(item.id, item);
  }

  const items: Record<string, CurrencyItem> = {};
  for (const line of overview.lines ?? []) {
    const meta = metaById.get(line.id);
    items[line.id] = {
      id: line.id,
      name: meta?.name ?? line.id,
      detailsId: meta?.detailsId ?? line.id,
      category,
      image: resolveImageUrl(meta?.image),
      primaryValue: Number(line.primaryValue) || 0,
      volumePrimaryValue: Number(line.volumePrimaryValue) || 0,
      maxVolumeCurrency: line.maxVolumeCurrency ?? "",
      maxVolumeRate: Number(line.maxVolumeRate) || 0,
      sparklineChange:
        typeof line.sparkline?.totalChange === "number"
          ? line.sparkline.totalChange
          : null,
    };
  }

  // Ensure core items are present for Currency overview
  if (category === "Currency") {
    for (const coreItem of overview.core?.items ?? []) {
      if (!items[coreItem.id]) {
        const rateFromPrimary = overview.core?.rates?.[coreItem.id];
        const primaryValue =
          coreItem.id === overview.core?.primary
            ? 1
            : rateFromPrimary && rateFromPrimary > 0
              ? 1 / rateFromPrimary
              : 0;
        items[coreItem.id] = {
          id: coreItem.id,
          name: coreItem.name,
          detailsId: coreItem.detailsId ?? coreItem.id,
          category: "Currency",
          image: resolveImageUrl(coreItem.image),
          primaryValue,
          volumePrimaryValue: 0,
          maxVolumeCurrency: "",
          maxVolumeRate: 0,
          sparklineChange: null,
        };
      }
    }
  }

  return items;
}

async function fetchAnchorBundle(
  league: string,
  forceRefresh: boolean
): Promise<AnchorBundle> {
  const cacheKey = `poe2:anchors:${league}`;
  if (!forceRefresh) {
    const cached = memoryCache.get<AnchorBundle>(cacheKey);
    if (cached) return cached;
  }

  const overviewUrl = `${POE_NINJA_BASE}/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(
    league
  )}&type=Currency`;
  const overview = await fetchJson<RawOverviewResponse>(overviewUrl);
  const currencies = parseOverviewItems(overview, "Currency");

  const primaryCurrency = overview.core?.primary ?? "divine";
  const secondaryCurrency = overview.core?.secondary ?? "chaos";
  const exaltedPerPrimary =
    primaryCurrency === "exalted"
      ? 1
      : (overview.core?.rates?.exalted ??
        (currencies.exalted?.primaryValue
          ? 1 / currencies.exalted.primaryValue
          : 1));

  let exaltedPerDivine = 0;
  if (primaryCurrency === "divine") {
    exaltedPerDivine = exaltedPerPrimary;
  } else if (primaryCurrency === "exalted") {
    const divineRate = overview.core?.rates?.divine;
    if (divineRate && divineRate > 0) {
      exaltedPerDivine = 1 / divineRate;
    } else if (
      currencies.divine?.primaryValue &&
      currencies.divine.primaryValue > 0
    ) {
      exaltedPerDivine = currencies.divine.primaryValue;
    }
  } else if (
    currencies.divine?.primaryValue &&
    currencies.divine.primaryValue > 0
  ) {
    exaltedPerDivine = currencies.divine.primaryValue * exaltedPerPrimary;
  }

  const anchorTargets = ANCHOR_CURRENCY_IDS.map((id) => currencies[id]).filter(
    (c): c is CurrencyItem => Boolean(c && c.detailsId)
  );

  const anchorEdges: ExchangeEdge[] = [];
  await mapWithConcurrency(anchorTargets, CONCURRENCY_LIMIT, async (currency) => {
    try {
      const detailsUrl = `${POE_NINJA_BASE}/poe2/api/economy/exchange/current/details?league=${encodeURIComponent(
        league
      )}&type=Currency&id=${encodeURIComponent(currency.detailsId)}`;
      const details = await fetchJson<RawDetailsResponse>(detailsUrl);
      if (details.item && currencies[currency.id]) {
        currencies[currency.id].name =
          details.item.name || currencies[currency.id].name;
        if (details.item.image) {
          currencies[currency.id].image = resolveImageUrl(details.item.image);
        }
      }
      for (const pair of details.pairs ?? []) {
        if (!pair.id || !Number.isFinite(pair.rate) || pair.rate <= 0) continue;
        if (!currencies[pair.id]) continue;
        anchorEdges.push({
          from: currency.id,
          to: pair.id,
          rate: pair.rate,
          volumePrimaryValue: Number(pair.volumePrimaryValue) || 0,
          source: "direct",
        });
      }
    } catch {
      // Ignore single anchor failure
    }
  });

  const bundle: AnchorBundle = {
    primaryCurrency,
    secondaryCurrency,
    exaltedPerPrimary,
    exaltedPerDivine,
    currencies,
    anchorEdges,
  };

  memoryCache.set(cacheKey, bundle, SNAPSHOT_TTL_MS);
  return bundle;
}

export async function fetchLeagues(forceRefresh = false): Promise<LeagueInfo[]> {
  const cacheKey = "poe2:leagues";
  if (!forceRefresh) {
    const cached = memoryCache.get<LeagueInfo[]>(cacheKey);
    if (cached) return cached;
  }

  const data = await fetchJson<LeagueInfo[]>(
    `${POE_NINJA_BASE}/poe2/api/economy/leagues`
  );
  const leagues = Array.isArray(data) ? data : [];
  memoryCache.set(cacheKey, leagues, LEAGUES_TTL_MS);
  return leagues;
}

export async function fetchMarketSnapshot(
  league: string,
  rawCategory: string = "Currency",
  forceRefresh = false
): Promise<MarketSnapshot> {
  const category = normalizeCategory(rawCategory);
  const cacheKey = `poe2:snapshot:${league}:${category}`;
  if (!forceRefresh) {
    const cached = memoryCache.get<MarketSnapshot>(cacheKey);
    if (cached) return cached;
  }

  const anchor = await fetchAnchorBundle(league, forceRefresh);
  const currencies: Record<string, CurrencyItem> = {};
  for (const [id, item] of Object.entries(anchor.currencies)) {
    currencies[id] = { ...item };
  }

  const edgeMap = new Map<string, ExchangeEdge>();
  let pairsFetchedCount = 0;

  // Seed anchor edges (e.g. Exalted <-> Chaos <-> Divine)
  for (const edge of anchor.anchorEdges) {
    const key = `${edge.from}->${edge.to}`;
    edgeMap.set(key, edge);
    pairsFetchedCount++;
  }

  let targets: CurrencyItem[] = [];
  if (category === "Currency") {
    const anchorSet = new Set<string>(ANCHOR_CURRENCY_IDS);
    const prioritizedIds = new Set<string>([
      "annul",
      "alch",
      "vaal",
      "regal",
      "chance",
    ]);
    const sorted = Object.values(currencies)
      .filter((c) => c.volumePrimaryValue > 0 && c.detailsId && !anchorSet.has(c.id))
      .sort((a, b) => b.volumePrimaryValue - a.volumePrimaryValue);

    const seen = new Set<string>();
    for (const c of sorted) {
      if (prioritizedIds.has(c.id) && !seen.has(c.id)) {
        targets.push(c);
        seen.add(c.id);
      }
    }
    for (const c of sorted) {
      if (targets.length >= MAX_CURRENCY_DETAILS - ANCHOR_CURRENCY_IDS.length) break;
      if (!seen.has(c.id)) {
        targets.push(c);
        seen.add(c.id);
      }
    }
  } else {
    const categoryOverviewUrl = `${POE_NINJA_BASE}/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(
      league
    )}&type=${encodeURIComponent(category)}`;
    const categoryOverview = await fetchJson<RawOverviewResponse>(
      categoryOverviewUrl
    );
    const categoryItems = parseOverviewItems(categoryOverview, category);

    for (const [id, item] of Object.entries(categoryItems)) {
      currencies[id] = item;
    }

    targets = Object.values(categoryItems)
      .filter((c) => c.volumePrimaryValue > 0 && c.detailsId)
      .sort((a, b) => b.volumePrimaryValue - a.volumePrimaryValue)
      .slice(0, MAX_CATEGORY_DETAILS);
  }

  await mapWithConcurrency(targets, CONCURRENCY_LIMIT, async (item) => {
    try {
      const detailsUrl = `${POE_NINJA_BASE}/poe2/api/economy/exchange/current/details?league=${encodeURIComponent(
        league
      )}&type=${encodeURIComponent(category)}&id=${encodeURIComponent(
        item.detailsId
      )}`;
      const details = await fetchJson<RawDetailsResponse>(detailsUrl);

      if (details.item && currencies[item.id]) {
        currencies[item.id].name = details.item.name || currencies[item.id].name;
        if (details.item.image) {
          currencies[item.id].image = resolveImageUrl(details.item.image);
        }
      }

      for (const pair of details.pairs ?? []) {
        if (!pair.id || !Number.isFinite(pair.rate) || pair.rate <= 0) continue;
        if (!currencies[pair.id]) continue;

        const key = `${item.id}->${pair.id}`;
        edgeMap.set(key, {
          from: item.id,
          to: pair.id,
          rate: pair.rate,
          volumePrimaryValue: Number(pair.volumePrimaryValue) || 0,
          source: "direct",
        });
        pairsFetchedCount++;
      }
    } catch {
      // Skip individual detail failure without breaking scan
    }
  });

  // Add inferred reverse edges when a direct reverse edge was not observed
  const directEdges = Array.from(edgeMap.values());
  for (const edge of directEdges) {
    const reverseKey = `${edge.to}->${edge.from}`;
    if (!edgeMap.has(reverseKey) && edge.rate > 0) {
      edgeMap.set(reverseKey, {
        from: edge.to,
        to: edge.from,
        rate: 1 / edge.rate,
        volumePrimaryValue: edge.volumePrimaryValue,
        source: "inferred",
      });
    }
  }

  const snapshot: MarketSnapshot = {
    league,
    category,
    fetchedAt: new Date().toISOString(),
    primaryCurrency: anchor.primaryCurrency,
    secondaryCurrency: anchor.secondaryCurrency,
    exaltedPerPrimary: anchor.exaltedPerPrimary,
    exaltedPerDivine: anchor.exaltedPerDivine,
    currencies,
    edges: Array.from(edgeMap.values()),
    pairsFetchedCount,
  };

  memoryCache.set(cacheKey, snapshot, SNAPSHOT_TTL_MS);
  return snapshot;
}
