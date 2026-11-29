const LEGAL = /\b(gmbh|ag|kg|ohg|ug|mbh|gbr|e\.?\s?k\.?|e\.?\s?v\.?|se|partg|ltd|inc|co|und|&|der|die|das)\b\.?/gi;

/** Umlaute transliterieren, nur A–Z/0–9 behalten. */
const ascii = (s: string) =>
  s
    .replace(/ä/gi, "ae")
    .replace(/ö/gi, "oe")
    .replace(/ü/gi, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ");

/**
 * Kürzel-Vorschlag für Kunden (Platzhalter {CUSTOMER} in eigenen Nummernvorlagen): Initialen der Namensbestandteile (ohne Rechtsform),
 * bei nur einem Wort die ersten 3 Buchstaben. Kollisionen werden mit Ziffern aufgelöst.
 *   „Nordlicht Medien GmbH“ → NM · „Stadtverwaltung Musterstadt“ → SM · „Hetzner“ → HET
 */
export function deriveShortCode(name: string, taken: Iterable<string> = []): string {
  const words = ascii(name.replace(LEGAL, " ")).split(/\s+/).filter(Boolean);
  let base = words.length >= 2 ? words.slice(0, 4).map((w) => w[0]).join("") : (words[0] ?? "KD").slice(0, 3);
  if (base.length < 2) base = (base + "X").slice(0, 2);
  const used = new Set([...taken].map((t) => t.toUpperCase()));
  if (!used.has(base)) return base;
  for (let i = 2; i < 100; i++) {
    const candidate = `${base.slice(0, 5)}${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base.slice(0, 3)}${Date.now() % 1000}`;
}

export const SHORT_CODE_PATTERN = /^[A-Z0-9]{2,6}$/;
