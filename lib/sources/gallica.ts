import { fetchText } from "@/lib/http";
import { languageLabel } from "@/lib/languages";
import type { BookDraft } from "@/lib/schema";
import { clean, parseYear, truncate, uniq } from "@/lib/util";
import { asNodes, attr, dig, xmlParser as parser, xmlText } from "@/lib/xml";
import type { AdapterContext, AdapterResult, SourceAdapter } from "./types";

/**
 * Gallica itself sits behind a CDN that blocks many datacentre networks, so we
 * query the BnF's catalogue SRU service instead (same institution, same data,
 * reachable) and read each record's UNIMARC 856 field for the Gallica ARK.
 *
 * `https://catalogue.bnf.fr/api/SRU` — Bureau de normalisation documentaire.
 */
const SRU = "https://catalogue.bnf.fr/api/SRU";
const PAGE_SIZE = 25;

type Subfield = { code: string; value: string };
type Field = { tag: string; subs: Subfield[] };

function parseField(node: unknown): Field | null {
  const tag = attr(node, "tag");
  if (!tag) return null;
  const subs = asNodes(dig(node, ["subfield"]))
    .map((sub) => ({ code: attr(sub, "code") ?? "", value: xmlText(sub) ?? "" }))
    .filter((sub) => sub.code && sub.value);
  return subs.length ? { tag, subs } : null;
}

function buildUrl(query: string, page: number, size: number): string {
  const params = new URLSearchParams();
  params.set("version", "1.2");
  params.set("operation", "searchRetrieve");
  params.set("query", query);
  params.set("startRecord", String((page - 1) * size + 1));
  params.set("maximumRecords", String(size));
  return `${SRU}?${params.toString()}`;
}

function phrase(raw: string): string {
  return raw
    .replace(/["\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

function earliestYear(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const matches = value.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/g);
  if (!matches?.length) return undefined;
  return Math.min(...matches.map(Number));
}

function personName(subs: Subfield[]): string | undefined {
  const part = (code: string) => subs.find((sub) => sub.code === code)?.value;
  const surname = part("a");
  if (!surname) return undefined;
  const forename = part("b");
  const dates = part("f");
  const base = forename ? `${surname}, ${forename}` : surname;
  return clean(dates ? `${base}, ${dates}` : base);
}

function toDraft(record: unknown): BookDraft | null {
  const marc = asNodes(dig(record, ["recordData", "record"]))[0];
  if (!marc) return null;

  const fields = asNodes(dig(marc, ["datafield"]))
    .map(parseField)
    .filter((field): field is Field => field !== null);

  const all = (tag: string, code: string) =>
    fields.filter((field) => field.tag === tag).flatMap((field) => field.subs.filter((sub) => sub.code === code)).map((sub) => sub.value);

  const first = (tag: string, code: string) => all(tag, code)[0];

  const titleMain = clean(first("200", "a"));
  if (!titleMain) return null;

  const gallicaUrl = uniq(all("856", "u")).find((url) => /gallica\.bnf\.fr\/ark:\/12148\//i.test(url));
  const arkMatch = gallicaUrl?.match(/ark:\/12148\/([a-z0-9]+)/i);
  if (!gallicaUrl || !arkMatch) return null; // not digitised — skip

  const digitalArk = arkMatch[1].toLowerCase();
  const catalogueArk = clean(xmlText(dig(record, ["recordIdentifier"]))) ?? attr(marc, "id");
  if (!catalogueArk) return null;
  const localId = catalogueArk.replace(/^ark:\/12148\//i, "");

  // 324 records the original edition of a reproduction ("Reprod. de l'éd. de :
  // Venetiis … 1499"). That is the edition we want to cluster on, not the
  // microfilm/reprint date in 210 $d.
  const reproduction = clean(first("324", "a"));
  const originalImprint = reproduction?.match(/de\s*:\s*([^,]+?)\s*:\s*([^,]+?),\s*(\d{4})/i);
  const year =
    (originalImprint ? Number(originalImprint[3]) : earliestYear(reproduction)) ??
    parseYear(first("210", "d")) ??
    parseYear(first("100", "a"));

  const creatorFields = fields.filter((field) => field.tag === "700" || field.tag === "701");
  const creators = uniq(
    creatorFields
      .map((field) => personName(field.subs))
      .filter((name): name is string => Boolean(name)),
  )
    .slice(0, 8)
    .map((name) => ({ name, role: "author" as const }));

  const languageCode = first("101", "a");
  const subjects = uniq([...all("606", "a"), ...all("607", "a"), ...all("600", "a")])
    .map((value) => clean(value))
    .filter((value): value is string => Boolean(value))
    .slice(0, 10);

  const extent = clean([first("215", "a"), first("215", "d")].filter(Boolean).join(" ; "));
  const summary = clean(first("330", "a")) ?? reproduction;

  const isbnDigits = clean(first("010", "a"))?.replace(/[^0-9Xx]/g, "");
  const oclcDigits = all("035", "a")
    .join(" ")
    .match(/\(OCoLC\)[^\d]*(\d+)/i)?.[1];

  const identifiers: Record<string, string> = {
    ark: `ark:/12148/${digitalArk}`,
    bnf: localId,
  };
  if (isbnDigits && (isbnDigits.length === 10 || isbnDigits.length === 13)) {
    identifiers.isbn = isbnDigits;
  }
  if (oclcDigits) identifiers.oclc = oclcDigits;

  const digitalUrl = gallicaUrl.replace(/^http:/i, "https:");
  const base = `https://gallica.bnf.fr/ark:/12148/${digitalArk}`;

  return {
    source: "gallica",
    sourceId: localId,
    title: truncate(titleMain, 700) as string,
    subtitle: truncate(clean(first("200", "e")), 700),
    creators,
    date: year ? String(year) : clean(first("210", "d")),
    year,
    publisher: clean(originalImprint?.[2]) ?? clean(first("210", "c")),
    place: clean(originalImprint?.[1]) ?? clean(first("210", "a")),
    language: languageCode ? languageLabel(languageCode) : undefined,
    subjects,
    extent,
    description: truncate(summary, 1500),
    identifiers,
    thumbnail: `${base}/f1.thumbnail`,
    viewerUrl: digitalUrl,
    pdfUrl: `${base}.pdf`,
    formats: ["PDF", "JPEG"],
    rights: {
      status: "unknown",
      note: "Gallica provides free online access to this digitisation, but the catalogue record carries no explicit licence. Check the BnF's conditions of use before reusing the images.",
    },
    textAvailable: true,
    collection: "BnF · Gallica",
  };
}

function recordsFrom(xml: string): { records: BookDraft[]; total?: number } {
  const parsed = parser.parse(xml) as unknown;
  const root = dig(parsed, ["searchRetrieveResponse"]);
  if (!root) return { records: [] };

  const totalRaw = Number(xmlText(dig(root, ["numberOfRecords"])));
  const records = asNodes(dig(root, ["records", "record"]))
    .map(toDraft)
    .filter((record): record is BookDraft => record !== null);

  return {
    records,
    total: Number.isFinite(totalRaw) ? totalRaw : undefined,
  };
}

async function search(context: AdapterContext): Promise<AdapterResult> {
  const term = phrase(context.query.q);
  if (!term) return { records: [] };

  const xml = await fetchText(buildUrl(`bib.anywhere all "${term}"`, context.query.page, PAGE_SIZE), {
    signal: context.signal,
    timeoutMs: 8000,
    accept: "application/xml, text/xml;q=0.9, */*;q=0.8",
  });

  return recordsFrom(xml);
}

async function getById(sourceId: string, signal: AbortSignal): Promise<BookDraft | null> {
  const key = sourceId.replace(/^ark:\/12148\//i, "").replace(/["\\]/g, "").trim();
  if (!key) return null;

  try {
    const xml = await fetchText(buildUrl(`bib.anywhere all "${key}"`, 1, 1), {
      signal,
      timeoutMs: 7000,
      accept: "application/xml, text/xml",
    });
    return recordsFrom(xml).records[0] ?? null;
  } catch {
    return null;
  }
}

async function getSiblings(record: BookDraft, signal: AbortSignal): Promise<BookDraft[]> {
  const title = phrase(record.title ?? "");
  if (title.length < 6) return [];

  try {
    const xml = await fetchText(buildUrl(`bib.title all "${title.slice(0, 120)}"`, 1, 10), {
      signal,
      timeoutMs: 7000,
      accept: "application/xml, text/xml",
    });

    return recordsFrom(xml)
      .records.filter((item) => item.sourceId !== record.sourceId)
      .filter(
        (item) =>
          record.year == null || item.year == null || Math.abs(Number(item.year) - Number(record.year)) <= 2,
      )
      .slice(0, 6);
  } catch {
    return [];
  }
}

export const gallica: SourceAdapter = {
  id: "gallica",
  supports: { pdf: "direct", fullText: true },
  search,
  getById,
  getSiblings,
};
