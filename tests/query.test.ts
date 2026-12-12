import { describe, expect, it } from "vitest";
import { buildHref, parseQuery, toParams } from "@/lib/query";

describe("parseQuery", () => {
  it("applies defaults", () => {
    const query = parseQuery(new URLSearchParams("q=aldus"));
    expect(query.q).toBe("aldus");
    expect(query.page).toBe(1);
    expect(query.sort).toBe("relevance");
    expect(query.sources).toHaveLength(5);
    expect(query.hasPdf).toBe(false);
    expect(query.pdOnly).toBe(false);
  });

  it("drops unknown sources and eras", () => {
    const query = parseQuery(
      new URLSearchParams("q=x&src=ia&src=nope&era=1500-1700&era=bogus&lang=fre&lang=eng"),
    );
    expect(query.sources).toEqual(["ia"]);
    expect(query.eras).toEqual(["1500-1700"]);
    expect(query.langs).toEqual(["fr", "en"]);
  });

  it("clamps paging", () => {
    expect(parseQuery(new URLSearchParams("q=x&page=-4")).page).toBe(1);
    expect(parseQuery(new URLSearchParams("q=x&page=999")).page).toBe(50);
    expect(parseQuery(new URLSearchParams("q=x&page=abc")).page).toBe(1);
  });

  it("ignores an invalid sort", () => {
    expect(parseQuery(new URLSearchParams("q=x&sort=chaos")).sort).toBe("relevance");
  });
});

describe("buildHref", () => {
  it("omits defaults from the URL", () => {
    const query = parseQuery(new URLSearchParams("q=aldus"));
    expect(buildHref(query)).toBe("/search?q=aldus");
  });

  it("round-trips filters", () => {
    const query = parseQuery(
      new URLSearchParams("q=aldus&src=ia&src=gallica&era=1500-1700&lang=la&has=pdf&pd=1&sort=title&page=3"),
    );
    const href = buildHref(query);
    const reparsed = parseQuery(new URLSearchParams(href.split("?")[1]));

    expect(reparsed.q).toBe("aldus");
    expect(reparsed.sources).toEqual(["ia", "gallica"]);
    expect(reparsed.eras).toEqual(["1500-1700"]);
    expect(reparsed.langs).toEqual(["la"]);
    expect(reparsed.hasPdf).toBe(true);
    expect(reparsed.pdOnly).toBe(true);
    expect(reparsed.sort).toBe("title");
    expect(reparsed.page).toBe(3);
  });

  it("builds hrefs from partial state objects", () => {
    const query = parseQuery(new URLSearchParams("q=aldus"));
    expect(buildHref(query, { page: 2 })).toBe("/search?q=aldus&page=2");
  });
});

describe("toParams", () => {
  it("expands arrays", () => {
    const params = toParams({ q: "x", src: ["ia", "ol"] });
    expect(params.getAll("src")).toEqual(["ia", "ol"]);
  });
});
