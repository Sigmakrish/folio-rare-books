import type { Metadata } from "next";
import Link from "next/link";
import { FacetPanel } from "@/components/facet-panel";
import { Pagination } from "@/components/pagination";
import { ResultCard } from "@/components/result-card";
import { SearchBar } from "@/components/search-bar";
import { SortBar } from "@/components/sort-bar";
import { SourceStatusList } from "@/components/source-status";
import { parseQuery, toParams } from "@/lib/query";
import { runSearch } from "@/lib/search";
import { SOURCE_IDS } from "@/lib/schema";
import { SOURCE_META } from "@/lib/sources/meta";
import { groupMembers } from "@/lib/dedupe";

export const dynamic = "force-dynamic";
// A live search fans out to five upstreams and can take several seconds on a
// cold serverless instance.
export const maxDuration = 30;

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const { q } = parseQuery(toParams(params));
  return {
    title: q ? `${q} — search` : "Search the rare book index",
    robots: { index: false, follow: true },
  };
}

const EXAMPLES = [
  "Hypnerotomachia Poliphili",
  "Nuremberg Chronicle",
  "Aristotle De Anima",
  "King James Bible 1611",
  "Ptolemy Geographia",
  "Aesop's Fables",
];

const STEPS = [
  {
    title: "One query, five catalogues",
    body: "Every search fans out to the Internet Archive, Gallica, Google Books, Open Library and Project Gutenberg at once.",
  },
  {
    title: "One edition, every scan",
    body: "Records are clustered by OCLC, ISBN, ARK and fuzzy title match, so five digitizations of the same book become one result.",
  },
  {
    title: "Straight to the file",
    body: "Each result links to the holding institution's viewer and, where the scan is open, its PDF. Nothing is proxied or rehosted.",
  },
];

function Hero() {
  return (
    <>
      <section className="mx-auto max-w-3xl pt-10 pb-4 text-center sm:pt-16">
        <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-accent">
          Public-domain digitizations
        </p>
        <h1 className="mt-4 font-display text-[42px] leading-[1.03] tracking-tight text-ink sm:text-[58px]">
          Find the book.
          <br />
          <span className="italic text-accent">Then the scan.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-ink-soft">
          Folio searches five major digitization programmes at once and groups every scan that
          belongs to the same edition — from incunabula to nineteenth-century reprints.
        </p>

        <div className="mx-auto mt-9 max-w-2xl">
          <SearchBar size="lg" />
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {EXAMPLES.map((example) => (
            <Link
              key={example}
              href={`/search?q=${encodeURIComponent(example)}`}
              className="rounded-full border border-rule bg-white/60 px-3.5 py-1.5 text-[12.5px] text-ink-soft transition hover:border-accent/40 hover:bg-white hover:text-accent"
            >
              {example}
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-16 grid gap-x-10 gap-y-8 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <div key={step.title} className="border-t border-rule pt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
              {String(index + 1).padStart(2, "0")}
            </p>
            <h2 className="mt-2 font-display text-lg text-ink">{step.title}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{step.body}</p>
          </div>
        ))}
      </section>

      <section className="mt-16 border-t border-rule pt-8">
        <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
          Indexed sources
        </h2>
        <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {SOURCE_IDS.map((id) => (
            <li key={id} className="flex flex-col gap-0.5">
              <a
                href={SOURCE_META[id].homepage}
                target="_blank"
                rel="noreferrer"
                className="text-[13.5px] font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-accent hover:decoration-accent/50"
              >
                {SOURCE_META[id].label} ↗
              </a>
              <span className="text-[12px] leading-relaxed text-ink-faint">
                {SOURCE_META[id].blurb}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function EmptyState({
  query,
  allFailed,
}: {
  query: ReturnType<typeof parseQuery>;
  allFailed: boolean;
}) {
  if (allFailed) {
    return (
      <div className="mt-8 rounded-lg border border-rule bg-white/50 px-6 py-12 text-center">
        <p className="font-display text-2xl text-ink">The sources are not answering</p>
        <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
          Every upstream catalogue failed or timed out on this request. This is usually temporary
          — try again in a moment.
        </p>
        <Link
          href={`/search?q=${encodeURIComponent(query.q)}`}
          className="mt-6 inline-flex rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent"
        >
          Retry
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-lg border border-dashed border-rule bg-white/40 px-6 py-12 text-center">
      <p className="font-display text-2xl text-ink">No editions matched</p>
      <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
        Try a shorter query, check the spelling, or loosen the filters. Catalogue spelling varies
        wildly — “Hypnerotomachia” may be filed as “Hypnerotomachia Poliphili” or “Poliphili
        Hypnerotomachia”.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link
          href={`/search?q=${encodeURIComponent(query.q)}`}
          className="rounded-full border border-rule bg-white/60 px-4 py-2 text-[12.5px] text-ink-soft transition hover:border-accent/40 hover:text-accent"
        >
          Clear filters
        </Link>
        <Link
          href="/search"
          className="rounded-full border border-rule bg-white/60 px-4 py-2 text-[12.5px] text-ink-soft transition hover:border-accent/40 hover:text-accent"
        >
          New search
        </Link>
      </div>
    </div>
  );
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = parseQuery(toParams(params));
  const results = query.q ? await runSearch(query) : null;

  if (!results) {
    return (
      <main className="mx-auto w-full max-w-6xl px-5 pb-16">
        <Hero />
      </main>
    );
  }

  const scans = results.groups.reduce((sum, group) => sum + groupMembers(group).length, 0);
  const sourcesOk = results.status.filter((entry) => entry.state === "ok").length;
  const allFailed = results.status.length > 0 && sourcesOk === 0;

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-6">
      <div className="mx-auto max-w-3xl">
        <SearchBar defaultValue={query.q} size="sm" />
      </div>

      <div className="mt-8 grid gap-10 md:grid-cols-[188px_1fr] md:gap-12">
        <FacetPanel facets={results.facets} query={query} />

        <section className="min-w-0">
          <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-rule/70 pb-3">
            <div className="min-w-0">
              <p className="whitespace-nowrap text-[13px] text-ink-soft">
                <strong className="font-semibold text-ink">{results.total.toLocaleString("en")}</strong>{" "}
                {results.total === 1 ? "edition" : "editions"}
                {scans > 0 ? (
                  <>
                    <span className="text-ink-faint"> · </span>
                    {scans.toLocaleString("en")} scans
                  </>
                ) : null}
                <span className="text-ink-faint"> · </span>
                <span className="text-ink-faint">
                  {results.cached
                    ? "cached"
                    : results.tookMs < 1000
                      ? `${results.tookMs} ms`
                      : `${(results.tookMs / 1000).toFixed(1)} s`}
                </span>
              </p>
            </div>
            <SortBar query={query} />
          </header>

          <div className="mt-3">
            <SourceStatusList status={results.status} />
          </div>

          {results.groups.length ? (
            <ol className="mt-3">
              {results.groups.map((group) => (
                <li key={group.id}>
                  <ResultCard group={group} />
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState query={query} allFailed={allFailed} />
          )}

          <Pagination query={query} total={results.total} pageCount={results.pageCount} />
        </section>
      </div>
    </main>
  );
}
