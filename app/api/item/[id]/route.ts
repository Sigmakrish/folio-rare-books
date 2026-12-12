import { loadItem, normalizeItemId } from "@/lib/item";
import { allow, clientKey } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!allow(clientKey(request))) {
    return Response.json(
      { error: "rate_limited", message: "Too many requests. Try again in a minute." },
      { status: 429, headers: { "retry-after": "60" } },
    );
  }

  const { id } = await context.params;
  const detail = await loadItem(normalizeItemId(id));

  if (!detail) {
    return Response.json({ error: "not_found", message: "No record for that id." }, { status: 404 });
  }

  return Response.json(detail, {
    headers: { "cache-control": "public, max-age=600, stale-while-revalidate=3600" },
  });
}
