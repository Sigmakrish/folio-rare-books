import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { SavedCount } from "@/components/saved-count";
import { SOURCE_META } from "@/lib/sources/meta";
import { SOURCE_IDS } from "@/lib/schema";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";

const DESCRIPTION =
  "Search digitized rare books across the Internet Archive, Gallica, Google Books, Open Library and Project Gutenberg — then find every scan of the same edition.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Folio — rare book index",
    template: "%s · Folio",
  },
  description: DESCRIPTION,
  applicationName: "Folio",
  openGraph: {
    type: "website",
    siteName: "Folio",
    title: "Folio — rare book index",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Folio — rare book index",
    description: DESCRIPTION,
  },
  keywords: [
    "rare books",
    "incunabula",
    "early printed books",
    "public domain books",
    "digitized manuscripts",
    "Gallica",
    "Internet Archive",
    "Open Library",
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-40 border-b border-rule/70 bg-paper/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-5">
            <Link href="/" className="group flex items-baseline gap-2.5">
              <span className="font-display text-[26px] leading-none tracking-tight text-ink transition group-hover:text-accent">
                Folio
              </span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint sm:block">
                rare book index
              </span>
            </Link>

            <nav className="ml-auto flex items-center gap-1 text-[13px]">
              <Link
                href="/search"
                className="rounded-full px-3.5 py-2 text-ink-soft transition hover:bg-paper-deep hover:text-ink"
              >
                Search
              </Link>
              <Link
                href="/saved"
                className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-ink-soft transition hover:bg-paper-deep hover:text-ink"
              >
                Saved
                <SavedCount />
              </Link>
            </nav>
          </div>
        </header>

        <div className="flex-1">{children}</div>

        <footer className="mt-24 border-t border-rule/70 bg-paper-deep/40">
          <div className="mx-auto w-full max-w-6xl px-5 py-10 text-[13px] text-ink-soft">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p className="font-display text-lg text-ink">Folio</p>
              <p className="max-w-xl leading-relaxed">
                An index of open-access digitizations. Metadata only — every file stays on the
                server of the institution that holds the book.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
              {SOURCE_IDS.map((id) => (
                <a
                  key={id}
                  href={SOURCE_META[id].homepage}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition hover:text-accent"
                >
                  {SOURCE_META[id].label} ↗
                </a>
              ))}
            </div>

            <p className="mt-6 max-w-3xl text-xs leading-relaxed text-ink-faint">
              Rights statements are reproduced from each source exactly as reported and may lag
              reality. Public-domain status is jurisdiction-specific: a book free to reuse in the
              United States may still be protected elsewhere. Verify with the holding institution
              before publishing or redistributing a scan.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
