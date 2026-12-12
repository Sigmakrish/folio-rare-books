export type SavedItem = {
  key: string;
  source: string;
  sourceId: string;
  title: string;
  creators: string[];
  year?: number;
  thumbnail?: string;
  pdfUrl?: string;
  viewerUrl: string;
  savedAt: number;
};

const STORAGE_KEY = "folio:saved:v1";
const EVENT = "folio:saved";

export function readSaved(): SavedItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.key === "string");
  } catch {
    return [];
  }
}

function emit(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EVENT));
}

function write(items: SavedItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage may be full or blocked; the UI still reflects in-memory truth.
  }
  emit();
}

export function isSaved(key: string): boolean {
  return readSaved().some((item) => item.key === key);
}

export function toggleSaved(item: SavedItem): boolean {
  const items = readSaved();
  const exists = items.some((existing) => existing.key === item.key);
  if (exists) {
    write(items.filter((existing) => existing.key !== item.key));
    return false;
  }
  write([{ ...item, savedAt: Date.now() }, ...items]);
  return true;
}

export function removeSaved(key: string): void {
  write(readSaved().filter((item) => item.key !== key));
}

export function subscribeSaved(listener: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = () => listener();
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
