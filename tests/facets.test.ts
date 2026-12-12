import { describe, expect, it } from "vitest";
import { buildFacets } from "@/lib/facets";
import { dedupe } from "@/lib/dedupe";
import { bookRecordSchema, type BookDraft } from "@/lib/schema";
import { parseQuery } from "@/lib/query";

function make(overrides: Partial<BookDraft>) {
  return bookRecordSchema.parse({
    source: "ia",
    sourceId: "id",
    title: "Title",
    viewerUrl: "https://archive.org/details/id",
    ...overrides,
  });
}

describe("buildFacets", () => {
  it("counts groups once per source, language and era", () => {
    const groups = dedupe([
      make({ sourceId: "a", year: 1499, language: "la", pdfUrl: "https://x.test/a.pdf" }),
      make({
        source: "gallica",
        sourceId: "ark:/12148/b",
        title: "Title",
        year: 1499,
        language: "la",
        viewerUrl: "https://gallica.bnf.fr/ark:/12148/b",
      }),
      make({ sourceId: "c", title: "Other", year: 1850, language: "en" }),
    ]);

    const facets = buildFacets(groups, parseQuery(new URLSearchParams("q=x")));
    const byId = Object.fromEntries(facets.map((facet) => [facet.id, facet]));

    const sourceValues = Object.fromEntries(byId.source.values.map((v) => [v.value, v.count]));
    expect(sourceValues.ia).toBe(2);
    expect(sourceValues.gallica).toBe(1);

    const eraValues = Object.fromEntries(byId.era.values.map((v) => [v.value, v.count]));
    expect(eraValues["pre-1500"]).toBe(1);
    expect(eraValues["1800-1900"]).toBe(1);

    const langValues = Object.fromEntries(byId.lang.values.map((v) => [v.value, v.count]));
    expect(langValues.la).toBe(1);

    const pdf = byId.format.values.find((value) => value.value === "pdf");
    expect(pdf?.count).toBe(1);
  });
});
