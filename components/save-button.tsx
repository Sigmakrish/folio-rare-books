"use client";

import { useEffect, useState } from "react";
import { isSaved, subscribeSaved, toggleSaved, type SavedItem } from "@/lib/saved";
import { cx } from "@/lib/util";

export function SaveButton({ item, compact = false }: { item: SavedItem; compact?: boolean }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(isSaved(item.key));
    sync();
    return subscribeSaved(sync);
  }, [item.key]);

  const onClick = () => setSaved(toggleSaved(item));

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={saved ? "Remove from saved" : "Save this book"}
        title={saved ? "Remove from saved" : "Save this book"}
        className={cx(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition",
          saved
            ? "border-accent/40 bg-accent/10 text-accent"
            : "border-rule bg-white/60 text-ink-faint hover:border-accent/40 hover:text-accent",
        )}
      >
        <span aria-hidden="true" className="text-[15px] leading-none">
          {saved ? "★" : "☆"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      className={cx(
        "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-medium transition",
        saved
          ? "border-accent/40 bg-accent/10 text-accent"
          : "border-rule bg-white/60 text-ink-soft hover:border-accent/40 hover:text-accent",
      )}
    >
      <span aria-hidden="true">{saved ? "★" : "☆"}</span>
      {saved ? "Saved" : "Save"}
    </button>
  );
}
