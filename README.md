# Folio — rare book index

**Live:** https://folio-rare-books.vercel.app

A search engine for **legally open digitizations of rare books**. One query fans out to five
institutional catalogues, normalizes the results into a single schema, clusters scans that belong
to the same edition, and deep-links to the holding library's viewer and PDF.

Metadata only: no file is ever proxied, cached or rehosted.

## Sources

| Source | API | Native PDF |
| --- | --- | --- |
| Internet Archive | `advancedsearch.php` + `/metadata/{id}` | yes, direct |
| Gallica (BnF) | catalogue SRU 1.2 (`catalogue.bnf.fr`), UNIMARC 856 → ARK | yes, `ark:/…​.pdf` |
| Google Books | Books API v1 | public-domain only; ACS/DRM excluded |
| Open Library | `search.json` | indirect (links to IA scans) |
| Project Gutenberg | OPDS feed (`search.opds`) | none — EPUB and HTML |

No API keys are required. Optional:

```
# .env.local
GOOGLE_BOOKS_API_KEY=      # raises Google Books quota and improves rate limits
UPSTASH_REDIS_REST_URL=    # optional shared cache
UPSTASH_REDIS_REST_TOKEN=
```

Google Books serves anonymous requests, but its quota is per IP: on a shared or busy address
searches may report it as unavailable (HTTP 429) until a key is configured. Gallica's own CDN
blocks many datacentre IPs (HTTP 403), so the adapter queries the BnF catalogue SRU service and
follows each record's 856 field to the Gallica ARK instead.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm test           # vitest: dedupe, query state, facets
npm run typecheck
```

## Deploy

The app is a plain Next.js 15 project with no database or file storage, so Vercel's free Hobby
tier runs it as-is. Search and item routes declare `maxDuration = 30` because a live fan-out can
take several seconds on a cold function.

```
# Vercel → Project → Settings → Environment Variables
NEXT_PUBLIC_SITE_URL=https://your-project.vercel.app   # canonical origin for OG/share tags
GOOGLE_BOOKS_API_KEY=                                   # recommended; lifts the anonymous quota
UPSTASH_REDIS_REST_URL=                                 # optional: shared cache across instances
UPSTASH_REDIS_REST_TOKEN=
```

`vercel.json` pins the function region to `bom1`; change it to the region nearest your users.
Without Upstash the search cache and the per-IP rate limiter are in-memory and therefore
per-instance — acceptable for low traffic, not a hard guarantee.

## How a search works

```
lib/schema.ts        canonical BookRecord (zod) — every adapter normalizes into it
lib/sources/*.ts     one adapter per source, 7–9 s timeout each
lib/search.ts        fan-out → validate → dedupe → filter → rank; pages slice one cached snapshot
lib/dedupe.ts        cluster by OCLC → ISBN → LCCN → ARK → IA id → fuzzy title+author+year
lib/rank.ts          term coverage, exact-title boost, source authority, PDF/licence boosts
lib/facets.ts        counts computed over the deduped set, not the raw stream
lib/cache.ts         in-memory TTL cache, optional Upstash Redis, in-flight de-duplication
lib/query.ts         URL ⇄ Query state, so every search is shareable
```

Failure isolation: a source that throws or times out contributes zero records and a status line in
the results header — it never blanks the page.

## API

- `GET /api/search?q=aldus&src=ia&src=gallica&era=1500-1700&lang=la&has=pdf&pd=1&sort=title&page=1`
- `GET /api/item/{source}:{sourceId}`

Both are rate limited in memory (20 requests/minute per IP by default, `lib/ratelimit.ts`).

## Legal note

Folio indexes and links; it does not host. Rights statuses are reproduced from each source and may
lag reality. Public-domain status is jurisdiction-specific — verify with the holding institution
before republishing a scan. Shadow libraries are deliberately out of scope.
