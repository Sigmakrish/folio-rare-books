const ISO3_TO_ISO1: Record<string, string> = {
  eng: "en",
  enm: "en",
  ang: "ang",
  fre: "fr",
  fra: "fr",
  frm: "fr",
  fmo: "fr",
  ger: "de",
  deu: "de",
  gmh: "de",
  gsw: "de",
  lat: "la",
  ita: "it",
  spa: "es",
  dut: "nl",
  nld: "nl",
  por: "pt",
  rus: "ru",
  gre: "el",
  grc: "el",
  heb: "he",
  ara: "ar",
  chi: "zh",
  zho: "zh",
  jpn: "ja",
  kor: "ko",
  swe: "sv",
  dan: "da",
  nor: "no",
  nob: "no",
  nno: "no",
  pol: "pl",
  cze: "cs",
  ces: "cs",
  hun: "hu",
  fin: "fi",
  tur: "tr",
  san: "sa",
  per: "fa",
  fas: "fa",
  ice: "is",
  isl: "is",
  wel: "cy",
  cym: "cy",
  gle: "ga",
  cat: "ca",
  rum: "ro",
  ron: "ro",
  srp: "sr",
  hrv: "hr",
  slo: "sk",
  slk: "sk",
  slv: "sl",
  ukr: "uk",
  arm: "hy",
  hye: "hy",
  geo: "ka",
  kat: "ka",
  urd: "ur",
  hin: "hi",
  ben: "bn",
  tam: "ta",
  tel: "te",
  mal: "ml",
  tib: "bo",
  cop: "cop",
  syr: "syr",
  egy: "egy",
  akk: "akk",
  chu: "cu",
  sco: "sco",
  epo: "eo",
  ido: "io",
  afr: "af",
  swa: "sw",
  vie: "vi",
  tha: "th",
  ind: "id",
  may: "ms",
  msa: "ms",
  est: "et",
  lav: "lv",
  lit: "lt",
  bel: "be",
  bos: "bs",
  mac: "mk",
  mkd: "mk",
  alb: "sq",
  sqi: "sq",
};

const BY_NAME: Record<string, string> = {
  english: "en",
  "english, middle": "en",
  "english, old": "ang",
  "anglo saxon": "ang",
  french: "fr",
  "french, middle": "fr",
  german: "de",
  "german, middle high": "de",
  latin: "la",
  italian: "it",
  spanish: "es",
  dutch: "nl",
  flemish: "nl",
  portuguese: "pt",
  russian: "ru",
  greek: "el",
  "greek, ancient": "el",
  "ancient greek": "el",
  hebrew: "he",
  arabic: "ar",
  chinese: "zh",
  japanese: "ja",
  korean: "ko",
  swedish: "sv",
  danish: "da",
  norwegian: "no",
  polish: "pl",
  czech: "cs",
  hungarian: "hu",
  finnish: "fi",
  turkish: "tr",
  sanskrit: "sa",
  persian: "fa",
  icelandic: "is",
  welsh: "cy",
  irish: "ga",
  catalan: "ca",
  romanian: "ro",
  serbian: "sr",
  croatian: "hr",
  slovak: "sk",
  slovene: "sl",
  ukrainian: "uk",
  armenian: "hy",
  georgian: "ka",
  urdu: "ur",
  hindi: "hi",
  bengali: "bn",
  tamil: "ta",
  telugu: "te",
  malayalam: "ml",
  tibetan: "bo",
  coptic: "cop",
  syriac: "syr",
  egyptian: "egy",
  akkadian: "akk",
  "church slavonic": "cu",
  esperanto: "eo",
  afrikaans: "af",
  swahili: "sw",
  vietnamese: "vi",
  thai: "th",
  indonesian: "id",
  malay: "ms",
  estonian: "et",
  latvian: "lv",
  lithuanian: "lt",
  belarusian: "be",
  albanian: "sq",
};

const DISPLAY = new Map<string, string>();
try {
  const names = new Intl.DisplayNames(["en"], { type: "language" });
  for (const code of new Set(Object.values(ISO3_TO_ISO1))) {
    try {
      const label = names.of(code);
      if (label && label.toLowerCase() !== code.toLowerCase()) DISPLAY.set(code, label);
    } catch {
      // Some codes are structurally valid but unknown to ICU.
    }
  }
} catch {
  // Intl.DisplayNames unavailable — fall back to uppercase codes.
}

export function normalizeLang(value: string | undefined | null): string {
  if (!value) return "";
  const raw = String(value).trim().toLowerCase().replace(/_/g, "-");
  if (!raw) return "";
  const byName = BY_NAME[raw];
  if (byName) return byName;
  const base = raw.split("-")[0];
  const byBaseName = BY_NAME[base];
  if (byBaseName) return byBaseName;
  if (ISO3_TO_ISO1[base]) return ISO3_TO_ISO1[base];
  if (/^[a-z]{2}$/.test(base)) return base;
  if (/^[a-z]{3}$/.test(base)) return base;
  return base.slice(0, 3);
}

export function languageLabel(code: string | undefined): string {
  if (!code) return "Unknown";
  const normalized = normalizeLang(code);
  if (!normalized) return "Unknown";
  const display = DISPLAY.get(normalized);
  if (display) return display;
  if (normalized.length === 2) return normalized.toUpperCase();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}
