import type { BookRecord, SourceId } from "./schema";
import { normalizeText, normalizeTitle } from "./strings";
import { groupHasPdf, groupIsPublicDomain, groupMembers, type EditionGroup } from "./dedupe";

const SOURCE_WEIGHT: Record<SourceId, number> = {
  ia: 0.9,
  gallica: 0.85,
  gbooks: 0.7,
  ol: 0.5,
  gutenberg: 0.6,
};

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "of",
  "in",
  "on",
  "at",
  "and",
  "or",
  "de",
  "la",
  "le",
  "les",
  "des",
  "du",
  "der",
  "die",
  "das",
  "den",
  "dem",
  "il",
  "lo",
  "gli",
  "el",
  "los",
  "las",
  "von",
  "van",
  "zu",
  "with",
  "for",
  "to",
  "et",
  "und",
  "per",
  "nel",
  "della",
  "del",
]);

export function queryTerms(query: string): string[] {
  return normalizeText(query)
    .split(" ")
    .filter((term) => term.length > 1 && !STOPWORDS.has(term));
}

function titleScore(record: BookRecord, terms: string[], phrase: string): number {
  const title = normalizeText(`${record.title} ${record.subtitle ?? ""}`);
  const names = normalizeText(record.creators.map((creator) => creator.name).join(" "));
  const subjects = normalizeText(record.subjects.join(" "));

  let hits = 0;
  let titleHits = 0;
  for (const term of terms) {
    if (title.includes(term)) {
      hits += 1;
      titleHits += 1;
    } else if (names.includes(term)) hits += 0.7;
    else if (subjects.includes(term)) hits += 0.3;
  }

  const coverage = terms.length ? hits / terms.length : 0;
  // A creator/subject-only match is usually an author search or catalogue
  // noise. Keep it, but below records whose titles actually answer the query.
  const titlePenalty = terms.length && titleHits === 0 ? 0.45 : 0;
  const normalizedTitle = normalizeTitle(record.title);
  const exact = phrase && normalizedTitle === phrase ? 1 : 0;
  const prefix = phrase && normalizedTitle.startsWith(phrase) ? 0.5 : 0;
  const contains = phrase && normalizedTitle.includes(phrase) ? 0.3 : 0;

  // A short title that is mostly the query ("Alice in Wonderland") is a better
  // match than a long one that merely begins with the same word ("Alice Lynn
  // Twiford v. Andrew Saul"). Favour titles with few extra tokens.
  const titleTokens = normalizedTitle.split(" ").filter((token) => token.length > 1).length;
  const extra = Math.max(0, titleTokens - Math.max(1, terms.length));
  const specificity = 0.25 / (1 + extra * 0.5);

  return coverage * 1.0 + exact * 0.8 + prefix * 0.3 + contains * 0.2 + specificity - titlePenalty;
}

function recordScore(record: BookRecord, terms: string[], phrase: string): number {
  let score = titleScore(record, terms, phrase);
  score += SOURCE_WEIGHT[record.source] ?? 0.4;
  if (record.pdfUrl) score += 0.4;
  if (record.epubUrl) score += 0.1;
  if (record.rights.status === "public-domain") score += 0.3;
  else if (record.rights.status === "open") score += 0.2;
  else if (record.rights.status === "restricted") score -= 0.3;
  else score -= 0.15;
  if (record.year) score += 0.05;
  return score;
}

export function scoreGroup(group: EditionGroup, query: string): number {
  const terms = queryTerms(query);
  const phrase = normalizeTitle(query);
  const members = groupMembers(group);

  let best = 0;
  for (const member of members) {
    const score = recordScore(member, terms, phrase);
    if (score > best) best = score;
  }

  // More independently digitized copies is a strong signal of a real edition.
  best += Math.log1p(group.copies.length) * 0.25;
  if (groupHasPdf(group)) best += 0.2;
  if (groupIsPublicDomain(group)) best += 0.15;

  return best;
}

export function sortGroups(
  groups: EditionGroup[],
  sort: string,
  scores: Map<string, number>,
): EditionGroup[] {
  const sorted = [...groups];
  switch (sort) {
    case "date-asc":
      sorted.sort((a, b) => yearOf(a) - yearOf(b));
      break;
    case "date-desc":
      sorted.sort((a, b) => yearOf(b) - yearOf(a));
      break;
    case "title":
      sorted.sort((a, b) => a.primary.title.localeCompare(b.primary.title, "en"));
      break;
    default:
      sorted.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
  }
  return sorted;
}

function yearOf(group: EditionGroup): number {
  const years = groupMembers(group)
    .map((member) => member.year)
    .filter((year): year is number => year != null);
  if (!years.length) return 9999;
  return Math.min(...years);
}
