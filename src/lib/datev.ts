/**
 * DATEV-Buchungsstapel (Format „EXTF“, Version 700, Kategorie 21) für den Import beim Steuerberater.
 * Kontenrahmen SKR03, Sachkontenlänge 4, Personenkonten 5-stellig (Debitoren 10000–69999).
 *
 * Kontierung:
 *  Ausgangsrechnung  Debitor (S) an Erlöskonto (8400 = 19 %, 8300 = 7 % – Automatikkonten, kein BU-Schlüssel)
 *  Zahlungseingang   1200 Bank (S) an Debitor
 *  Eingangsbeleg     Aufwandskonto (S) an 1600 Verbindlichkeiten, BU 9 = 19 % VSt, BU 8 = 7 % VSt
 *  Zahlungsausgang   1600 (S) an 1200 Bank
 *
 * Hinweis: Vor dem produktiven Einsatz Kontenzuordnung mit der Kanzlei abstimmen.
 */

export type DatevBooking = {
  amount: number; // immer positiv
  sh: "S" | "H";
  account: string; // Konto
  contra: string; // Gegenkonto (ohne BU-Schlüssel)
  buKey?: string; // BU-Schlüssel
  date: string; // YYYY-MM-DD
  doc1: string; // Belegfeld 1 (Rechnungs-/Belegnummer)
  text: string; // Buchungstext
};

export type DatevHeader = {
  consultantNumber: number;
  clientNumber: number;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  label: string;
  createdAt?: Date;
};

export const DATEV_ACCOUNTS = {
  bank: "1200",
  cash: "1000", // Kasse
  payables: "1600",
  defaultDebitor: "10000",
  revenue19: "8400",
  revenue7: "8300",
  revenueTaxFree: "8100", // steuerfreie Umsätze § 4 Nr. 8 ff. UStG
  revenueIntraEU: "8125", // steuerfreie innergemeinschaftliche Lieferungen
  revenueExport: "8120", // steuerfreie Ausfuhrlieferungen
  revenueReverseCharge: "8337", // Erlöse aus Leistungen nach § 13b UStG
  revenueSmallBusiness: "8195", // Erlöse als Kleinunternehmer § 19 UStG
  assetEquipment: "0490", // Sonstige Betriebs- und Geschäftsausstattung
  assetCar: "0320", // Pkw
  depreciation: "4830", // Abschreibungen auf Sachanlagen
  assetDisposal: "2310", // Anlagenabgänge Sachanlagen (Restbuchwert bei Buchverlust)
  withdrawal: "1800", // Privatentnahmen
  privateDeposit: "1890", // Privateinlagen
  withdrawalRevenue: "8920", // Verwendung von Gegenständen für Zwecke außerhalb des Unternehmens (Entnahme)
  vatPrepayment: "1780", // Umsatzsteuer-Vorauszahlungen
  vatSpecialPrepayment: "1781", // Umsatzsteuer-Vorauszahlung 1/11 (Sondervorauszahlung)
  vatPriorYear: "1790", // Umsatzsteuer Vorjahr (Jahreserklärung)
} as const;

/** Anlagekonto (SKR03) nach Art des Geräts: Pkw eigenes Konto, sonst Betriebs- und Geschäftsausstattung */
export const assetAccount = (category: string | null | undefined) => (category === "car" ? DATEV_ACCOUNTS.assetCar : DATEV_ACCOUNTS.assetEquipment);

/** Erlöskonto nach Steuersatz/-kategorie. */
export function revenueAccount(rate: number, category: string, smallBusiness: boolean): string {
  if (smallBusiness) return DATEV_ACCOUNTS.revenueSmallBusiness;
  if (rate === 19) return DATEV_ACCOUNTS.revenue19;
  if (rate === 7) return DATEV_ACCOUNTS.revenue7;
  if (category === "K") return DATEV_ACCOUNTS.revenueIntraEU;
  if (category === "G") return DATEV_ACCOUNTS.revenueExport;
  if (category === "AE") return DATEV_ACCOUNTS.revenueReverseCharge;
  return DATEV_ACCOUNTS.revenueTaxFree;
}

/** DATEV kennt nur positive Umsätze – negative Beträge (Storno) werden über das Soll/Haben-Kennzeichen gedreht. */
export function signed(amount: number, sh: "S" | "H" = "S"): { amount: number; sh: "S" | "H" } {
  return amount < 0 ? { amount: -amount, sh: sh === "S" ? "H" : "S" } : { amount, sh };
}

/** BU-Schlüssel für Vorsteuer auf Aufwandskonten (SKR03 – keine Automatikkonten). */
export const inputTaxKey = (rate: number) => (rate === 19 ? "9" : rate === 7 ? "8" : "");

/** Debitorennummer aus Kundennummer („K-10001“ → 10001), sonst Sammeldebitor. */
export function debitorAccount(customerNumber: string | null | undefined): string {
  const digits = (customerNumber ?? "").replace(/\D/g, "");
  const n = Number(digits);
  return n >= 10000 && n <= 69999 ? String(n) : DATEV_ACCOUNTS.defaultDebitor;
}

const ymd = (iso: string) => iso.replace(/-/g, "");
const ddmm = (iso: string) => iso.slice(8, 10) + iso.slice(5, 7);
const amount = (v: number) => (Math.round(v * 100) / 100).toFixed(2).replace(".", ",");

/** Texte DATEV-tauglich machen: Latin-1, keine Anführungszeichen/Semikolons, Länge begrenzt. */
export function datevText(s: string, max: number) {
  return s
    .replace(/[„“”"]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/€/g, "EUR")
    .replace(/[;\r\n\t]+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, max);
}

/** Belegfeld 1: max. 36 Zeichen, nur a–z A–Z 0–9 $ & % * + - / */
export const datevDocField = (s: string) => s.replace(/[^A-Za-z0-9$&%*+\-/]/g, "").slice(0, 36);

const q = (s: string) => `"${s}"`;

export function buildDatevCsv(h: DatevHeader, bookings: DatevBooking[]): string {
  const created = h.createdAt ?? new Date();
  const ts =
    created.getFullYear().toString() +
    [created.getMonth() + 1, created.getDate(), created.getHours(), created.getMinutes(), created.getSeconds()].map((v) => String(v).padStart(2, "0")).join("") +
    String(created.getMilliseconds()).padStart(3, "0");
  const fyStart = `${h.from.slice(0, 4)}0101`;

  const header = [
    q("EXTF"), 700, 21, q("Buchungsstapel"), 13, ts, "", q("RE"), q(""), q(""),
    h.consultantNumber, h.clientNumber, fyStart, 4, ymd(h.from), ymd(h.to), q(datevText(h.label, 30)), q(""),
    1, 0, 0, q("EUR"), "", q(""), "", "", q("03"), "", "", q(""), q(""),
  ].join(";");

  const columns = [
    "Umsatz (ohne Soll/Haben-Kz)", "Soll/Haben-Kennzeichen", "WKZ Umsatz", "Kurs", "Basis-Umsatz", "WKZ Basis-Umsatz",
    "Konto", "Gegenkonto (ohne BU-Schlüssel)", "BU-Schlüssel", "Belegdatum", "Belegfeld 1", "Belegfeld 2", "Skonto", "Buchungstext",
  ].join(";");

  const rows = bookings
    .filter((b) => b.amount > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.doc1.localeCompare(b.doc1))
    .map((b) =>
      [amount(b.amount), q(b.sh), q("EUR"), "", "", q(""), b.account, b.contra, q(b.buKey ?? ""), ddmm(b.date), q(datevDocField(b.doc1)), q(""), "", q(datevText(b.text, 60))].join(";"),
    );

  return [header, columns, ...rows].join("\r\n") + "\r\n";
}

/** DATEV erwartet ANSI (Windows-1252). Nach datevText() enthält der Text nur Latin-1-Zeichen. */
export const encodeDatev = (csv: string) => Buffer.from(csv, "latin1");
