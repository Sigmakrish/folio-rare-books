import Link from "next/link";
import type { FacetGroup, FacetValue } from "@/lib/facets";
import { buildHref, toggleValue } from "@/lib/query";
import { SOURCE_IDS, type Query, type SourceId } from "@/lib/schema";
import { cx } from "@/lib/util";

function hrefFor(facet: FacetGroup["id"], value: FacetValue, query: Query): string | null {
  switch (facet) {
    case "format":
      return value.value === "pdf" ? buildHref(query, { page: 1, hasPdf: !query.hasPdf }) : null;
    case "era":
      return buildHref(query, { page: 1, eras: toggleValue(query.eras, value.value) });
    case "source": {
      const next = toggleValue(query.sources, value.value as SourceId);
      return buildHref(query, { page: 1, sources: next.length ? next : [...SOURCE_IDS] });
    }
    case "lang":
      return buildHref(query, { page: 1, langs: toggleValue(query.langs, value.value) });
    case "rights":
      return value.value === "public-domain"
        ? buildHref(query, { page: 1, pdOnly: !query.pdOnly })
        : null;
    default:
      return null;
  }
}

function FacetBody({ facets, query }: { facets: FacetGroup[]; query: Query }) {
  const hasFilters =
    query.hasPdf ||
    query.pdOnly ||
    query.eras.length > 0 ||
    query.langs.length > 0 ||
    query.sources.length !== SOURCE_IDS.length;

  return (
    <>
      <div className="flex items-baseline justify-between border-b border-rule/70 pb-2">
        <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
          Refine
        </h2>
        {hasFilters ? (
          <Link
            href={buildHref(query, {
              page: 1,
              hasPdf: false,
              pdOnly: false,
              eras: [],
              langs: [],
              sources: [...SOURCE_IDS],
            })}
            className="text-[11px] text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent"
          >
            Reset
          </Link>
        ) : null}
      </div>

      <div className="space-y-6 pt-4">
        {facets.map((facet) => (
          <section key={facet.id}>
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-ink-faint">
              {facet.label}
            </h3>
            <ul className="mt-2 space-y-0.5">
              {facet.values.map((value) => {
                const href = hrefFor(facet.id, value, query);
                const inner = (
                  <>
                    <span className="min-w-0 flex-1 truncate">{value.label}</span>
                    <span className="tabular-nums text-[11px] text-ink-faint">{value.count}</span>
                  </>
                );

                return (
                  <li key={value.value}>
                    {href ? (
                      <Link
                        href={href}
                        className={cx(
                          "flex items-center gap-2 rounded px-1.5 py-1 transition",
                          value.active
                            ? "bg-accent/10 font-medium text-accent"
                            : "text-ink-soft hover:bg-paper-deep/70 hover:text-ink",
                        )}
                        aria-pressed={value.active}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <span className="flex items-center gap-2 px-1.5 py-1 text-ink-faint">{inner}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export function FacetPanel({ facets, query }: { facets: FacetGroup[]; query: Query }) {
  if (!facets.length) return null;

  const activeFilters =
    query.hasPdf || query.pdOnly || query.eras.length > 0 || query.langs.length > 0;

  return (
    <aside className="text-[13px] md:sticky md:top-24 md:self-start">
      <details
        open={activeFilters}
        className="rounded-lg border border-rule/80 bg-white/50 px-4 py-3 md:hidden"
      >
        <summary className="cursor-pointer select-none text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
          Refine filters
          {activeFilters ? <span className="ml-2 text-accent">active</span> : null}
        </summary>
        <div className="pt-3">
          <FacetBody facets={facets} query={query} />
        </div>
      </details>

      <div className="hidden md:block">
        <FacetBody facets={facets} query={query} />
      </div>
    </aside>
  );
}
