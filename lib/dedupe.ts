import type { BookRecord } from "./schema";
import { jaroWinkler, normalizeTitle, surname } from "./strings";

export type EditionGroup = {
  id: string;
  primary: BookRecord;
  copies: BookRecord[];
};

/**
 * OCLC / ISBN / LCCN identify an edition. ARK and IA identifiers identify a single
 * scan — two records pointing at the same scan are the same copy, but different
 * scans of the same edition still need to be clustered.
 */
const EDITION_KEYS = ["oclc", "isbn", "lccn"] as const;
const INSTANCE_KEYS = ["ark", "ia"] as const;

function normalizeIdentifier(key: string, value: string): string {
  if (key === "isbn") return value.replace(/[^0-9xX]/g, "").toLowerCase();
  if (key === "oclc" || key === "lccn") return value.replace(/[^0-9]/g, "");
  return value.trim().toLowerCase();
}

function keyFor(record: BookRecord, key: string): string | undefined {
  const value = record.identifiers[key];
  if (!value) return undefined;
  const normalized = normalizeIdentifier(key, value);
  if (normalized.length < 3) return undefined;
  return `${key}:${normalized}`;
}

const RIGHTS_SCORE: Record<string, number> = {
  "public-domain": 40,
  open: 30,
  unknown: 10,
  restricted: 0,
};

/**
 * How good a representative is for displaying: prefers copies with a real PDF,
 * a thumbnail, and a clear rights statement.
 */
export function quality(record: BookRecord): number {
  let score = 0;
  if (record.pdfUrl) score += 100;
  if (record.epubUrl) score += 20;
  if (record.thumbnail) score += 25;
  if (record.description) score += 15;
  if (record.year) score += 10;
  if (record.creators.length) score += 10;
  score += RIGHTS_SCORE[record.rights.status] ?? 0;
  if (record.source === "ia") score += 9;
  if (record.source === "gallica") score += 8;
  if (record.source === "gbooks") score += 5;
  if (record.source === "gutenberg") score += 4;
  if (record.source === "ol") score += 2;
  return score;
}

function sameTitle(a: string, b: string): boolean {
  if (a.length < 5 || b.length < 5) return false;

  let similarity = jaroWinkler(a, b);

  // Catalogue records often pair a short title with the full title-page
  // transcription ("Hypnerotomachia Poliphili" vs "… : ubi humana omnia …").
  if (similarity < 0.93) {
    const shorter = a.length <= b.length ? a : b;
    const longer = a.length <= b.length ? b : a;
    if (shorter.length >= 12 && longer.startsWith(shorter)) similarity = 0.97;
  }

  return similarity >= 0.93;
}

function sameEdition(a: BookRecord, b: BookRecord): boolean {
  if (a.year != null && b.year != null && Math.abs(a.year - b.year) > 1) return false;

  // Conflicting edition identifiers mean two different editions, not one book twice.
  for (const key of EDITION_KEYS) {
    const left = keyFor(a, key);
    const right = keyFor(b, key);
    if (left && right && left !== right) return false;
  }

  if (!sameTitle(normalizeTitle(a.title), normalizeTitle(b.title))) return false;

  const authorA = surname(a.creators[0]?.name ?? "");
  const authorB = surname(b.creators[0]?.name ?? "");
  if (authorA && authorB && jaroWinkler(authorA, authorB) < 0.85) return false;

  return true;
}

export function dedupe(records: BookRecord[]): EditionGroup[] {
  const count = records.length;
  const parent = Array.from({ length: count }, (_, index) => index);

  const find = (value: number): number => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    while (parent[value] !== root) {
      const next = parent[value];
      parent[value] = root;
      value = next;
    }
    return root;
  };

  const union = (a: number, b: number) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };

  // 1. Same scan, or same edition identifier.
  const byKey = new Map<string, number>();
  records.forEach((record, index) => {
    for (const key of [...EDITION_KEYS, ...INSTANCE_KEYS]) {
      const composite = keyFor(record, key);
      if (!composite) continue;
      const first = byKey.get(composite);
      if (first == null) byKey.set(composite, index);
      else union(first, index);
    }
  });

  // 2. Fuzzy: different scans, same edition.
  for (let i = 0; i < count; i += 1) {
    for (let j = i + 1; j < count; j += 1) {
      if (find(i) === find(j)) continue;
      if (sameEdition(records[i], records[j])) union(i, j);
    }
  }

  const buckets = new Map<number, BookRecord[]>();
  const seen = new Set<string>();

  records.forEach((record, index) => {
    const identity = `${record.source}:${record.sourceId}`;
    if (seen.has(identity)) return;
    seen.add(identity);

    const root = find(index);
    const bucket = buckets.get(root);
    if (bucket) bucket.push(record);
    else buckets.set(root, [record]);
  });

  return [...buckets.values()].map((members) => {
    const sorted = [...members].sort((a, b) => quality(b) - quality(a));
    const [primary, ...copies] = sorted;
    return {
      id: `${primary.source}:${primary.sourceId}`,
      primary,
      copies,
    };
  });
}

export function groupMembers(group: EditionGroup): BookRecord[] {
  return [group.primary, ...group.copies];
}

export function groupHasPdf(group: EditionGroup): boolean {
  return groupMembers(group).some((member) => Boolean(member.pdfUrl));
}

export function groupIsPublicDomain(group: EditionGroup): boolean {
  return groupMembers(group).some((member) => member.rights.status === "public-domain");
}

export function bestRights(group: EditionGroup): BookRecord["rights"] {
  const order = ["public-domain", "open", "unknown", "restricted"];
  const members = groupMembers(group);
  for (const status of order) {
    const match = members.find((member) => member.rights.status === status);
    if (match) return match.rights;
  }
  return { status: "unknown" };
}
