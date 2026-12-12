import { describe, expect, it } from "vitest";
import { dedupe, groupHasPdf } from "@/lib/dedupe";
import { bookRecordSchema, type BookDraft } from "@/lib/schema";
import { jaroWinkler, normalizeTitle, surname } from "@/lib/strings";
import { normalizeLang, languageLabel } from "@/lib/languages";

const base: BookDraft = {
  source: "ia",
  sourceId: "hypnerotomachia1499",
  title: "Hypnerotomachia Poliphili",
  creators: [{ name: "Francesco Colonna", role: "author" }],
  year: 1499,
  viewerUrl: "https://archive.org/details/hypnerotomachia1499",
};

function make(overrides: Partial<BookDraft>) {
  return bookRecordSchema.parse({ ...base, ...overrides });
}

describe("dedupe", () => {
  it("merges the same edition across sources", () => {
    const groups = dedupe([
      make({ source: "ia" }),
      make({
        source: "gallica",
        sourceId: "ark:/12148/bpt6k12345",
        viewerUrl: "https://gallica.bnf.fr/ark:/12148/bpt6k12345",
      }),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].copies).toHaveLength(1);
  });

  it("merges on a shared OCLC even when titles differ slightly", () => {
    const groups = dedupe([
      make({ identifiers: { oclc: "1234567" } }),
      make({
        source: "gbooks",
        sourceId: "abc",
        title: "Hypnerotomachia Poliphili: the strife of love",
        identifiers: { oclc: "1234567" },
      }),
    ]);

    expect(groups).toHaveLength(1);
  });

  it("keeps clearly different editions apart", () => {
    const groups = dedupe([
      make({ year: 1499 }),
      make({ source: "gbooks", sourceId: "def", title: "Hypnerotomachia Poliphili", year: 1592 }),
    ]);

    expect(groups).toHaveLength(2);
  });

  it("merges different scans of one edition when identifiers do not overlap", () => {
    const groups = dedupe([
      make({ sourceId: "scan-a", identifiers: { ia: "scan-a" } }),
      make({
        source: "ol",
        sourceId: "/works/OL1W",
        title: "Hypnerotomachia Poliphili: ubi humana omnia non nisi somnium",
        identifiers: { ia: "scan-b" },
      }),
    ]);

    expect(groups).toHaveLength(1);
  });

  it("does not merge conflicting OCLC records", () => {
    const groups = dedupe([
      make({ identifiers: { oclc: "111111" } }),
      make({ source: "gbooks", sourceId: "def", identifiers: { oclc: "222222" } }),
    ]);

    expect(groups).toHaveLength(2);
  });

  it("prefers the copy with a direct PDF as the representative", () => {
    const [group] = dedupe([
      make({ pdfUrl: "https://archive.org/download/x/x.pdf" }),
      make({ source: "ol", sourceId: "/works/OL1W" }),
    ]);

    expect(groupHasPdf(group)).toBe(true);
    expect(group.primary.source).toBe("ia");
  });
});

describe("strings", () => {
  it("strips leading articles for title comparison", () => {
    expect(normalizeTitle("The Arte of English Poesie")).toBe("arte of english poesie");
    expect(normalizeTitle("L'Histoire de France")).toBe("histoire de france");
  });

  it("scores near-identical titles highly", () => {
    const score = jaroWinkler(
      normalizeTitle("Hypnerotomachia Poliphili"),
      normalizeTitle("Hypnerotomachia Poliphili"),
    );
    expect(score).toBe(1);
  });

  it("extracts a surname", () => {
    expect(surname("Francesco Colonna")).toBe("colonna");
    expect(surname("Colonna, Francesco")).toBe("francesco");
  });
});

describe("languages", () => {
  it("normalizes three-letter and named codes", () => {
    expect(normalizeLang("fre")).toBe("fr");
    expect(normalizeLang("English")).toBe("en");
    expect(normalizeLang("ger")).toBe("de");
    expect(normalizeLang("")).toBe("");
  });

  it("renders readable labels", () => {
    expect(languageLabel("la")).toBe("Latin");
    expect(languageLabel("fr")).toBe("French");
  });
});
