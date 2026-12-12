"use client";

import { useState } from "react";
import { cx } from "@/lib/util";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onClick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition",
        copied
          ? "border-moss/40 bg-moss/10 text-moss"
          : "border-rule bg-white/60 text-ink-soft hover:border-accent/40 hover:text-accent",
      )}
    >
      {copied ? "Copied" : label}
    </button>
  );
}
