import { adapterById } from "./sources";
import { bookRecordSchema, SOURCE_IDS, type BookRecord, type SourceId } from "./schema";

export type ItemDetail = {
  record: BookRecord;
  copies: BookRecord[];
};

function isSourceId(value: string): value is SourceId {
  return (SOURCE_IDS as readonly string[]).includes(value);
}

function parseDraft(draft: unknown, source: SourceId, sourceId: string): BookRecord | null {
  const withKey =
    draft && typeof draft === "object" && !("source" in draft)
      ? { ...(draft as Record<string, unknown>), source, sourceId }
      : draft;
  const parsed = bookRecordSchema.safeParse(withKey);
  return parsed.success ? parsed.data : null;
}

/**
 * Route params arrive percent-encoded in some Next versions and decoded in others.
 * Accept either, without ever throwing on a stray percent sign.
 */
export function normalizeItemId(raw: string): string {
  if (raw.includes(":") || !/%[0-9a-f]{2}/i.test(raw)) return raw;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function loadItem(rawId: string): Promise<ItemDetail | null> {
  const separator = rawId.indexOf(":");
  if (separator < 0) return null;

  const source = rawId.slice(0, separator);
  const sourceId = rawId.slice(separator + 1);
  if (!sourceId || !isSourceId(source)) return null;

  const adapter = adapterById[source];
  if (!adapter.getById) return null;

  let draft;
  try {
    draft = await adapter.getById(sourceId, AbortSignal.timeout(9000));
  } catch {
    return null;
  }
  if (!draft) return null;

  const record = parseDraft(draft, source, sourceId);
  if (!record) return null;

  let copies: BookRecord[] = [];
  if (adapter.getSiblings) {
    try {
      const siblings = await adapter.getSiblings(draft, AbortSignal.timeout(7000));
      copies = siblings
        .map((sibling) => bookRecordSchema.safeParse(sibling))
        .filter((result): result is { success: true; data: BookRecord } => result.success)
        .map((result) => result.data)
        .filter((copy) => !(copy.source === record.source && copy.sourceId === record.sourceId))
        .slice(0, 6);
    } catch {
      copies = [];
    }
  }

  return { record, copies };
}

export function itemHref(record: Pick<BookRecord, "source" | "sourceId">): string {
  return `/item/${encodeURIComponent(`${record.source}:${record.sourceId}`)}`;
}
