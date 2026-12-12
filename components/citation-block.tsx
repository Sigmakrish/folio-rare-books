"use client";

import { useState } from "react";
import { CITATION_STYLES, cite, type CitationStyle } from "@/lib/citations";
import type { BookRecord } from "@/lib/schema";
import { cx } from "@/lib/util";
import { CopyButton } from "./copy-button";

export function CitationBlock({ record }: { record: BookRecord }) {
  const [style, setStyle] = useState<CitationStyle>("bibtex");
  const value = cite(record, style);

  return (
    <section>
      <div className="flex flex-wrap items-center gap-1">
        {CITATION_STYLES.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setStyle(option.id)}
            aria-pressed={style === option.id}
            className={cx(
              "rounded-full px-2.5 py-1 text-[11px] font-medium transition",
              style === option.id
                ? "bg-ink text-paper"
                : "text-ink-soft hover:bg-paper-deep hover:text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="relative mt-2">
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-rule/80 bg-white/70 p-3.5 pr-20 font-mono text-[11.5px] leading-relaxed text-ink-soft">
          {value}
        </pre>
        <div className="absolute right-2 top-2">
          <CopyButton value={value} />
        </div>
      </div>
    </section>
  );
}
