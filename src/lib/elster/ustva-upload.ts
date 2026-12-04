import { todayInput } from "@/lib/dates";
import type { Period } from "@/lib/periods";
import type { VatReturn } from "@/lib/reports";

/**
 * Datei für den XML-Import der Umsatzsteuer-Voranmeldung in Mein ELSTER (Formular „Umsatzsteuer-Voranmeldung“ ›
 * Datenübernahme › XML-Import). Laut der Benutzeranleitung zum Hochladen von Formulardaten in Mein ELSTER besteht die
 * Datei nur aus den Nutzdaten (Element <Anmeldungssteuern> ohne ELSTER-Umschlag), im Zeichensatz ISO-8859-15.
 * Kz 09 (Hersteller-ID) übernimmt Mein ELSTER beim Import nicht; das Schema verlangt das Feld trotzdem, deshalb steht
 * dort die Test-Hersteller-ID aus der ERiC-Dokumentation. quittiert sendet selbst nichts: Prüfen und Absenden
 * passieren in Mein ELSTER mit dem eigenen Zugang.
 */

/** Hersteller-ID für Testfälle laut ERiC-Dokumentation; beim Import in Mein ELSTER bedeutungslos. */
export const TEST_VENDOR_ID = "74931";

export type UstvaSupplier = { name: string; street: string; zip: string; city: string };

export type UstvaUploadInput = {
  vat: Pick<VatReturn, "lines" | "payable">;
  period: Period;
  /** 13-stellig im ELSTER-Format */
  taxNumber13: string;
  supplier: UstvaSupplier;
  /** Berichtigte Anmeldung (Kz 10) */
  correction: boolean;
  /** JJJJ-MM-TT, sonst heute */
  createdOn?: string;
};

/** Zeitraum laut Schema: 01 bis 12 für Monate, 41 bis 44 für Quartale. */
export function ustvaPeriodCode(p: Period): string {
  if (p.kind === "month") return p.key.slice(5, 7);
  if (p.kind === "quarter") return `4${p.key.slice(-1)}`;
  throw new Error("Die Voranmeldung gilt für einen Monat oder ein Quartal.");
}

export function ustvaFileName(p: Period, correction: boolean): string {
  const code = p.kind === "month" ? p.key : `${p.key.slice(0, 4)}-Q${p.key.slice(-1)}`;
  return `UStVA_${code}${correction ? "_Berichtigung" : ""}.xml`;
}

/** Kennziffern, deren Wert ein Steuerbetrag mit Cent ist; alle anderen sind Bemessungsgrundlagen in vollen Euro. */
const TAX_FIELDS = new Set(["kz66", "kz83"]);

const cents = (v: number) => (Math.round((v + Number.EPSILON) * 100) / 100).toFixed(2);

/** Kennziffern in aufsteigender Reihenfolge wie im Schema; Bemessungsgrundlagen von 0 Euro entfallen, Kz 83 steht immer da. */
export function ustvaFields(vat: UstvaUploadInput["vat"]): { kz: number; value: string }[] {
  const fields: { kz: number; value: string }[] = [];
  for (const l of vat.lines) {
    const kz = Number(l.key.replace(/^kz/, ""));
    if (!Number.isInteger(kz)) continue;
    if (TAX_FIELDS.has(l.key)) {
      if (l.amount !== 0) fields.push({ kz, value: cents(l.amount) });
    } else {
      const base = Math.trunc(l.amount);
      if (base !== 0) fields.push({ kz, value: String(base) });
    }
  }
  fields.push({ kz: 83, value: cents(vat.payable) });
  return fields.sort((a, b) => a.kz - b.kz);
}

// Typografische Zeichen, die ELSTER im Datenlieferanten nicht annimmt
const REPLACE: Record<string, string> = { "„": '"', "“": '"', "”": '"', "‚": "'", "‘": "'", "’": "'", "–": "-", "—": "-", "‑": "-", "…": "...", "·": "-" };

/** Text für den Datenlieferanten: typografische Zeichen ersetzt, nur druckbare Zeichen aus ISO-8859-15, gekürzt. */
export function supplierText(value: string, max?: number): string {
  const t = [...value.normalize("NFC").replace(/\s+/g, " ")]
    .map((c) => REPLACE[c] ?? c)
    .join("")
    .split("")
    .filter((c) => latin9Byte(c) !== null && c >= " ")
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();
  return max ? t.slice(0, max).trim() : t;
}

const escapeXml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const el = (name: string, value: string) => `<${name}>${escapeXml(value)}</${name}>`;

export function ustvaUploadXml(input: UstvaUploadInput): string {
  const { period, supplier: s } = input;
  if (!/^\d{13}$/.test(input.taxNumber13)) throw new Error("Steuernummer muss 13-stellig im ELSTER-Format sein.");
  const year = period.from.slice(0, 4);
  const created = (input.createdOn ?? todayInput()).replaceAll("-", "");
  return [
    `<?xml version="1.0" encoding="ISO-8859-15" standalone="no"?>`,
    `<Anmeldungssteuern xmlns="http://finkonsens.de/elster/elsteranmeldung/ustva/v${year}" version="${year}">`,
    el("Erstellungsdatum", created),
    `<DatenLieferant>`,
    el("Name", supplierText(s.name, 45)),
    el("Strasse", supplierText(s.street, 30)),
    el("PLZ", supplierText(s.zip, 12)),
    el("Ort", supplierText(s.city, 30)),
    `</DatenLieferant>`,
    `<Steuerfall>`,
    `<Umsatzsteuervoranmeldung>`,
    el("Jahr", year),
    el("Zeitraum", ustvaPeriodCode(period)),
    el("Steuernummer", input.taxNumber13),
    el("Kz09", TEST_VENDOR_ID),
    ...(input.correction ? [el("Kz10", "1")] : []),
    ...ustvaFields(input.vat).map((f) => el(`Kz${f.kz}`, f.value)),
    `</Umsatzsteuervoranmeldung>`,
    `</Steuerfall>`,
    `</Anmeldungssteuern>`,
    "",
  ].join("\n");
}

// ISO-8859-15 entspricht Latin-1 bis auf acht Stellen
const LATIN9: Record<string, number> = { "€": 0xa4, Š: 0xa6, š: 0xa8, Ž: 0xb4, ž: 0xb8, Œ: 0xbc, œ: 0xbd, Ÿ: 0xbe };
const LATIN1_ONLY = new Set([0xa4, 0xa6, 0xa8, 0xb4, 0xb8, 0xbc, 0xbd, 0xbe]);

function latin9Byte(c: string): number | null {
  if (c in LATIN9) return LATIN9[c];
  const code = c.codePointAt(0)!;
  if (code < 0x80 || (code >= 0xa0 && code <= 0xff && !LATIN1_ONLY.has(code))) return code;
  return null;
}

/** Text als ISO-8859-15; Zeichen außerhalb (kommen nach supplierText nicht mehr vor) werden zu „?“. */
export function encodeLatin9(text: string): Uint8Array {
  const chars = [...text];
  const out = new Uint8Array(chars.length);
  chars.forEach((c, i) => (out[i] = latin9Byte(c) ?? 0x3f));
  return out;
}
