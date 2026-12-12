import { sourceShort } from "@/lib/sources/meta";
import type { RightsStatus, SourceId } from "@/lib/schema";
import { cx } from "@/lib/util";

const SOURCE_STYLE: Record<SourceId, string> = {
  ia: "border-[#c6d4c0] bg-[#eef3ea] text-[#3f5a44]",
  gallica: "border-[#dbcbaa] bg-[#f6efdd] text-[#7a5c22]",
  gbooks: "border-[#c8d2e1] bg-[#eaeff7] text-[#2f4a72]",
  ol: "border-[#ddcdd9] bg-[#f6edf3] text-[#6b3b58]",
  gutenberg: "border-[#d6cfc2] bg-[#f2ece2] text-[#5c4a33]",
};

const RIGHTS_STYLE: Record<RightsStatus, string> = {
  "public-domain": "border-[#c1d5c7] bg-[#e9f2ea] text-[#33543c]",
  open: "border-[#c6d5de] bg-[#ecf3f7] text-[#2f5568]",
  unknown: "border-rule bg-paper-deep text-ink-soft",
  restricted: "border-[#e3c6bd] bg-[#f8eae5] text-[#8a3520]",
};

const RIGHTS_TEXT: Record<RightsStatus, string> = {
  "public-domain": "Public domain",
  open: "Open licence",
  unknown: "Verify rights",
  restricted: "Restricted",
};

const RIGHTS_TITLE: Record<RightsStatus, string> = {
  "public-domain": "The source states this work is in the public domain.",
  open: "The source states an open licence; check its terms.",
  unknown: "The source does not state a rights status. Verify before reuse.",
  restricted: "Access is restricted or DRM-protected.",
};

export function SourceBadge({ source }: { source: SourceId }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
        SOURCE_STYLE[source],
      )}
    >
      {sourceShort(source)}
    </span>
  );
}

export function RightsBadge({
  status,
  license,
}: {
  status: RightsStatus;
  license?: string;
}) {
  return (
    <span
      title={license ? `${RIGHTS_TITLE[status]} Licence: ${license}` : RIGHTS_TITLE[status]}
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
        RIGHTS_STYLE[status],
      )}
    >
      <span aria-hidden="true" className="text-[8px] leading-none">
        ●
      </span>
      {RIGHTS_TEXT[status]}
    </span>
  );
}
