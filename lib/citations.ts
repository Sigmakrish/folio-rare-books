import type { BookRecord } from "./schema";
import { normalizeTitle } from "./strings";

export type CitationStyle = "bibtex" | "ris" | "chicago" | "apa" | "mla" | "plain";

export const CITATION_STYLES: Array<{ id: CitationStyle; label: string }> = [
  { id: "bibtex", label: "BibTeX" },
  { id: "ris", label: "RIS" },
  { id: "chicago", label: "Chicago" },
  { id: "apa", label: "APA" },
  { id: "mla", label: "MLA" },
  { id: "plain", label: "Plain" },
];

function authorList(record: BookRecord, separator: string): string {
  return record.creators.map((creator) => creator.name).join(separator);
}

function invertName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  const last = parts[parts.length - 1];
  const rest = parts.slice(0, -1).join(" ");
  return `${last}, ${rest}`;
}

function clean(value: string | undefined, fallback = ""): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length ? trimmed : fallback;
}

function year(record: BookRecord): string {
  if (record.year) return String(record.year);
  return record.date ?? "n.d.";
}

function imprint(record: BookRecord): string {
  const parts: string[] = [];
  if (record.place) parts.push(record.place);
  if (record.publisher) parts.push(record.publisher);
  const placePublisher = parts.join(": ");
  const date = year(record);
  if (placePublisher && date !== "n.d.") return `${placePublisher}, ${date}.`;
  if (placePublisher) return `${placePublisher}, n.d.`;
  if (date !== "n.d.") return `${date}.`;
  return "";
}

function surnameForCite(name: string): string {
  const beforeComma = name.split(",")[0]?.trim();
  const base = beforeComma || name;
  const tokens = base.split(/\s+/).filter(Boolean);
  const candidate = tokens[tokens.length - 1] ?? "item";
  return candidate.replace(/[^a-zA-Z]/g, "").toLowerCase() || "item";
}

function bibKey(record: BookRecord): string {
  const yearDigits = year(record).replace(/\D/g, "");
  return `${surnameForCite(record.creators[0]?.name ?? "item")}${yearDigits || "nd"}`;
}

export function cite(record: BookRecord, style: CitationStyle): string {
  const title = clean(record.title);
  const url = record.viewerUrl;

  switch (style) {
    case "bibtex": {
      const fields: string[] = [];
      const authors = authorList(record, " and ");
      if (authors) fields.push(`  author = {${authors}}`);
      fields.push(`  title = {${title}}`);
      if (record.publisher) fields.push(`  publisher = {${record.publisher}}`);
      if (record.place) fields.push(`  address = {${record.place}}`);
      if (record.year) fields.push(`  year = {${record.year}}`);
      else if (record.date) fields.push(`  year = {${record.date}}`);
      fields.push(`  url = {${url}}`);
      if (record.identifiers.isbn) fields.push(`  isbn = {${record.identifiers.isbn}}`);
      if (record.identifiers.oclc) fields.push(`  oclc = {${record.identifiers.oclc}}`);
      return `@book{${bibKey(record)},\n${fields.join(",\n")}\n}`;
    }
    case "ris": {
      const lines: string[] = [
        "TY  - BOOK",
        `TI  - ${title}`,
      ];
      for (const creator of record.creators) lines.push(`AU  - ${creator.name}`);
      if (record.place) lines.push(`CY  - ${record.place}`);
      if (record.publisher) lines.push(`PB  - ${record.publisher}`);
      if (record.date || record.year) lines.push(`PY  - ${year(record)}`);
      if (record.language) lines.push(`LA  - ${record.language}`);
      for (const subject of record.subjects.slice(0, 5)) lines.push(`KW  - ${subject}`);
      lines.push(`UR  - ${url}`);
      lines.push(`ER  - `);
      return lines.join("\n");
    }
    case "chicago": {
      const authors = record.creators.map((creator) => invertName(creator.name)).join("; ");
      const lead = authors ? `${authors.replace(/\.$/, "")}. ` : "";
      const publisher = [record.place, record.publisher].filter(Boolean).join(": ");
      const pub = publisher ? `${publisher}, ${year(record)}.` : `${year(record)}.`;
      return `${lead}${title}. ${pub} ${url}`;
    }
    case "apa": {
      const authors = record.creators
        .map((creator) => {
          const parts = creator.name.trim().split(/\s+/);
          if (parts.length < 2) return creator.name;
          const last = parts[parts.length - 1];
          const initials = parts
            .slice(0, -1)
            .map((part) => `${part.charAt(0).toUpperCase()}.`)
            .join(" ");
          return `${last}, ${initials}`;
        })
        .join(", ");
      const date = record.year ? `(${record.year}).` : "(n.d.).";
      return `${authors ? `${authors} ` : ""}${date} ${title}. ${record.publisher ?? ""} ${url}`.replace(/\s+/g, " ").trim();
    }
    case "mla": {
      const authors = record.creators.length
        ? record.creators.length > 1
          ? `${invertName(record.creators[0].name)}, et al.`
          : `${invertName(record.creators[0].name)}.`
        : "";
      return `${authors ? `${authors} ` : ""}${title}. ${record.publisher ? `${record.publisher}, ` : ""}${year(record)}. ${url}`;
    }
    default: {
      return [
        title,
        authorList(record, ", "),
        imprint(record),
        `Digitized: ${url}`,
        `Rights: ${record.rights.status}${record.rights.license ? ` (${record.rights.license})` : ""}`,
      ]
        .filter(Boolean)
        .join("\n");
    }
  }
}

export function shortTitle(value: string, max = 80): string {
  const normalized = normalizeTitle(value);
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}
