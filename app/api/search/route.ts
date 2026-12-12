import { parseQuery } from "@/lib/query";
import { allow, clientKey } from "@/lib/ratelimit";
import { runSearch } from "@/lib/search";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: Request) {
  if (!allow(clientKey(request))) {
    return Response.json(
      { error: "rate_limited", message: "Too many searches. Try again in a minute." },
      { status: 429, headers: { "retry-after": "60" } },
    );
  }

  const url = new URL(request.url);
  const query = parseQuery(url.searchParams);

  if (!query.q.trim()) {
    return Response.json(
      { error: "missing_query", message: "Pass a search term as ?q=" },
      { status: 400 },
    );
  }

  try {
    const results = await runSearch(query);
    return Response.json(results, {
      headers: {
        "cache-control": "public, max-age=60, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    return Response.json(
      {
        error: "search_failed",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 },
    );
  }
}
