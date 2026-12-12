import type { SourceId } from "@/lib/schema";

export type SourceMeta = {
  label: string;
  short: string;
  homepage: string;
  blurb: string;
};

export const SOURCE_META: Record<SourceId, SourceMeta> = {
  ia: {
    label: "Internet Archive",
    short: "Internet Archive",
    homepage: "https://archive.org",
    blurb: "Scans from dozens of partner libraries, with direct PDF access.",
  },
  gallica: {
    label: "Gallica (BnF)",
    short: "Gallica",
    homepage: "https://gallica.bnf.fr",
    blurb: "The Bibliothèque nationale de France's digitized collections.",
  },
  gbooks: {
    label: "Google Books",
    short: "Google Books",
    homepage: "https://books.google.com",
    blurb: "Widest bibliographic coverage; public-domain PDFs where available.",
  },
  ol: {
    label: "Open Library",
    short: "Open Library",
    homepage: "https://openlibrary.org",
    blurb: "An edition-level catalogue that links out to scanned copies.",
  },
  gutenberg: {
    label: "Project Gutenberg",
    short: "Gutenberg",
    homepage: "https://www.gutenberg.org",
    blurb: "Proofread public-domain texts in EPUB, HTML and plain text.",
  },
};

export function sourceLabel(id: SourceId): string {
  return SOURCE_META[id]?.label ?? id;
}

export function sourceShort(id: SourceId): string {
  return SOURCE_META[id]?.short ?? id;
}
