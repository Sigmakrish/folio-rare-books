"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readSaved, removeSaved, subscribeSaved, type SavedItem } from "@/lib/saved";
import { Cover } from "./cover";
import { CopyButton } from "./copy-button";

export function SavedList() {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setItems(readSaved());
    sync();
    setReady(true);
    return subscribeSaved(sync);
  }, []);

  if (!ready) {
    return <p className="mt-8 text-sm text-ink-faint">Loading saved books…</p>;
  }

  if (!items.length) {
    return (
      <div className="mt-10 rounded-lg border border-dashed border-rule bg-white/40 px-6 py-14 text-center">
        <p className="font-display text-2xl text-ink">Nothing saved yet</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          Press the star on any result to keep it here. Saved books live in this browser only —
          no account, no server.
        </p>
        <Link
          href="/search"
          className="mt-6 inline-flex rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent"
        >
          Start searching
        </Link>
      </div>
    );
  }

  const allBibtex = items
    .map(
      (item, index) =>
        `@book{folio${index + 1},\n  title = {${item.title}},\n  author = {${item.creators.join(" and ")}},\n  year = {${item.year ?? "n.d."}},\n  url = {${item.viewerUrl}}\n}`,
    )
    .join("\n\n");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-soft">
          {items.length} {items.length === 1 ? "book" : "books"} saved in this browser.
        </p>
        <CopyButton value={allBibtex} label="Copy all as BibTeX" />
      </div>

      <ul className="mt-6">
        {items.map((item) => (
          <li
            key={item.key}
            className="grid grid-cols-[62px_1fr_auto] items-start gap-4 border-t border-rule/70 py-5 sm:grid-cols-[76px_1fr_auto] sm:gap-5"
          >
            <Link href={`/item/${encodeURIComponent(item.key)}`}>
              <Cover
                src={item.thumbnail}
                alt={item.title}
                className="h-[93px] w-[62px] sm:h-[114px] sm:w-[76px]"
              />
            </Link>

            <div className="min-w-0">
              <h3 className="font-display text-[18px] leading-tight text-ink">
                <Link href={`/item/${encodeURIComponent(item.key)}`} className="hover:text-accent">
                  {item.title}
                </Link>
              </h3>
              <p className="mt-1 text-[12.5px] text-ink-soft">
                {item.creators.slice(0, 3).join(" · ") || "Author unknown"}
                {item.year ? ` — ${item.year}` : ""}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {item.pdfUrl ? (
                  <a
                    href={item.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full bg-ink px-3.5 py-1.5 text-[11px] font-medium text-paper transition hover:bg-accent"
                  >
                    PDF
                  </a>
                ) : null}
                <a
                  href={item.viewerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-rule px-3.5 py-1.5 text-[11px] text-ink-soft transition hover:border-accent/40 hover:text-accent"
                >
                  Read online ↗
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={() => removeSaved(item.key)}
              className="text-[11px] text-ink-faint underline decoration-rule underline-offset-4 transition hover:text-accent"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
