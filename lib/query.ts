import { SOURCE_IDS, SORTS, type Query, type Sort, type SourceId } from "./schema";
import { normalizeLang } from "./languages";
import { uniq } from "./util";

export const ERAS = [
  { id: "pre-1500", label: "Before 1500", min: 0, max: 1499 },
  { id: "1500-1700", label: "1500–1700", min: 1500, max: 1700 },
  { id: "1700-1800", label: "1700–1800", min: 1701, max: 1800 },
  { id: "1800-1900", label: "1800–1900", min: 1801, max: 1900 },
  { id: "1900-plus", label: "1900 and later", min: 1901, max: 2999 },
] as const;

export type Era = (typeof ERAS)[number];
export type EraId = Era["id"];

const SORT_LABELS: Record<Sort, string> = {
  relevance: "Relevance",
  "date-asc": "Oldest first",
  "date-desc": "Newest first",
  title: "Title A–Z",
};

export function sortLabel(sort: Sort): string {
  return SORT_LABELS[sort];
}

export function parseQuery(params: URLSearchParams): Query {
  const rawPage = Number(params.get("page") ?? "1");
  const page = Number.isFinite(rawPage) ? Math.min(50, Math.max(1, Math.floor(rawPage))) : 1;

  const rawSort = params.get("sort");
  const sort: Sort =
    rawSort && (SORTS as readonly string[]).includes(rawSort) ? (rawSort as Sort) : "relevance";

  const sources = params
    .getAll("src")
    .filter((value): value is SourceId => (SOURCE_IDS as readonly string[]).includes(value));

  const langs = uniq(
    params
      .getAll("lang")
      .map((value) => normalizeLang(value))
      .filter(Boolean),
  ).slice(0, 8);

  const eras = uniq(
    params.getAll("era").filter((value): value is EraId => ERAS.some((era) => era.id === value)),
  ).slice(0, 5);

  return {
    q: (params.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
    page,
    sort,
    sources: sources.length ? uniq(sources) : [...SOURCE_IDS],
    langs,
    eras,
    hasPdf: params.get("has") === "pdf",
    pdOnly: params.get("pd") === "1",
  };
}

export function buildHref(query: Query, patch: Partial<Query> = {}): string {
  const next: Query = { ...query, ...patch };
  const params = new URLSearchParams();

  if (next.q) params.set("q", next.q);
  if (next.sort !== "relevance") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  if (next.hasPdf) params.set("has", "pdf");
  if (next.pdOnly) params.set("pd", "1");
  if (next.sources.length !== SOURCE_IDS.length) {
    for (const source of next.sources) params.append("src", source);
  }
  for (const lang of next.langs) params.append("lang", lang);
  for (const era of next.eras) params.append("era", era);

  const search = params.toString();
  return search ? `/search?${search}` : "/search";
}

export function toParams(input: Record<string, string | string[] | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else if (value != null) {
      params.append(key, value);
    }
  }
  return params;
}

export function toggleValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function eraForYear(year: number | undefined): Era | undefined {
  if (year == null) return undefined;
  return ERAS.find((era) => year >= era.min && year <= era.max);
}

export function eraLabel(id: string): string {
  return ERAS.find((era) => era.id === id)?.label ?? id;
}
