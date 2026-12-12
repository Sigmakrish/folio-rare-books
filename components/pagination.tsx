import Link from "next/link";
import { buildHref } from "@/lib/query";
import type { Query } from "@/lib/schema";
import { cx } from "@/lib/util";

function pageWindow(current: number, total: number): Array<number | "gap"> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = new Set<number>([1, total, current, current - 1, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((page) => pages.add(page));
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((page) => pages.add(page));

  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const result: Array<number | "gap"> = [];
  for (let index = 0; index < sorted.length; index += 1) {
    if (index > 0 && sorted[index] - sorted[index - 1] > 1) result.push("gap");
    result.push(sorted[index]);
  }
  return result;
}

const BASE =
  "flex h-9 min-w-9 items-center justify-center rounded-full border px-3 text-[13px] transition";

export function Pagination({
  query,
  total,
  pageCount,
}: {
  query: Query;
  total: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav className="mt-10 flex flex-col items-center gap-3" aria-label="Pagination">
      <div className="flex items-center gap-1.5">
        {query.page > 1 ? (
          <Link
            href={buildHref(query, { page: query.page - 1 })}
            className={cx(BASE, "border-rule bg-white/60 text-ink-soft hover:border-accent/40 hover:text-accent")}
            rel="prev"
          >
            ← Prev
          </Link>
        ) : (
          <span className={cx(BASE, "border-rule/50 text-ink-faint/50")}>← Prev</span>
        )}

        {pageWindow(query.page, pageCount).map((page, index) =>
          page === "gap" ? (
            <span key={`gap-${index}`} className="px-1 text-ink-faint">
              …
            </span>
          ) : (
            <Link
              key={page}
              href={buildHref(query, { page })}
              aria-current={page === query.page ? "page" : undefined}
              className={cx(
                BASE,
                page === query.page
                  ? "border-ink bg-ink font-medium text-paper"
                  : "border-rule bg-white/60 text-ink-soft hover:border-accent/40 hover:text-accent",
              )}
            >
              {page}
            </Link>
          ),
        )}

        {query.page < pageCount ? (
          <Link
            href={buildHref(query, { page: query.page + 1 })}
            className={cx(BASE, "border-rule bg-white/60 text-ink-soft hover:border-accent/40 hover:text-accent")}
            rel="next"
          >
            Next →
          </Link>
        ) : (
          <span className={cx(BASE, "border-rule/50 text-ink-faint/50")}>Next →</span>
        )}
      </div>
      <p className="text-[11px] text-ink-faint">
        {total.toLocaleString("en")} editions · page {query.page} of {pageCount}
      </p>
    </nav>
  );
}
