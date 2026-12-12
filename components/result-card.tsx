import Link from "next/link";
import type { EditionGroup } from "@/lib/dedupe";
import { bestRights, groupMembers } from "@/lib/dedupe";
import { itemHref } from "@/lib/item";
import { languageLabel } from "@/lib/languages";
import { Cover } from "./cover";
import { RightsBadge, SourceBadge } from "./badges";
import { SaveButton } from "./save-button";

const ACTION =
  "inline-flex items-center gap-1.5 rounded-full border border-rule bg-white/60 px-4 py-1.5 text-xs font-medium text-ink-soft transition hover:border-accent/40 hover:bg-white hover:text-accent";

export function ResultCard({ group }: { group: EditionGroup }) {
  const primary = group.primary;
  const members = groupMembers(group);
  const rights = bestRights(group);

  const pdf = members.find((member) => member.pdfUrl)?.pdfUrl;
  const epub = members.find((member) => member.epubUrl)?.epubUrl;
  const href = itemHref(primary);

  const creators = primary.creators.slice(0, 3).map((creator) => creator.name);
  const yearLabel = primary.year ?? primary.date;
  const imprint = [primary.place, primary.publisher].filter(Boolean).join(", ");
  const languages = Array.from(
    new Set(members.map((member) => member.language).filter(Boolean) as string[]),
  );

  const sourceCount = new Set(members.map((member) => member.source)).size;

  return (
    <article className="group grid grid-cols-[86px_1fr] gap-5 border-t border-rule/70 py-6 sm:grid-cols-[104px_1fr] sm:gap-6">
      <Link href={href} className="block self-start" tabIndex={-1} aria-hidden="true">
        <Cover
          src={primary.thumbnail}
          alt={primary.title}
          className="h-[129px] w-[86px] transition group-hover:border-accent/30 sm:h-[156px] sm:w-[104px]"
        />
      </Link>

      <div className="min-w-0">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-[19px] leading-[1.25] tracking-tight text-ink sm:text-[21px]">
              <Link
                href={href}
                className="decoration-rule decoration-1 underline-offset-[5px] transition hover:text-accent hover:underline"
              >
                {primary.title}
              </Link>
            </h3>
            {primary.subtitle ? (
              <p className="mt-0.5 line-clamp-1 font-display text-[15px] italic text-ink-soft">
                {primary.subtitle}
              </p>
            ) : null}
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
              {creators.length ? creators.join(" · ") : "Author unknown"}
              {yearLabel || imprint ? (
                <span className="text-ink-faint"> — {[yearLabel, imprint].filter(Boolean).join(", ")}</span>
              ) : null}
            </p>
          </div>

          <SaveButton
            compact
            item={{
              key: group.id,
              source: primary.source,
              sourceId: primary.sourceId,
              title: primary.title,
              creators: creators,
              year: primary.year,
              thumbnail: primary.thumbnail,
              pdfUrl: pdf,
              viewerUrl: primary.viewerUrl,
              savedAt: 0,
            }}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <SourceBadge source={primary.source} />
          <RightsBadge status={rights.status} license={rights.license} />
          {members.length > 1 ? (
            <span className="text-[11px] text-ink-faint">
              {members.length} scans
              {sourceCount > 1 ? ` · ${sourceCount} sources` : ""}
            </span>
          ) : null}
          {languages.slice(0, 2).map((language) => (
            <span key={language} className="text-[11px] text-ink-faint">
              {languageLabel(language)}
            </span>
          ))}
          {primary.formats.includes("TXT") ? (
            <span className="text-[11px] text-ink-faint">Full text</span>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {pdf ? (
            <a
              href={pdf}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-paper transition hover:bg-accent"
            >
              Download PDF
            </a>
          ) : null}
          {epub ? (
            <a href={epub} target="_blank" rel="noreferrer" className={ACTION}>
              EPUB
            </a>
          ) : null}
          <a href={primary.viewerUrl} target="_blank" rel="noreferrer" className={ACTION}>
            Read online <span aria-hidden="true">↗</span>
          </a>
          <Link href={href} className={ACTION}>
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}
