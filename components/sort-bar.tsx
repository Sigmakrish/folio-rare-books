import Link from "next/link";
import { buildHref, sortLabel } from "@/lib/query";
import { SORTS, type Query } from "@/lib/schema";
import { cx } from "@/lib/util";

export function SortBar({ query }: { query: Query }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px]">
      <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-ink-faint">
        Sort
      </span>
      <div className="flex flex-wrap items-center gap-1">
        {SORTS.map((sort) => (
          <Link
            key={sort}
            href={buildHref(query, { sort, page: 1 })}
            className={cx(
              "rounded-full px-2.5 py-1 transition",
              query.sort === sort
                ? "bg-ink text-paper"
                : "text-ink-soft hover:bg-paper-deep hover:text-ink",
            )}
          >
            {sortLabel(sort)}
          </Link>
        ))}
      </div>
    </div>
  );
}
