import { sourceShort } from "@/lib/sources/meta";
import type { SourceStatus } from "@/lib/search";
import { cx } from "@/lib/util";

const DOT: Record<SourceStatus["state"], string> = {
  ok: "bg-moss",
  timeout: "bg-gold",
  error: "bg-accent",
};

const LABEL: Record<SourceStatus["state"], (count: number) => string> = {
  ok: (count) => String(count),
  timeout: () => "timed out",
  error: () => "unavailable",
};

export function SourceStatusList({ status }: { status: SourceStatus[] }) {
  if (!status.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {status.map((entry) => (
        <span
          key={entry.source}
          className="inline-flex items-center gap-1.5 text-[11px] text-ink-faint"
          title={entry.message ?? undefined}
        >
          <span className={cx("h-1.5 w-1.5 rounded-full", DOT[entry.state])} aria-hidden="true" />
          <span>{sourceShort(entry.source)}</span>
          <span className="tabular-nums">
            {LABEL[entry.state](entry.count)}
          </span>
        </span>
      ))}
    </div>
  );
}
