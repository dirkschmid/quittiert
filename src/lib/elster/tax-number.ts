/**
 * Steuernummer im ELSTER-Format: Auf dem Bescheid steht sie im Format des Landes (z. B. 198/815/08152), ELSTER
 * erwartet 13 Ziffern im vereinheitlichten Bundesschema (z. B. 9198081508152). Welches Land, lässt sich an der Nummer
 * nicht sicher erkennen, deshalb gehört das Bundesland des Finanzamts dazu.
 *
 * Quelle: ELSTER, „Prüfung der Steuer- und Steueridentifikationsnummer“, Tabelle Standardschema der Länder und
 * vereinheitlichtes Bundesschema; die Beispiele sind die Testnummern daraus.
 */

export const TAX_STATES = [
  { code: "BW", name: "Baden-Württemberg" },
  { code: "BY", name: "Bayern" },
  { code: "BE", name: "Berlin" },
  { code: "BB", name: "Brandenburg" },
  { code: "HB", name: "Bremen" },
  { code: "HH", name: "Hamburg" },
  { code: "HE", name: "Hessen" },
  { code: "MV", name: "Mecklenburg-Vorpommern" },
  { code: "NI", name: "Niedersachsen" },
  { code: "NW", name: "Nordrhein-Westfalen" },
  { code: "RP", name: "Rheinland-Pfalz" },
  { code: "SL", name: "Saarland" },
  { code: "SN", name: "Sachsen" },
  { code: "ST", name: "Sachsen-Anhalt" },
  { code: "SH", name: "Schleswig-Holstein" },
  { code: "TH", name: "Thüringen" },
] as const;

export type TaxStateCode = (typeof TAX_STATES)[number]["code"];
export const TAX_STATE_CODES = TAX_STATES.map((s) => s.code) as [TaxStateCode, ...TaxStateCode[]];

type Rule = {
  /** Ziffern vor der Finanzamtsnummer im Bundesschema */
  prefix: string;
  /** Länge der Steuernummer im Format des Landes */
  digits: 10 | 11;
  /** Führende Ziffern des Landesformats, die im Bundesschema wegfallen (Hessen: die führende 0) */
  drop?: number;
  /** So beginnt jede 13-stellige Nummer des Landes (Landesnummer und Beginn der Finanzamtsnummer) */
  starts: string;
  /** Beispiel im Format des Landes */
  example: string;
};

const RULES: Record<TaxStateCode, Rule> = {
  BW: { prefix: "28", digits: 10, starts: "28", example: "66815/08156" },
  BY: { prefix: "9", digits: 11, starts: "9", example: "198/815/08152" },
  BE: { prefix: "11", digits: 10, starts: "11", example: "97/815/08154" },
  BB: { prefix: "3", digits: 11, starts: "30", example: "098/815/08157" },
  HB: { prefix: "24", digits: 10, starts: "24", example: "97 123 01233" },
  HH: { prefix: "22", digits: 10, starts: "22", example: "93/815/08150" },
  HE: { prefix: "26", digits: 11, drop: 1, starts: "26", example: "053 815 08158" },
  MV: { prefix: "4", digits: 11, starts: "40", example: "098/815/08157" },
  NI: { prefix: "23", digits: 10, starts: "23", example: "88/815/08158" },
  NW: { prefix: "5", digits: 11, starts: "5", example: "400/8150/8159" },
  RP: { prefix: "27", digits: 10, starts: "27", example: "99/815/08152" },
  SL: { prefix: "1", digits: 11, starts: "10", example: "096/815/08187" },
  SN: { prefix: "3", digits: 11, starts: "32", example: "248/815/08156" },
  ST: { prefix: "3", digits: 11, starts: "31", example: "198/815/08152" },
  SH: { prefix: "21", digits: 10, starts: "21", example: "38/815/08154" },
  TH: { prefix: "4", digits: 11, starts: "41", example: "198/815/08152" },
};

export const taxStateName = (code: string | null | undefined) => TAX_STATES.find((s) => s.code === code)?.name ?? null;
export const taxNumberExample = (code: TaxStateCode) => RULES[code].example;

export type ElsterTaxNumber = { ok: true; value: string } | { ok: false; message: string };

/**
 * Steuernummer ins 13-stellige ELSTER-Format. Nimmt das Format des Landes mit beliebigen Trennzeichen oder schon
 * die 13 Ziffern aus Mein ELSTER. Prüft, ob die Nummer zum Bundesland passt, nicht die Prüfziffer.
 */
export function toElsterTaxNumber(raw: string | null | undefined, state: string | null | undefined): ElsterTaxNumber {
  const rule = state ? RULES[state as TaxStateCode] : undefined;
  if (!rule) return { ok: false, message: "Bundesland des Finanzamts fehlt." };
  let d = (raw ?? "").replace(/\D/g, "");
  if (!d) return { ok: false, message: "Steuernummer fehlt." };
  const wrong = { ok: false as const, message: `Die Steuernummer passt nicht zum Format in ${taxStateName(state)} (z. B. ${rule.example}). Alternativ geht die 13-stellige Nummer aus Mein ELSTER.` };
  if (d.length === 13) return d.startsWith(rule.starts) && d[4] === "0" ? { ok: true, value: d } : wrong;
  // In Hessen lassen viele die führende 0 weg
  if (rule.drop && d.length === rule.digits - rule.drop) d = "0".repeat(rule.drop) + d;
  if (d.length !== rule.digits) return wrong;
  if (rule.drop && !d.startsWith("0".repeat(rule.drop))) return wrong;
  const value = rule.prefix + d.slice(rule.drop ?? 0, rule.digits - 8) + "0" + d.slice(-8);
  return value.length === 13 && value.startsWith(rule.starts) ? { ok: true, value } : wrong;
}
