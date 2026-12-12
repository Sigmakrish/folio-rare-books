import { fetchText } from "@/lib/http";
import type { BookDraft } from "@/lib/schema";
import { clean, truncate } from "@/lib/util";
import { asNodes, attr, dig, xmlParser as parser, xmlText, xmlTexts } from "@/lib/xml";
import type { AdapterContext, AdapterResult, SourceAdapter } from "./types";

const BASE = "https://www.gutenberg.org";
const PAGE_SIZE = 25;

function buildSearchUrl(query: string, page: number): string {
  const params = new URLSearchParams();
  params.set("query", query);
  if (page > 1) params.set("start_index", String((page - 1) * PAGE_SIZE + 1));
  return `${BASE}/ebooks/search.opds/?${params.toString()}`;
}

/** The search feed gives title + author string only; formats are predictable URLs. */
function entryToDraft(entry: unknown): BookDraft | null {
  const id = xmlText(dig(entry, ["id"]));
  if (!id) return null;

  const match = id.match(/\/ebooks\/(\d+)\.opds$/);
  if (!match) return null; // section links ("Authors", "Subjects") are not books
  const number = match[1];

  const title = xmlText(dig(entry, ["title"]));
  if (!title) return null;

  // Content is the author's display name in the search feed.
  const authorLine = xmlText(dig(entry, ["content"]));
  const author = authorLine && authorLine.length <= 160 ? authorLine : undefined;

  return {
    source: "gutenberg",
    sourceId: number,
    title: truncate(title, 700) as string,
    creators: author
      ? [{ name: author, role: "author" as const }]
      : [],
    publisher: "Project Gutenberg",
    identifiers: {},
    thumbnail: `https://www.gutenberg.org/cache/epub/${number}/pg${number}.cover.medium.jpg`,
    viewerUrl: `${BASE}/ebooks/${number}`,
    epubUrl: `${BASE}/ebooks/${number}.epub3.images`,
    formats: ["EPUB", "HTML"],
    rights: {
      status: "public-domain",
      note: "Project Gutenberg texts are public domain in the United States; local copyright may differ.",
    },
    textAvailable: true,
  };
}

async function search(context: AdapterContext): Promise<AdapterResult> {
  if (!context.query.q.trim()) return { records: [] };

  const xml = await fetchText(buildSearchUrl(context.query.q, context.query.page), {
    signal: context.signal,
    timeoutMs: 8000,
    accept: "application/atom+xml, application/xml;q=0.9, */*;q=0.8",
  });

  const feed = parser.parse(xml) as unknown;
  const entries = asNodes(dig(feed, ["feed", "entry"]));
  const records = entries
    .map(entryToDraft)
    .filter((record): record is BookDraft => record !== null);

  const totalRaw = xmlText(dig(feed, ["feed", "totalResults"]));
  const total = totalRaw ? Number(totalRaw) : records.length;

  return { records, total: Number.isFinite(total) ? total : records.length };
}

async function getById(sourceId: string, signal: AbortSignal): Promise<BookDraft | null> {
  const number = sourceId.replace(/\D/g, "");
  if (!number) return null;

  try {
    const xml = await fetchText(`${BASE}/ebooks/${number}.opds`, {
      signal,
      timeoutMs: 8000,
      accept: "application/atom+xml, application/xml",
    });

    const parsed = parser.parse(xml) as unknown;
    const entry = asNodes(dig(parsed, ["feed", "entry"]))[0];
    const title = xmlText(dig(entry, ["title"]));
    if (!title) return null;

    // The xhtml content block carries labelled paragraphs; regex is the pragmatic parser.
    const raw: string = xml;
    const grab = (label: string) => {
      const match = raw.match(new RegExp(`${label}:\\s*([^\\n<]+)`, "i"));
      return match ? clean(match[1]) : undefined;
    };
    const summary = raw.match(/Summary:\s*([\s\S]*?)<\/p>/i)?.[1];

    const links = asNodes(dig(entry, ["link"]));
    const acquisition = (type: string, preferImages = false) => {
      const candidates = links.filter(
        (link) => attr(link, "rel") === "http://opds-spec.org/acquisition" && attr(link, "type") === type,
      );
      const preferred = preferImages
        ? candidates.find((link) => /image/i.test(attr(link, "title") ?? ""))
        : undefined;
      return attr(preferred ?? candidates[0] ?? {}, "href");
    };

    const epub = acquisition("application/epub+zip", true);
    const cover = links.find((link) => attr(link, "rel") === "http://opds-spec.org/image");
    const author = grab("Author");

    return {
      source: "gutenberg",
      sourceId: number,
      title: truncate(title, 700) as string,
      creators: author ? [{ name: author, role: "author" as const }] : [],
      publisher: "Project Gutenberg",
      language: grab("Language"),
      subjects: (raw.match(/Subject:\s*[^\n<]+/gi) ?? [])
        .map((line) => clean(line.replace(/^Subject:\s*/i, "")))
        .filter((line): line is string => Boolean(line))
        .slice(0, 10),
      description: truncate(clean(summary?.replace(/<[^>]*>/g, " ")), 1500),
      identifiers: { gutenberg: number },
      thumbnail:
        attr(cover ?? {}, "href") ??
        `https://www.gutenberg.org/cache/epub/${number}/pg${number}.cover.medium.jpg`,
      viewerUrl: `${BASE}/ebooks/${number}`,
      epubUrl: epub ? clean(epub) : undefined,
      formats: epub ? ["EPUB", "HTML"] : ["HTML"],
      rights: {
        status: "public-domain",
        note: "Project Gutenberg texts are public domain in the United States; local copyright may differ.",
      },
      textAvailable: true,
    };
  } catch {
    return null;
  }
}

export const gutenberg: SourceAdapter = {
  id: "gutenberg",
  supports: { pdf: "none", fullText: true },
  search,
  getById,
};
