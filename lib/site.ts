/**
 * Canonical origin for absolute URLs in metadata, robots and the sitemap.
 * Set NEXT_PUBLIC_SITE_URL in the deployment environment; localhost is only a
 * development fallback.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";
