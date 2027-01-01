"use client";

import { useEffect, useRef } from "react";
import {
  DEFAULT_FALLBACK_GOLD_FEE,
  getGoldFeePerUnit,
} from "@/lib/gold-fees";
import type { Copy } from "@/lib/i18n";
import type { CurrencyItem } from "@/lib/types";
import { CurrencyBadge } from "./CurrencyBadge";

interface GoldFeeDrawerProps {
  open: boolean;
  onClose: () => void;
  currencies: CurrencyItem[];
  overrides: Record<string, number>;
  onChangeOverride: (currencyId: string, value: number | null) => void;
  onResetAll: () => void;
  t: Copy;
}

export function GoldFeeDrawer({
  open,
  onClose,
  currencies,
  overrides,
  onChangeOverride,
  onResetAll,
  t,
}: GoldFeeDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sortedCurrencies = [...currencies].sort(
    (a, b) => b.volumePrimaryValue - a.volumePrimaryValue
  );
  const overrideCount = Object.keys(overrides).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gold-fee-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#2E2822] bg-[#141210] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#2E2822] px-5 py-4">
          <div>
            <h2
              id="gold-fee-drawer-title"
              className="font-display text-lg font-semibold tracking-wide text-[#ECE6DA]"
            >
              {t.drawerTitle}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#B8AE9E]">
              {t.drawerDesc}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t.drawerCloseAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-[#352E27] bg-[#1C1915] text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#24201B] bg-[#1A1714] px-5 py-3 text-xs">
          <span className="text-[#B8AE9E]">
            {t.drawerFallbackLabel}{" "}
            <strong className="font-mono-num text-[#ECE6DA]">
              {DEFAULT_FALLBACK_GOLD_FEE} Gold / unit
            </strong>
          </span>
          <button
            type="button"
            onClick={onResetAll}
            disabled={overrideCount === 0}
            className="min-h-[36px] rounded border border-[#3A322A] px-3 py-1.5 text-xs font-medium text-[#ECE6DA] transition-colors hover:border-[#D4A44C] hover:text-[#E5B85C] disabled:opacity-40"
          >
            {t.drawerResetAll(overrideCount)}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          {sortedCurrencies.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#B8AE9E]">
              {t.drawerEmpty}
            </p>
          ) : (
            <ul className="divide-y divide-[#221E1A]">
              {sortedCurrencies.map((currency) => {
                const defaultFee = getGoldFeePerUnit(
                  currency.id,
                  undefined,
                  currency.category
                );
                const hasOverride = typeof overrides[currency.id] === "number";
                const currentValue = hasOverride
                  ? overrides[currency.id]
                  : defaultFee;

                return (
                  <li
                    key={currency.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <CurrencyBadge
                        id={currency.id}
                        name={currency.name}
                        image={currency.image}
                        compact
                      />
                      <div className="mt-0.5 text-[11px] text-[#A59B8C]">
                        {t.drawerDefaultFee(defaultFee, hasOverride)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`gold-fee-${currency.id}`}
                        className="sr-only"
                      >
                        {t.drawerInputAria(currency.name)}
                      </label>
                      <input
                        id={`gold-fee-${currency.id}`}
                        type="number"
                        min={0}
                        step={5}
                        value={currentValue}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === "") {
                            onChangeOverride(currency.id, null);
                            return;
                          }
                          const parsed = Number(raw);
                          if (Number.isFinite(parsed) && parsed >= 0) {
                            onChangeOverride(currency.id, parsed);
                          }
                        }}
                        className="font-mono-num h-11 w-24 rounded border border-[#352E27] bg-[#0E0D0B] px-3 text-right text-sm text-[#ECE6DA] focus:border-[#D4A44C]"
                      />
                      <span className="text-xs text-[#B8AE9E]">G</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
