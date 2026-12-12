import { z } from "zod";

export const SOURCE_IDS = ["ia", "gallica", "gbooks", "ol", "gutenberg"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export const RIGHTS_STATUSES = ["public-domain", "open", "restricted", "unknown"] as const;
export type RightsStatus = (typeof RIGHTS_STATUSES)[number];

export const SORTS = ["relevance", "date-asc", "date-desc", "title"] as const;
export type Sort = (typeof SORTS)[number];

export const CREATOR_ROLES = [
  "author",
  "editor",
  "translator",
  "illustrator",
  "printer",
  "publisher",
  "contributor",
] as const;

export const rightsSchema = z.object({
  status: z.enum(RIGHTS_STATUSES),
  license: z.string().max(300).optional(),
  note: z.string().max(600).optional(),
});

export const creatorSchema = z.object({
  name: z.string().min(1).max(300),
  role: z.enum(CREATOR_ROLES).default("author"),
});

/**
 * The canonical shape every source adapter normalizes into.
 * Adapters produce drafts (defaults unapplied); the search pipeline validates
 * each draft with `bookRecordSchema.safeParse`, dropping anything malformed.
 */
export const bookRecordSchema = z.object({
  source: z.enum(SOURCE_IDS),
  sourceId: z.string().min(1).max(300),
  title: z.string().min(1).max(700),
  subtitle: z.string().max(700).optional(),
  creators: z.array(creatorSchema).max(24).default([]),
  date: z.string().max(120).optional(),
  year: z.number().int().min(-3000).max(2100).optional(),
  publisher: z.string().max(400).optional(),
  place: z.string().max(300).optional(),
  language: z.string().max(40).optional(),
  subjects: z.array(z.string().max(200)).max(40).default([]),
  extent: z.string().max(300).optional(),
  description: z.string().max(8000).optional(),
  identifiers: z.record(z.string().max(60), z.string().max(200)).default({}),
  thumbnail: z.string().max(1200).optional(),
  viewerUrl: z.string().min(4).max(1200),
  pdfUrl: z.string().max(1200).optional(),
  epubUrl: z.string().max(1200).optional(),
  formats: z.array(z.string().max(40)).max(12).default([]),
  rights: rightsSchema.default({ status: "unknown" }),
  textAvailable: z.boolean().default(false),
  collection: z.string().max(300).optional(),
});

export type BookDraft = z.input<typeof bookRecordSchema>;
export type BookRecord = z.output<typeof bookRecordSchema>;

export const querySchema = z.object({
  q: z.string().max(200),
  page: z.number().int().min(1).max(50),
  sort: z.enum(SORTS),
  sources: z.array(z.enum(SOURCE_IDS)),
  langs: z.array(z.string().max(20)),
  eras: z.array(z.string().max(20)),
  hasPdf: z.boolean(),
  pdOnly: z.boolean(),
});

export type Query = z.infer<typeof querySchema>;
