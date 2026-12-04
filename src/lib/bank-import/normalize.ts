/** Gemeinsame Helfer für Bank-Importe. */

export type DecimalMark = "auto" | "," | ".";
export type DateOrder = "auto" | "dmy" | "mdy" | "ymd";

/** Betrag lesen. `decimal`: Dezimalzeichen, „auto“ erkennt 1.234,56 und 1,234.56 am letzten Trenner. */
export function parseBankAmount(raw: string | null | undefined, decimal: DecimalMark = "auto"): number | null {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/\s|€|EUR/gi, "");
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { negative = true; s = s.slice(0, -1); } // „12,50-“
  if (s.endsWith("+")) s = s.slice(0, -1);
  if (s.startsWith("-")) { negative = !negative; s = s.slice(1); }
  if (s.startsWith("+")) s = s.slice(1);
  const comma = decimal === "," || (decimal === "auto" && s.lastIndexOf(",") > s.lastIndexOf("."));
  s = comma ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""); // 1.234,56 bzw. 1,234.56
  if (!/^\d*\.?\d+$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.round((negative ? -n : n) * 100) / 100;
}

const iso = (y: number, m: number, d: number) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null);
const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

/**
 * Datum → JJJJ-MM-TT. `order` „auto“: JJJJ-MM-TT (auch mit Uhrzeit), TT.MM.JJ(JJ), TT/MM/JJJJ, TT-MM-JJJJ.
 * Mit fester Reihenfolge (z. B. „mdy“ für US-Exporte) gilt sie für jedes Trennzeichen.
 */
export function parseBankDate(raw: string | null | undefined, order: DateOrder = "auto"): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  const ymd = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:$|[T ])/);
  if (ymd && (order === "auto" || order === "ymd")) return iso(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})(?:$|[T ,])/);
  if (!m || order === "ymd") return null;
  return order === "mdy" ? iso(year(m[3]), Number(m[1]), Number(m[2])) : iso(year(m[3]), Number(m[2]), Number(m[1]));
}

export const normalizeIban = (s: string | null | undefined) => {
  const v = (s ?? "").replace(/\s+/g, "").toUpperCase();
  return /^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(v) ? v : null;
};

export const cleanText = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

export type TextEncodingChoice = "auto" | "utf-8" | "windows-1252";

/** Bytes → Text: UTF-8 (mit BOM), sonst Windows-1252 (Sparkasse/Volksbank-Exporte). Fest gewählt geht vor. */
export function decodeText(buf: Uint8Array, encoding: TextEncodingChoice = "auto"): string {
  const hasBom = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  if (encoding === "windows-1252") return new TextDecoder("windows-1252").decode(buf);
  if (encoding === "utf-8" || hasBom) return new TextDecoder("utf-8").decode(hasBom ? buf.subarray(3) : buf);
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(buf);
  if (!utf8.includes("\uFFFD")) return utf8;
  return new TextDecoder("windows-1252").decode(buf);
}
