import type { BookDraft, Query, SourceId } from "@/lib/schema";

export type AdapterResult = {
  records: BookDraft[];
  total?: number;
};

export type AdapterContext = {
  query: Query;
  signal: AbortSignal;
  limit: number;
};

export type PdfSupport = "direct" | "partial" | "indirect" | "none";

export interface SourceAdapter {
  id: SourceId;
  supports: { pdf: PdfSupport; fullText: boolean };
  search(context: AdapterContext): Promise<AdapterResult>;
  getById?(sourceId: string, signal: AbortSignal): Promise<BookDraft | null>;
  getSiblings?(record: BookDraft, signal: AbortSignal): Promise<BookDraft[]>;
}
