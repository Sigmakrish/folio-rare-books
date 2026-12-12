import { fetchJson } from "@/lib/http";
import type { BookDraft } from "@/lib/schema";
import { normalizeText } from "@/lib/strings";
import { clean, first, many, mapLimit, parseYear, stripHtml, truncate } from "@/lib/util";
import type { AdapterContext, AdapterResult, SourceAdapter } from "./types";

const BASE = "https://archive.org";

const FIELDS = [
  "identifier",
  "title",
  "creator",
  "date",
  "year",
  "language",
  "subject",
  "publisher",
  "description",
  "licenseurl",
  "collection",
  "downloads",
] as const;

type IaDoc = {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  date?: string | string[];
  year?: string | number | string[];
  language?: string | string[];
  subject?: string | string[];
  publisher?: string | string[];
  description?: string | string[];
  collection?: string | string[];
  licenseurl?: string | string[];
};

type IaFile = { name: string; format?: string };

type IaMeta = {
  metadata?: Record<string, unknown>;
  files?: IaFile[];
};

type IaSearchResponse = {
  response?: { numFound?: number; docs?: IaDoc[] };
};

const META_TTL = 24 * 60 * 60 * 1000;
const metaCache = new Map<string, { value: IaMeta; expiresAt: number }>();

async function loadMeta(identifier: string, signal?: AbortSignal): Promise<IaMeta | null> {
  const cached = metaCache.get(identifier);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  try {
    const value = await fetchJson<IaMeta>(`${BASE}/metadata/${encodeURIComponent(identifier)}`, {
      signal,
      timeoutMs: 4500,
    });
    metaCache.set(identifier, { value, expiresAt: Date.now() + META_TTL });
    if (metaCache.size > 800) {
      const cutoff = Date.now();
      for (const [key, entry] of metaCache) {
        if (entry.expiresAt <= cutoff) metaCache.delete(key);
      }
      while (metaCache.size > 800) {
        const oldest = metaCache.keys().next().value as string | undefined;
        if (!oldest) break;
        metaCache.delete(oldest);
      }
    }
    return value;
  } catch {
    return null;
  }
}

function metaString(metadata: Record<string, unknown>, key: string): string | undefined {
  const value = metadata[key];
  if (typeof value === "string") return clean(value);
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    const hit = value.find((item) => typeof item === "string" && item.trim().length);
    return typeof hit === "string" ? clean(hit) : undefined;
  }
  return undefined;
}

function buildQuery(raw: string): string {
  const cleaned = raw
    .replace(/["\\]/g, " ")
    .replace(/[()[\]{}:^~]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);

  // `inlibrary` / `printdisabled` are controlled-digital-lending items: their "PDF"
  // is encrypted and cannot be downloaded, so they do not belong in a PDF index.
  const accessible = "mediatype:texts AND -collection:inlibrary AND -collection:printdisabled";

  if (!cleaned) return accessible;

  const terms = cleaned.split(" ").filter((term) => term.length > 1).slice(0, 10);
  if (!terms.length) return accessible;

  // Search the bibliographic fields, not the full text: `alice` should not
  // surface a 1996 concert ticket because its OCR mentions the word once.
  // Publisher is included so printer/place queries ("aldus", "venice") work.
  const clauses = terms.map((term) => `(title:(${term}) OR creator:(${term}) OR publisher:(${term}))`);
  return `(${clauses.join(" AND ")}) AND ${accessible}`;
}

function pickPdf(files: IaFile[]): IaFile | undefined {
  const pdfs = files.filter((file) => /\.pdf$/i.test(file.name));
  if (!pdfs.length) return undefined;
  return (
    pdfs.find((file) => !file.name.startsWith("_") && !/(chocr|hocr|djvu)/i.test(file.name)) ??
    pdfs.find((file) => !file.name.startsWith("_")) ??
    pdfs[0]
  );
}

function pickEpub(files: IaFile[]): IaFile | undefined {
  return files.find((file) => /\.epub$/i.test(file.name));
}

function hasText(files: IaFile[]): boolean {
  return files.some((file) => /(_djvu\.txt|\.txt)$/i.test(file.name));
}

function toDraft(doc: IaDoc, meta: IaMeta | null): BookDraft | null {
  const metadata = meta?.metadata ?? {};
  const files = meta?.files ?? [];

  const identifier = clean(doc.identifier) ?? metaString(metadata, "identifier");
  if (!identifier) return null;

  const title = clean(first(doc.title)) ?? metaString(metadata, "title");
  if (!title) return null;

  const creators = [...many(doc.creator), ...many(metadata.creator as string | string[])]
    .map((name) => clean(String(name)))
    .filter((name): name is string => Boolean(name))
    .slice(0, 8)
    .map((name) => ({ name, role: "author" as const }));

  const rawDate = clean(first(doc.date)) ?? metaString(metadata, "date");
  const year =
    parseYear(rawDate) ??
    parseYear(first(doc.year) as string | number | undefined) ??
    parseYear(metaString(metadata, "year"));

  const date = rawDate ?? (year ? String(year) : undefined);

  const pdf = pickPdf(files);
  const epub = pickEpub(files);
  const text = hasText(files);

  const collections = [...many(doc.collection), ...many(metadata.collection as string | string[])]
    .map((item) => clean(String(item)))
    .filter((item): item is string => Boolean(item));

  const restricted =
    String(metadata["access-restricted-item"] ?? "").toLowerCase() === "true" ||
    collections.some((collection) => /^(inlibrary|printdisabled)$/i.test(collection)) ||
    files.some((file) => /encrypted/i.test(file.name) || /encrypted/i.test(file.format ?? ""));

  const formats: string[] = [];
  if (restricted) formats.push("Borrowable");
  else {
    if (pdf) formats.push("PDF");
    if (epub) formats.push("EPUB");
    if (text) formats.push("TXT");
  }

  const status = (metaString(metadata, "possible-copyright-status") ?? "").toUpperCase();
  const license = clean(first(doc.licenseurl) as string | undefined) ?? metaString(metadata, "licenseurl");

  let rights: BookDraft["rights"] = { status: "unknown" };
  if (restricted) {
    rights = {
      status: "restricted",
      note: "Internet Archive controlled-digital-lending copy: readable in their viewer, not downloadable.",
    };
  } else if (status.includes("NOT_IN_COPYRIGHT") || status.includes("PUBLIC DOMAIN")) {
    rights = { status: "public-domain", note: "Internet Archive copyright status: not in copyright." };
  } else if (license && /publicdomain\/(mark|zero)/i.test(license)) {
    rights = {
      status: "public-domain",
      license,
      note: "The uploader applied a Creative Commons Public Domain Mark or CC0 dedication.",
    };
  } else if (license) {
    rights = { status: "open", license, note: "Licence declared by the uploader." };
  } else if (year != null && year <= 1929) {
    rights = {
      status: "unknown",
      note: `No rights statement in the catalogue record. An imprint date of ${year} suggests it is out of copyright in most jurisdictions — verify before reuse.`,
    };
  }

  const identifiers: Record<string, string> = { ia: identifier };
  for (const key of ["oclc", "isbn", "lccn", "doi"]) {
    const value = metaString(metadata, key);
    if (value) identifiers[key] = value.split(/[;,]+\s*/)[0];
  }

  const collection = collections[0];

  return {
    source: "ia",
    sourceId: identifier,
    title: truncate(title, 700) as string,
    creators,
    date,
    year,
    publisher: clean(first(doc.publisher)) ?? metaString(metadata, "publisher"),
    place: metaString(metadata, "place"),
    language: clean(first(doc.language)) ?? metaString(metadata, "language"),
    subjects: many(doc.subject).map((subject) => clean(String(subject))).filter(Boolean).slice(0, 10) as string[],
    extent: metaString(metadata, "extent"),
    description: truncate(stripHtml(first(doc.description) ?? metaString(metadata, "description")), 1500),
    identifiers,
    thumbnail: `${BASE}/services/img/${encodeURIComponent(identifier)}`,
    viewerUrl: `${BASE}/details/${encodeURIComponent(identifier)}`,
    pdfUrl:
      !restricted && pdf
        ? `${BASE}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(pdf.name)}`
        : undefined,
    epubUrl:
      !restricted && epub
        ? `${BASE}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(epub.name)}`
        : undefined,
    formats,
    rights,
    textAvailable: text && !restricted,
    collection: clean(collection),
  };
}

async function search(context: AdapterContext): Promise<AdapterResult> {
  const query = buildQuery(context.query.q);
  const rows = Math.min(Math.max(context.limit, 10), 50);

  const params = new URLSearchParams();
  params.set("q", query);
  for (const field of FIELDS) params.append("fl[]", field);
  params.set("rows", String(rows));
  params.set("page", String(context.query.page));
  params.set("output", "json");
  // Popularity is a decent scan-quality proxy: the canonical, well-used
  // digitisation usually outranks an obscure document that shares a word.
  params.append("sort[]", "downloads desc");

  const data = await fetchJson<IaSearchResponse>(`${BASE}/advancedsearch.php?${params.toString()}`, {
    signal: context.signal,
    timeoutMs: 7000,
  });

  const docs = data.response?.docs ?? [];
  if (!docs.length) return { records: [], total: data.response?.numFound ?? 0 };

  // Enrich every record in the snapshot: PDF availability drives filtering,
  // ranking and the "PDF available" facet, so a half-enriched set lies.
  const metas = await mapLimit(docs, 8, async (doc) =>
    doc.identifier ? loadMeta(doc.identifier, context.signal) : null,
  );

  const records = docs
    .map((doc, index) => toDraft(doc, metas[index]))
    .filter((record): record is BookDraft => record !== null);

  return { records, total: data.response?.numFound ?? records.length };
}

async function getById(sourceId: string, signal: AbortSignal): Promise<BookDraft | null> {
  const meta = await loadMeta(sourceId, signal);
  if (!meta) return null;
  return toDraft({ identifier: sourceId }, meta);
}

async function getSiblings(record: BookDraft, signal: AbortSignal): Promise<BookDraft[]> {
  const words = normalizeText(record.title).split(" ").filter((word) => word.length > 2).slice(0, 8);
  if (words.length < 2) return [];

  const params = new URLSearchParams();
  params.set("q", `title:(${words.join(" ")}) AND mediatype:texts AND -collection:inlibrary AND -collection:printdisabled`);
  for (const field of ["identifier", "title", "creator", "date", "year", "language", "subject"]) {
    params.append("fl[]", field);
  }
  params.set("rows", "8");
  params.set("page", "1");
  params.set("output", "json");

  try {
    const data = await fetchJson<IaSearchResponse>(`${BASE}/advancedsearch.php?${params.toString()}`, {
      signal,
      timeoutMs: 5000,
    });
    const docs = (data.response?.docs ?? []).filter((doc) => {
      if (!doc.identifier || doc.identifier === record.sourceId) return false;
      if (record.year == null) return true;
      const year = parseYear(first(doc.year) as string | number | undefined) ?? parseYear(first(doc.date));
      return year == null || Math.abs(year - record.year) <= 1;
    });

    const slice = docs.slice(0, 5);
    const metas = await mapLimit(slice, 5, async (doc) =>
      doc.identifier ? loadMeta(doc.identifier, signal) : null,
    );
    return slice
      .map((doc, index) => toDraft(doc, metas[index]))
      .filter((item): item is BookDraft => item !== null);
  } catch {
    return [];
  }
}

export const internetArchive: SourceAdapter = {
  id: "ia",
  supports: { pdf: "direct", fullText: true },
  search,
  getById,
  getSiblings,
};
