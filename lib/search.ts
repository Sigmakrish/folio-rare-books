import { withCache } from "./cache";
import { dedupe, groupHasPdf, groupIsPublicDomain, groupMembers, type EditionGroup } from "./dedupe";
import { buildFacets, type FacetGroup } from "./facets";
import { normalizeLang } from "./languages";
import { ERAS } from "./query";
import { scoreGroup, sortGroups } from "./rank";
import { adapters } from "./sources";
import {
  bookRecordSchema,
  type BookDraft,
  type BookRecord,
  type Query,
  type SourceId,
} from "./schema";

export const PAGE_SIZE = 20;
const ADAPTER_TIMEOUT = 7500;
const MAX_RECORDS = 400;

export type SourceState = "ok" | "timeout" | "error";

export type SourceStatus = {
  source: SourceId;
  state: SourceState;
  count: number;
  message?: string;
};

export type SearchResponse = {
  query: Query;
  groups: EditionGroup[];
  total: number;
  pageCount: number;
  facets: FacetGroup[];
  status: SourceStatus[];
  tookMs: number;
  cached: boolean;
};

type Aggregate = Omit<SearchResponse, "cached" | "tookMs">;

type AdapterOutcome = {
  source: SourceId;
  state: SourceState;
  records: BookDraft[];
  message?: string;
};

async function runAdapters(query: Query): Promise<AdapterOutcome[]> {
  const active = adapters.filter((adapter) => query.sources.includes(adapter.id));

  const settled = await Promise.allSettled(
    active.map(async (adapter) => {
      const signal = AbortSignal.timeout(ADAPTER_TIMEOUT);
      const startedAt = Date.now();
      try {
        const result = await adapter.search({ query, signal, limit: 40 });
        return {
          source: adapter.id,
          state: "ok" as const,
          records: result.records,
        };
      } catch (error) {
        const timedOut = signal.aborted || Date.now() - startedAt >= ADAPTER_TIMEOUT - 200;
        return {
          source: adapter.id,
          state: timedOut ? ("timeout" as const) : ("error" as const),
          records: [],
          message: error instanceof Error ? error.message : "Unknown error",
        };
      }
    }),
  );

  return settled.map((result, index) => {
    if (result.status === "fulfilled") return result.value;
    return {
      source: active[index].id,
      state: "error" as const,
      records: [],
      message: result.reason instanceof Error ? result.reason.message : "Unknown error",
    };
  });
}

function groupYears(group: EditionGroup): number[] {
  return groupMembers(group)
    .map((member) => member.year)
    .filter((year): year is number => year != null);
}

function groupLangs(group: EditionGroup): string[] {
  return groupMembers(group)
    .map((member) => normalizeLang(member.language))
    .filter(Boolean);
}

function passesFilters(group: EditionGroup, query: Query): boolean {
  if (query.hasPdf && !groupHasPdf(group)) return false;
  if (query.pdOnly && !groupIsPublicDomain(group)) return false;

  if (query.eras.length) {
    const years = groupYears(group);
    const inEra = years.some((year) =>
      query.eras.some((eraId) => {
        const era = ERAS.find((entry) => entry.id === eraId);
        return era ? year >= era.min && year <= era.max : false;
      }),
    );
    if (!inEra) return false;
  }

  if (query.langs.length) {
    const langs = groupLangs(group);
    if (!langs.some((lang) => query.langs.includes(lang))) return false;
  }

  return true;
}

/**
 * Upstream sources paginate differently and their result sets drift between
 * requests. We fetch one stable snapshot per query (always page 1 from each
 * source), cluster it once, and paginate the clustered set locally — so page 2
 * is the next twenty editions, not a different search.
 */
async function aggregate(query: Query): Promise<Aggregate> {
  const fetchQuery: Query = { ...query, page: 1 };
  const outcomes = await runAdapters(fetchQuery);

  const drafts: BookDraft[] = [];
  const status: SourceStatus[] = [];
  for (const outcome of outcomes) {
    status.push({
      source: outcome.source,
      state: outcome.state,
      count: outcome.records.length,
      message: outcome.message,
    });
    drafts.push(...outcome.records);
  }

  const records: BookRecord[] = [];
  for (const draft of drafts.slice(0, MAX_RECORDS)) {
    const parsed = bookRecordSchema.safeParse(draft);
    if (parsed.success) records.push(parsed.data);
  }

  const allGroups = dedupe(records);
  const filtered = allGroups.filter((group) => passesFilters(group, query));

  const scores = new Map<string, number>();
  for (const group of filtered) scores.set(group.id, scoreGroup(group, query.q));

  const sorted = sortGroups(filtered, query.sort, scores);
  const total = sorted.length;

  return {
    query: fetchQuery,
    groups: sorted,
    total,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    facets: buildFacets(filtered, query),
    status,
  };
}

export async function runSearch(query: Query): Promise<SearchResponse> {
  const startedAt = Date.now();

  if (!query.q.trim()) {
    return {
      query,
      groups: [],
      total: 0,
      pageCount: 0,
      facets: [],
      status: [],
      tookMs: 0,
      cached: false,
    };
  }

  // The cached snapshot is page-independent; `page` only affects the local slice.
  const key = `search:v2:${JSON.stringify({ ...query, page: 1 })}`;
  const { value, hit } = await withCache<Aggregate>(key, 60 * 60 * 1000, () => aggregate(query));

  const start = (query.page - 1) * PAGE_SIZE;

  return {
    ...value,
    query,
    groups: value.groups.slice(start, start + PAGE_SIZE),
    cached: hit,
    tookMs: Date.now() - startedAt,
  };
}
