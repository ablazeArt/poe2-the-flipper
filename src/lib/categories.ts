export const EXCHANGE_CATEGORIES = [
  { id: "Currency", labelEn: "Currency", labelTh: "Currency" },
  { id: "Fragments", labelEn: "Fragments", labelTh: "Fragments" },
  { id: "Ritual", labelEn: "Omens", labelTh: "Omens (Ritual)" },
  { id: "SoulCores", labelEn: "Soul Cores", labelTh: "Soul Cores" },
  { id: "Runes", labelEn: "Runes", labelTh: "Runes" },
  { id: "Essences", labelEn: "Essences", labelTh: "Essences" },
  { id: "Breach", labelEn: "Catalysts", labelTh: "Catalysts (Breach)" },
  { id: "Delirium", labelEn: "Delirium", labelTh: "Delirium" },
  { id: "Expedition", labelEn: "Expedition", labelTh: "Expedition" },
  { id: "Abyss", labelEn: "Abyss", labelTh: "Abyss" },
  { id: "Idols", labelEn: "Idols", labelTh: "Idols" },
  { id: "UncutGems", labelEn: "Uncut Gems", labelTh: "Uncut Gems" },
] as const;

export type ExchangeCategoryId = (typeof EXCHANGE_CATEGORIES)[number]["id"];

export const VALID_CATEGORY_IDS = new Set<string>(
  EXCHANGE_CATEGORIES.map((c) => c.id)
);

export function normalizeCategory(raw?: string | null): ExchangeCategoryId {
  if (raw && VALID_CATEGORY_IDS.has(raw)) {
    return raw as ExchangeCategoryId;
  }
  return "Currency";
}
