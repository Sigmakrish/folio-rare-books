import type { SourceId } from "./schema";
import type { EditionGroup } from "./dedupe";
import { groupMembers } from "./dedupe";
import { ERAS, eraForYear, type EraId } from "./query";
import { languageLabel, normalizeLang } from "./languages";
import { sourceShort } from "./sources/meta";
import type { Query } from "./schema";

export type FacetValue = {
  value: string;
  label: string;
  count: number;
  active: boolean;
};

export type FacetGroup = {
  id: "source" | "era" | "lang" | "rights" | "format";
  label: string;
  values: FacetValue[];
};

const RIGHTS_ORDER = ["public-domain", "open", "unknown", "restricted"] as const;

const RIGHTS_LABEL: Record<string, string> = {
  "public-domain": "Public domain",
  open: "Open licence",
  unknown: "Rights unclear",
  restricted: "Restricted",
};

export function buildFacets(groups: EditionGroup[], query: Query): FacetGroup[] {
  const sourceCounts = new Map<SourceId, number>();
  const eraCounts = new Map<EraId, number>();
  const langCounts = new Map<string, number>();
  const rightsCounts = new Map<string, number>();
  let pdfCount = 0;
  let textCount = 0;

  for (const group of groups) {
    const members = groupMembers(group);

    const seenSources = new Set<SourceId>();
    for (const member of members) seenSources.add(member.source);
    for (const source of seenSources) {
      sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1);
    }

    const seenEras = new Set<EraId>();
    for (const member of members) {
      const era = member.year != null ? eraForYear(member.year) : undefined;
      if (era) seenEras.add(era.id);
    }
    for (const era of seenEras) eraCounts.set(era, (eraCounts.get(era) ?? 0) + 1);

    const seenLangs = new Set<string>();
    for (const member of members) {
      const lang = normalizeLang(member.language);
      if (lang) seenLangs.add(lang);
    }
    for (const lang of seenLangs) langCounts.set(lang, (langCounts.get(lang) ?? 0) + 1);

    const seenRights = new Set<string>();
    for (const member of members) seenRights.add(member.rights.status);
    for (const rights of seenRights) rightsCounts.set(rights, (rightsCounts.get(rights) ?? 0) + 1);

    if (members.some((member) => member.pdfUrl)) pdfCount += 1;
    if (members.some((member) => member.textAvailable)) textCount += 1;
  }

  const sourceValues: FacetValue[] = ([...sourceCounts.entries()] as Array<[SourceId, number]>)
    .sort((a, b) => b[1] - a[1])
    .map(([source, count]) => ({
      value: source,
      label: sourceShort(source),
      count,
      active: query.sources.includes(source) && query.sources.length !== 5,
    }));

  const eraValues: FacetValue[] = ERAS.map((era) => ({
    value: era.id,
    label: era.label,
    count: eraCounts.get(era.id) ?? 0,
    active: query.eras.includes(era.id),
  })).filter((value) => value.count > 0 || value.active);

  const langValues: FacetValue[] = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([lang, count]) => ({
      value: lang,
      label: languageLabel(lang),
      count,
      active: query.langs.includes(lang),
    }));

  const rightsValues: FacetValue[] = RIGHTS_ORDER.map((status) => ({
    value: status,
    label: RIGHTS_LABEL[status],
    count: rightsCounts.get(status) ?? 0,
    active: status === "public-domain" ? query.pdOnly : false,
  })).filter((value) => value.count > 0 || value.active);

  const formatValues: FacetValue[] = [
    {
      value: "pdf",
      label: "PDF available",
      count: pdfCount,
      active: query.hasPdf,
    },
    {
      value: "text",
      label: "Full text available",
      count: textCount,
      active: false,
    },
  ].filter((value) => value.count > 0 || value.active);

  const facets: FacetGroup[] = [
    { id: "format", label: "Access", values: formatValues },
    { id: "era", label: "Date", values: eraValues },
    { id: "source", label: "Source", values: sourceValues },
    { id: "lang", label: "Language", values: langValues },
    { id: "rights", label: "Rights", values: rightsValues },
  ];

  return facets.filter((facet) => facet.values.length > 0);
}
