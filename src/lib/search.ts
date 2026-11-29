/**
 * Gemeinsame Typen & reine Hilfsfunktionen der globalen Suche (⌘K).
 * Ohne Datenbankzugriff – testbar und im Client wie auf dem Server nutzbar.
 */

export type SearchHitKind = "INVOICE" | "QUOTE" | "CANCELLATION" | "CREDIT_NOTE" | "CUSTOMER" | "PROJECT" | "RECEIPT";

export type SearchHit = {
  kind: SearchHitKind;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  amount?: number | null;
  /** Dokumentstatus (DocumentStatus) bzw. Projekt-/Belegstatus */
  status?: string | null;
  /** Projektfarbe */
  color?: string | null;
};

export type SearchResponse = {
  query: string;
  documents: SearchHit[];
  contacts: SearchHit[];
  receipts: SearchHit[];
};

export const MAX_QUERY_LENGTH = 80;

export const normalizeQuery = (q: string | null | undefined) => (q ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);

/**
 * Erkennt Betragseingaben: „1.144,49“, „1144,49“, „1144.49“, „5.057“, „5057“, „97,97 €“, „-12,90“.
 * Ganze Zahlen ohne Nachkommastellen suchen den ganzen Euro-Bereich ab (5057 → 5057,00 … 5057,99).
 * Liefert [min, max] inklusive oder null, wenn die Eingabe kein Betrag ist.
 */
export function parseAmountQuery(q: string): { min: number; max: number } | null {
  const s = q.replace(/€|eur\b/gi, "").replace(/\s/g, "").replace(/^[-−]/, "");
  if (!s || !/^\d[\d.,]*$/.test(s)) return null;

  let normalized: string;
  let hasDecimals: boolean;
  if (s.includes(",") && s.includes(".")) {
    // Deutsch: Punkt = Tausender, Komma = Dezimal (1.144,49)
    if (!/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s)) return null;
    normalized = s.replace(/\./g, "").replace(",", ".");
    hasDecimals = true;
  } else if (s.includes(",")) {
    if (!/^\d+,\d{1,2}$/.test(s)) return null;
    normalized = s.replace(",", ".");
    hasDecimals = true;
  } else if (s.includes(".")) {
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, ""); // 5.057 → Tausenderpunkt
      hasDecimals = false;
    } else if (/^\d+\.\d{1,2}$/.test(s)) {
      normalized = s; // 1144.49
      hasDecimals = true;
    } else return null;
  } else {
    normalized = s;
    hasDecimals = false;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0 || value > 1e9) return null;
  // Halbe Cent Toleranz gegen Rundungsartefakte in der Datenbank
  return hasDecimals ? { min: value - 0.005, max: value + 0.005 } : { min: value, max: value + 0.995 };
}

/** Lokale Filterung für Navigation & Aktionen: alle Wörter müssen vorkommen (umlaut-tolerant). */
const fold = (s: string) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
export function matchesWords(haystack: string, query: string): boolean {
  const h = fold(haystack);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => h.includes(w));
}
