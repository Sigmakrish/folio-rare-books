import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CitationBlock } from "@/components/citation-block";
import { Cover } from "@/components/cover";
import { RightsBadge, SourceBadge } from "@/components/badges";
import { SaveButton } from "@/components/save-button";
import { itemHref, loadItem, normalizeItemId } from "@/lib/item";
import { languageLabel } from "@/lib/languages";
import { sourceLabel } from "@/lib/sources/meta";
import { truncate } from "@/lib/util";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type ItemProps = { params: Promise<{ id: string }> };

const load = cache(loadItem);

export async function generateMetadata({ params }: ItemProps): Promise<Metadata> {
  const { id } = await params;
  const detail = await load(normalizeItemId(id));
  if (!detail) return { title: "Record not found" };

  const { record } = detail;
  const authors = record.creators.slice(0, 3).map((creator) => creator.name).join(", ");
  return {
    title: record.title,
    description: truncate(
      [authors, record.year ? String(record.year) : record.date, record.publisher]
        .filter(Boolean)
        .join(" · ") || `A digitized copy of “${record.title}” via ${sourceLabel(record.source)}.`,
      180,
    ),
  };
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[92px_1fr] gap-3 border-t border-rule/60 py-2 text-[13px]">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-ink-soft">{children}</dd>
    </div>
  );
}

const ACTION =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-rule bg-white/60 px-4 py-2 text-[12.5px] font-medium text-ink-soft transition hover:border-accent/40 hover:bg-white hover:text-accent";

export default async function ItemPage({ params }: ItemProps) {
  const { id } = await params;
  const detail = await load(normalizeItemId(id));
  if (!detail) notFound();

  const { record, copies } = detail;
  const imprint = [record.place, record.publisher].filter(Boolean).join(": ");
  const identifiers = Object.entries(record.identifiers).filter(([, value]) => Boolean(value));

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-8">
      <Link
        href="/search"
        className="text-[12px] text-ink-faint transition hover:text-accent"
      >
        ← Back to search
      </Link>

      <div className="mt-6 grid gap-10 md:grid-cols-[240px_1fr] md:gap-12 lg:grid-cols-[280px_1fr] lg:gap-14">
        <div className="md:sticky md:top-24 md:self-start">
          <Cover
            src={record.thumbnail}
            alt={record.title}
            className="h-[300px] w-full max-w-[200px] shadow-[0_16px_40px_-24px_rgba(60,45,20,0.5)] sm:h-[360px] sm:max-w-[240px] md:h-[390px] md:max-w-[260px]"
          />

          <div className="mt-5 flex flex-col gap-2">
            {record.pdfUrl ? (
              <a
                href={record.pdfUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent"
              >
                Download PDF ↗
              </a>
            ) : null}
            {record.epubUrl ? (
              <a href={record.epubUrl} target="_blank" rel="noreferrer" className={ACTION}>
                Download EPUB ↗
              </a>
            ) : null}
            <a href={record.viewerUrl} target="_blank" rel="noreferrer" className={ACTION}>
              Read on {sourceLabel(record.source)} ↗
            </a>
            <SaveButton
              item={{
                key: `${record.source}:${record.sourceId}`,
                source: record.source,
                sourceId: record.sourceId,
                title: record.title,
                creators: record.creators.map((creator) => creator.name),
                year: record.year,
                thumbnail: record.thumbnail,
                pdfUrl: record.pdfUrl,
                viewerUrl: record.viewerUrl,
                savedAt: 0,
              }}
            />
          </div>

          <div className="mt-5 rounded-md border border-rule/80 bg-white/50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Rights
            </p>
            <div className="mt-2">
              <RightsBadge status={record.rights.status} license={record.rights.license} />
            </div>
            <p className="mt-2.5 text-[12px] leading-relaxed text-ink-soft">
              {record.rights.note ??
                "The source does not state a rights status. Verify with the holding institution before reuse."}
            </p>
            {record.rights.license ? (
              <a
                href={record.rights.license}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block break-all text-[11.5px] text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent"
              >
                Licence terms ↗
              </a>
            ) : null}
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <SourceBadge source={record.source} />
            {record.collection ? (
              <span className="text-[11px] text-ink-faint">{record.collection}</span>
            ) : null}
          </div>

          <h1 className="mt-3 max-w-3xl font-display text-[28px] leading-[1.12] tracking-tight text-ink sm:text-[34px] lg:text-[40px]">
            {record.title}
          </h1>
          {record.subtitle ? (
            <p className="mt-2 max-w-2xl font-display text-[19px] italic leading-snug text-ink-soft">
              {record.subtitle}
            </p>
          ) : null}

          {record.creators.length ? (
            <p className="mt-4 text-[14.5px] text-ink-soft">
              {record.creators.map((creator, index) => (
                <span key={`${creator.name}-${index}`}>
                  {index > 0 ? "; " : ""}
                  <span className="text-ink">{creator.name}</span>
                  {creator.role !== "author" ? (
                    <span className="text-ink-faint"> ({creator.role})</span>
                  ) : null}
                </span>
              ))}
            </p>
          ) : null}

          <p className="mt-2 text-[14px] text-ink-soft">
            {[imprint, record.date ?? record.year].filter(Boolean).join(", ")}
            {record.extent ? <span className="text-ink-faint"> · {record.extent}</span> : null}
          </p>

          {record.description ? (
            <p className="mt-6 max-w-2xl text-[14px] leading-[1.7] text-ink-soft">
              {record.description}
            </p>
          ) : null}

          <dl className="mt-8 max-w-2xl">
            {record.date || record.year ? (
              <MetaRow label="Date">{record.date ?? record.year}</MetaRow>
            ) : null}
            {record.place ? <MetaRow label="Place">{record.place}</MetaRow> : null}
            {record.publisher ? <MetaRow label="Publisher">{record.publisher}</MetaRow> : null}
            {record.language ? (
              <MetaRow label="Language">{languageLabel(record.language)}</MetaRow>
            ) : null}
            {record.extent ? <MetaRow label="Extent">{record.extent}</MetaRow> : null}
            {record.formats.length ? (
              <MetaRow label="Formats">{record.formats.join(" · ")}</MetaRow>
            ) : null}
            {identifiers.length ? (
              <MetaRow label="Identifiers">
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {identifiers.map(([key, value]) => (
                    <span key={key} className="font-mono text-[11.5px] text-ink-soft">
                      <span className="text-ink-faint">{key}</span> {value}
                    </span>
                  ))}
                </div>
              </MetaRow>
            ) : null}
            <MetaRow label="Source">
              <a
                href={record.viewerUrl}
                target="_blank"
                rel="noreferrer"
                className="text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent"
              >
                {sourceLabel(record.source)} ↗
              </a>
            </MetaRow>
          </dl>

          {record.subjects.length ? (
            <div className="mt-6 max-w-2xl">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                Subjects
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {record.subjects.slice(0, 12).map((subject) => (
                  <Link
                    key={subject}
                    href={`/search?q=${encodeURIComponent(subject)}`}
                    className="rounded-full border border-rule bg-white/60 px-2.5 py-1 text-[11.5px] text-ink-soft transition hover:border-accent/40 hover:text-accent"
                  >
                    {subject}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-10 max-w-2xl">
            <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Cite this copy
            </h2>
            <CitationBlock record={record} />
          </div>

          {copies.length ? (
            <section className="mt-12 border-t border-rule pt-6">
              <h2 className="font-display text-xl text-ink">
                Other digitizations of this edition
              </h2>
              <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
                Matched on title, date and catalogue identifiers. Scan quality and rights differ
                between copies — worth comparing before you commit to one.
              </p>

              <ul className="mt-4">
                {copies.map((copy) => (
                  <li
                    key={`${copy.source}:${copy.sourceId}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule/60 py-3"
                  >
                    <SourceBadge source={copy.source} />
                    <Link
                      href={itemHref(copy)}
                      className="min-w-0 flex-1 truncate text-[13px] text-ink transition hover:text-accent"
                    >
                      {copy.title}
                    </Link>
                    <span className="text-[11px] text-ink-faint">
                      {copy.year ?? copy.date ?? "date unknown"}
                    </span>
                    <div className="flex items-center gap-2">
                      {copy.pdfUrl ? (
                        <a
                          href={copy.pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full bg-ink/90 px-3 py-1 text-[10.5px] font-medium text-paper transition hover:bg-accent"
                        >
                          PDF
                        </a>
                      ) : null}
                      <a
                        href={copy.viewerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full border border-rule px-3 py-1 text-[10.5px] text-ink-soft transition hover:border-accent/40 hover:text-accent"
                      >
                        View ↗
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
