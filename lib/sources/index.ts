import type { SourceId } from "@/lib/schema";
import { gallica } from "./gallica";
import { googleBooks } from "./google-books";
import { gutenberg } from "./gutenberg";
import { internetArchive } from "./internet-archive";
import { openLibrary } from "./open-library";
import type { SourceAdapter } from "./types";

export const adapters: SourceAdapter[] = [
  internetArchive,
  gallica,
  googleBooks,
  openLibrary,
  gutenberg,
];

export const adapterById = Object.fromEntries(
  adapters.map((adapter) => [adapter.id, adapter]),
) as Record<SourceId, SourceAdapter>;

export { gallica, googleBooks, gutenberg, internetArchive, openLibrary };
export type { AdapterContext, AdapterResult, SourceAdapter } from "./types";
export { SOURCE_META, sourceLabel, sourceShort } from "./meta";
