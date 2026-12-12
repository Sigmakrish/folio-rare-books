"use client";

import { useState } from "react";
import { cx } from "@/lib/util";

export function Cover({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const base = cx("overflow-hidden rounded-sm border border-rule/80 bg-paper-deep", className);

  if (!src || failed) {
    return (
      <div className={cx(base, "flex items-center justify-center")} aria-hidden="true">
        <span className="font-display text-2xl text-ink-faint/60">✦</span>
      </div>
    );
  }

  return (
    <div className={base}>
      {/* External covers come from five different CDNs; next/image adds no value here. */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
