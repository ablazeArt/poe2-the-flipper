"use client";

import { useState } from "react";

interface CurrencyBadgeProps {
  id: string;
  name: string;
  image?: string;
  compact?: boolean;
}

export function CurrencyBadge({
  id,
  name,
  image,
  compact = false,
}: CurrencyBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const shortLabel = name.replace(/\s+Orb$/i, "");
  const fallbackInitials = (shortLabel || id).slice(0, 2).toUpperCase();
  const proxiedSrc =
    image && image.startsWith("https://")
      ? `/api/icon?url=${encodeURIComponent(image)}`
      : image;

  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      {proxiedSrc && !imgFailed ? (
        <img
          src={proxiedSrc}
          alt={name}
          width={compact ? 20 : 24}
          height={compact ? 20 : 24}
          onError={() => setImgFailed(true)}
          className="shrink-0 object-contain"
        />
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#2A241E] border border-[#3E352B] text-[10px] font-semibold text-[#D4A44C]"
        >
          {fallbackInitials}
        </span>
      )}
      <span className="truncate font-medium text-[#ECE6DA]" title={name}>
        {compact ? shortLabel : name}
      </span>
    </span>
  );
}
