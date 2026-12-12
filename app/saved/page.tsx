import type { Metadata } from "next";
import { SavedList } from "@/components/saved-list";

export const metadata: Metadata = {
  title: "Saved books",
  robots: { index: false, follow: false },
};

export default function SavedPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-5 pb-24 pt-10">
      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-accent">
        Reading list
      </p>
      <h1 className="mt-2 font-display text-[38px] leading-tight tracking-tight text-ink">
        Saved books
      </h1>
      <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-ink-soft">
        Kept in this browser&apos;s local storage. Clear your site data and they are gone — no
        account, no sync.
      </p>

      <SavedList />
    </main>
  );
}
