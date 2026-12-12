const DIACRITICS = /[\u0300-\u036f]/g;

export function deaccent(value: string): string {
  return value.normalize("NFD").replace(DIACRITICS, "");
}

export function normalizeText(value: string): string {
  return deaccent(value)
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc'`´]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const LEADING_ARTICLE =
  /^(the|a|an|le|la|les|l|un|une|der|die|das|den|dem|des|il|lo|gli|la|el|los|las|het|een|de|du)\s+/;

export function normalizeTitle(value: string): string {
  // Expand French/Italian elision so "L'Histoire" and "L Histoire" normalize alike.
  const expanded = value.replace(/(^|[\s([{"])([ldjmtcsnqu])[\u2019']/gi, "$1$2 ");
  let title = normalizeText(expanded);
  // Strip a leading article once, and again for stuttered cataloguing ("the the").
  title = title.replace(LEADING_ARTICLE, "");
  title = title.replace(LEADING_ARTICLE, "");
  return title;
}

export function titleKey(value: string): string {
  return normalizeTitle(value).replace(/\s+/g, "");
}

/** Surname-ish last token, used for fuzzy author comparison. */
export function surname(value: string): string {
  const cleaned = normalizeText(value.replace(/\([^)]*\)/g, ""));
  if (!cleaned) return "";
  const parts = cleaned.split(" ").filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}

export function jaro(a: string, b: string): number {
  if (a === b) return 1;
  const la = a.length;
  const lb = b.length;
  if (!la || !lb) return 0;

  const range = Math.max(0, Math.floor(Math.max(la, lb) / 2) - 1);
  const matchedA = new Array<boolean>(la).fill(false);
  const matchedB = new Array<boolean>(lb).fill(false);
  let matches = 0;

  for (let i = 0; i < la; i += 1) {
    const start = Math.max(0, i - range);
    const end = Math.min(i + range + 1, lb);
    for (let j = start; j < end; j += 1) {
      if (matchedB[j] || a[i] !== b[j]) continue;
      matchedA[i] = true;
      matchedB[j] = true;
      matches += 1;
      break;
    }
  }

  if (matches === 0) return 0;

  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < la; i += 1) {
    if (!matchedA[i]) continue;
    while (!matchedB[k]) k += 1;
    if (a[i] !== b[k]) transpositions += 1;
    k += 1;
  }
  transpositions /= 2;

  return (
    (matches / la + matches / lb + (matches - transpositions) / matches) / 3
  );
}

export function jaroWinkler(a: string, b: string): number {
  const score = jaro(a, b);
  let prefix = 0;
  const max = Math.min(4, a.length, b.length);
  for (let i = 0; i < max; i += 1) {
    if (a[i] === b[i]) prefix += 1;
    else break;
  }
  return score + prefix * 0.1 * (1 - score);
}
