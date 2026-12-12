import { fetchJson } from "@/lib/http";
import type { BookDraft } from "@/lib/schema";
import { clean, parseYear, truncate } from "@/lib/util";
import type { AdapterContext, AdapterResult, SourceAdapter } from "./types";

const API = "https://openlibrary.org";

const FIELDS = [
  "key",
  "title",
  "subtitle",
  "author_name",
  "first_publish_year",
  "publish_year",
  "publisher",
  "language",
  "subject",
  "ia",
  "oclc",
  "isbn",
  "lccn",
  "cover_i",
  "edition_count",
].join(",");

type Doc = {
  key?: string;
  title?: string;
  subtitle?: string;
  author_name?: string[];
  first_publish_year?: number;
  publish_year?: number[];
  publisher?: string[];
  language?: string[];
  subject?: string[];
  ia?: string[];
  oclc?: string[];
  isbn?: string[];
  lccn?: string[];
  cover_i?: number;
  edition_count?: number;
};

type SearchResponse = { numFound?: number; docs?: Doc[] };

function toDraft(doc: Doc): BookDraft | null {
  const key = clean(doc.key);
  const title = clean(doc.title);
  if (!key || !title) return null;

  const ia = (doc.ia ?? []).map((item) => clean(item)).filter((item): item is string => Boolean(item));
  const year = doc.first_publish_year ?? parseYear(String(doc.publish_year?.[0] ?? ""));

  const identifiers: Record<string, string> = {};
  const oclc = (doc.oclc ?? []).map((item) => clean(item)).filter((item): item is string => Boolean(item))[0];
  if (oclc) identifiers.oclc = oclc;
  const isbn = (doc.isbn ?? []).map((item) => clean(item)).filter((item): item is string => Boolean(item))[0];
  if (isbn) identifiers.isbn = isbn;
  const lccn = (doc.lccn ?? []).map((item) => clean(item)).filter((item): item is string => Boolean(item))[0];
  if (lccn) identifiers.lccn = lccn;
  if (ia[0]) identifiers.ia = ia[0];

  // Open Library never states rights; if a scan exists, link straight to it.
  const viewerUrl = ia[0]
    ? `https://archive.org/details/${encodeURIComponent(ia[0])}`
    : `https://openlibrary.org${key}`;

  return {
    source: "ol",
    sourceId: key,
    title: truncate(title, 700) as string,
    subtitle: clean(doc.subtitle),
    creators: (doc.author_name ?? [])
      .map((name) => clean(name))
      .filter((name): name is string => Boolean(name))
      .slice(0, 8)
      .map((name) => ({ name, role: "author" as const })),
    year: year || undefined,
    date: year ? String(year) : undefined,
    publisher: clean(doc.publisher?.[0]),
    language: clean(doc.language?.[0]),
    subjects: (doc.subject ?? [])
      .map((item) => clean(item))
      .filter((item): item is string => Boolean(item))
      .slice(0, 10),
    extent: doc.edition_count ? `${doc.edition_count} editions catalogued` : undefined,
    identifiers,
    thumbnail: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : ia[0]
        ? `https://archive.org/services/img/${encodeURIComponent(ia[0])}`
        : undefined,
    viewerUrl,
    formats: ia[0] ? ["IA scan"] : [],
    rights: {
      status: "unknown",
      note: "Open Library does not state rights; consult the linked holding institution.",
    },
    textAvailable: Boolean(ia[0]),
  };
}

async function search(context: AdapterContext): Promise<AdapterResult> {
  if (!context.query.q.trim()) return { records: [] };

  const params = new URLSearchParams();
  params.set("q", context.query.q);
  params.set("page", String(context.query.page));
  params.set("limit", String(Math.min(context.limit, 50)));
  params.set("fields", FIELDS);

  const data = await fetchJson<SearchResponse>(`${API}/search.json?${params.toString()}`, {
    signal: context.signal,
    timeoutMs: 8000,
  });

  const records = (data.docs ?? [])
    .map(toDraft)
    .filter((record): record is BookDraft => record !== null);

  return { records, total: data.numFound ?? records.length };
}

async function getById(sourceId: string, signal: AbortSignal): Promise<BookDraft | null> {
  // sourceId is a work key such as "/works/OL123W"; use search to recover the fields we need.
  const params = new URLSearchParams();
  params.set("q", `key:"${sourceId}"`);
  params.set("limit", "1");
  params.set("fields", FIELDS);
  try {
    const data = await fetchJson<SearchResponse>(`${API}/search.json?${params.toString()}`, {
      signal,
      timeoutMs: 7000,
    });
    const doc = data.docs?.[0];
    return doc ? toDraft(doc) : null;
  } catch {
    return null;
  }
}

export const openLibrary: SourceAdapter = {
  id: "ol",
  supports: { pdf: "indirect", fullText: false },
  search,
  getById,
};
