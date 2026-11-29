/**
 * Fachliche Validierungen (client- & serverseitig nutzbar, ohne Abhängigkeiten).
 */

/** Entfernt Leerzeichen und wandelt in Großbuchstaben. */
export const compact = (v: string) => v.replace(/\s+/g, "").toUpperCase();

/** Ersetzt Buchstaben durch Zahlen (A=10 … Z=35) und berechnet Modulo 97 stückweise. */
function mod97(input: string): number {
  const digits = input.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (let i = 0; i < digits.length; i += 7) {
    rest = Number(String(rest) + digits.slice(i, i + 7)) % 97;
  }
  return rest;
}

/** IBAN-Prüfung nach ISO 13616 (Länge je Land + Prüfsumme mod 97 = 1). */
const IBAN_LENGTHS: Record<string, number> = {
  DE: 22, AT: 20, CH: 21, LI: 21, NL: 18, BE: 16, LU: 20, FR: 27, IT: 27, ES: 24,
  PL: 28, DK: 18, SE: 24, FI: 18, IE: 22, PT: 25, CZ: 24, GB: 22, NO: 15,
};

export function isValidIban(raw: string): boolean {
  const iban = compact(raw);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const expected = IBAN_LENGTHS[iban.slice(0, 2)];
  if (expected && iban.length !== expected) return false;
  return mod97(iban.slice(4) + iban.slice(0, 4)) === 1;
}

/** IBAN in 4er-Gruppen für die Anzeige. */
export const formatIban = (raw: string) => compact(raw).replace(/(.{4})/g, "$1 ").trim();

/** BIC / SWIFT: 8 oder 11 Zeichen. */
export const isValidBic = (raw: string) => /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(compact(raw));

/**
 * USt-IdNr. (EU). Für DE streng (DE + 9 Ziffern), sonst Ländercode + 2–13 Zeichen.
 * Hinweis: Eine echte Gültigkeitsprüfung erfolgt nur über das BZSt / VIES.
 */
export function isValidVatId(raw: string): boolean {
  const v = compact(raw);
  if (v.startsWith("DE")) return /^DE\d{9}$/.test(v);
  return /^[A-Z]{2}[0-9A-Z+*.]{2,13}$/.test(v);
}

/**
 * Leitweg-ID (KoSIT): Grobadressierung (2–12 Ziffern) – optionale Feinadressierung
 * (bis 30 alphanumerische Zeichen) – Prüfziffer (2 Ziffern).
 */
export const LEITWEG_PATTERN = /^\d{2,12}(-[A-Z0-9]{1,30})?-\d{2}$/;

export function isLeitwegFormat(raw: string): boolean {
  return LEITWEG_PATTERN.test(compact(raw));
}

/** Prüfziffer nach ISO/IEC 7064 Mod 97-10 über Grob- und Feinadressierung. */
export function isLeitwegChecksumValid(raw: string): boolean {
  const id = compact(raw);
  if (!isLeitwegFormat(id)) return false;
  return mod97(id.replace(/-/g, "")) === 1;
}

/** Berechnet die Prüfziffer für Grob-[-Fein]-Adressierung (z. B. für Testdaten). */
export function leitwegCheckDigits(prefix: string): string {
  const base = compact(prefix).replace(/-/g, "");
  return String(98 - mod97(base + "00")).padStart(2, "0");
}

export const isHexColor = (v: string) => /^#[0-9A-Fa-f]{6}$/.test(v);
