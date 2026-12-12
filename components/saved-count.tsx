"use client";

import { useEffect, useState } from "react";
import { readSaved, subscribeSaved } from "@/lib/saved";

export function SavedCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () => setCount(readSaved().length);
    update();
    return subscribeSaved(update);
  }, []);

  if (!count) return null;

  return (
    <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-paper">
      {count}
    </span>
  );
}
