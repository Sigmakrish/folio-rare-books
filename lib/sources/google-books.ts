import { fetchJson } from "@/lib/http";
import type { BookDraft } from "@/lib/schema";
import { clean, parseYear, stripHtml, truncate } from "@/lib/util";
import type { AdapterContext, AdapterResult, SourceAdapter } from "./types";

const API = "https://www.googleapis.com/books/v1";

type VolumeInfo = {
  title?: string;
  subtitle?: string;
  authors?: string[];
  publishedDate?: string;
  publisher?: string;
  description?: string;
  language?: string;
  imageLinks?: { thumbnail?: string; smallThumbnail?: string };
  categories?: string[];
  industryIdentifiers?: Array<{ type?: string; identifier?: string }>;
  pageCount?: number;
};

type AccessInfo = {
  viewability?: string;
  publicDomain?: boolean;
  pdf?: { isAvailable?: boolean; acsTokenLink?: string; downloadLink?: string };
  epub?: { isAvailable?: boolean; acsTokenLink?: string; downloadLink?: string };
};

type Volume = {
  id?: string;
  volumeInfo?: VolumeInfo;
  accessInfo?: AccessInfo;
};

type VolumesResponse = { totalItems?: number; items?: Volume[] };

function upgradeThumb(url: string | undefined): string | undefined {
  if (!url) return undefined;
  return url.replace(/^http:\/\//, "https://").replace(/&zoom=\d/, "&zoom=2");
}

function toDraft(volume: Volume): BookDraft | null {
  const info = volume.volumeInfo;
  const access = volume.accessInfo;
  const id = clean(volume.id);
  const title = clean(info?.title);
  if (!id || !title) return null;

  // "NO_PAGES" volumes are metadata-only and cannot be read.
  if (access?.viewability === "NO_PAGES") return null;

  const pdfUrl =
    access?.pdf?.downloadLink && !access.pdf.acsTokenLink ? access.pdf.downloadLink : undefined;
  const epubUrl =
    access?.epub?.downloadLink && !access.epub.acsTokenLink ? access.epub.downloadLink : undefined;
  const restricted = Boolean(access?.pdf?.acsTokenLink || access?.epub?.acsTokenLink);

  let rights: BookDraft["rights"] = { status: "unknown" };
  if (restricted) {
    rights = {
      status: "restricted",
      note: "Google offers a DRM-protected download only; this is not an open PDF.",
    };
  } else if (access?.publicDomain) {
    rights = {
      status: "public-domain",
      note: "Flagged public domain by Google Books (US-centric determination).",
    };
  }

  const formats: string[] = [];
  if (pdfUrl) formats.push("PDF");
  if (epubUrl) formats.push("EPUB");
  if (!formats.length && access?.viewability) formats.push("Preview");

  const identifiers: Record<string, string> = { google: id };
  for (const item of info?.industryIdentifiers ?? []) {
    if (!item.identifier) continue;
    if (item.type === "ISBN_13") identifiers.isbn = item.identifier;
    else if (item.type === "ISBN_10" && !identifiers.isbn) identifiers.isbn = item.identifier;
  }

  const rawDate = clean(info?.publishedDate);

  return {
    source: "gbooks",
    sourceId: id,
    title: truncate(title, 700) as string,
    subtitle: clean(info?.subtitle),
    creators: (info?.authors ?? [])
      .map((name) => clean(name))
      .filter((name): name is string => Boolean(name))
      .slice(0, 8)
      .map((name) => ({ name, role: "author" as const })),
    date: rawDate,
    year: parseYear(rawDate),
    publisher: clean(info?.publisher),
    language: clean(info?.language),
    subjects: (info?.categories ?? [])
      .map((item) => clean(item))
      .filter((item): item is string => Boolean(item))
      .slice(0, 10),
    extent: info?.pageCount ? `${info.pageCount} pages` : undefined,
    description: truncate(stripHtml(info?.description), 1500),
    identifiers,
    thumbnail: upgradeThumb(info?.imageLinks?.thumbnail ?? info?.imageLinks?.smallThumbnail),
    viewerUrl: `https://books.google.com/books?id=${encodeURIComponent(id)}`,
    pdfUrl,
    epubUrl,
    formats,
    rights,
    textAvailable: false,
  };
}

async function search(context: AdapterContext): Promise<AdapterResult> {
  if (!context.query.q.trim()) return { records: [] };

  const params = new URLSearchParams();
  params.set("q", context.query.q);
  params.set("maxResults", String(Math.min(context.limit, 40)));
  params.set("startIndex", String((context.query.page - 1) * Math.min(context.limit, 40)));
  params.set("printType", "books");
  params.set("orderBy", "relevance");
  const key = process.env.GOOGLE_BOOKS_API_KEY;
  if (key) params.set("key", key);

  const data = await fetchJson<VolumesResponse>(`${API}/volumes?${params.toString()}`, {
    signal: context.signal,
    timeoutMs: 7000,
  });

  const records = (data.items ?? [])
    .map(toDraft)
    .filter((record): record is BookDraft => record !== null);

  return { records, total: data.totalItems ?? records.length };
}

async function getById(sourceId: string, signal: AbortSignal): Promise<BookDraft | null> {
  const key = process.env.GOOGLE_BOOKS_API_KEY;
  const suffix = key ? `?key=${encodeURIComponent(key)}` : "";
  try {
    const volume = await fetchJson<Volume>(`${API}/volumes/${encodeURIComponent(sourceId)}${suffix}`, {
      signal,
      timeoutMs: 7000,
    });
    return toDraft(volume);
  } catch {
    return null;
  }
}

export const googleBooks: SourceAdapter = {
  id: "gbooks",
  supports: { pdf: "partial", fullText: false },
  search,
  getById,
};
