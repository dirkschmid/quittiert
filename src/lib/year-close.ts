/**
 * Jahresabschluss als geführter Ablauf, wie der Monatsabschluss: Häkchen aus den vorhandenen Daten, einige Punkte zum
 * Abhaken (was quittiert nicht selbst wissen kann) und am Ende „Jahr abgeschlossen“. Nicht Zutreffendes entfällt
 * (Kleinunternehmer ohne Voranmeldung, keine Bank-Importe, keine Zeiten). Rein und testbar.
 */
import type { MissingReceipt } from "./expected-receipts";

export type YearCloseCheckId = "complete" | "receipts" | "clarify" | "bank" | "drafts" | "time" | "homeoffice" | "vat" | "contribution" | "private" | "open-items";
export type YearCloseCheck = {
  id: YearCloseCheckId;
  label: string;
  done: boolean;
  detail: string | null;
  href: string | null;
  manual?: boolean;
  /** Bei Punkten zum Abhaken: Weg dorthin, wo man es erledigt */
  action?: { label: string; href: string };
  /** Mehrere offene Stellen, jede einzeln erreichbar (Monate ohne Voranmeldung) */
  links?: { label: string; href: string }[];
};

/** Punkte, die du selbst abhakst */
export const MANUAL_CHECKS = ["complete", "contribution", "private", "open-items"] as const satisfies readonly YearCloseCheckId[];
export type ManualCheckId = (typeof MANUAL_CHECKS)[number];

export type YearCloseInput = {
  year: number;
  /** Belege zu prüfen bzw. in Klärung mit Belegdatum im Jahr (oder ohne Datum) */
  inbox: number;
  clarify: number;
  /** null = keine Bank-Importe, Punkt entfällt */
  bankUnmatched: number | null;
  /** Rechnungsentwürfe mit Datum im Jahr */
  drafts: number;
  /** Abrechenbare, nicht abgerechnete Minuten im Jahr; null = keine Zeiten erfasst */
  openMinutes: number | null;
  /** Tage mit erfasster Zeit, bei denen offen ist, ob du zu Hause warst; null = nichts dazu da, Punkt entfällt */
  homeOffice?: number | null;
  /** null = keine Voranmeldung (Kleinunternehmer); sonst erwartete Zeiträume, abgegebene und abweichende */
  vat: { expected: string[]; filed: string[]; deviating: string[] } | null;
  /** abgehakte Punkte */
  manual: ManualCheckId[];
  /** Monatliche Lieferanten mit Lücken im Jahr */
  missing?: MissingReceipt[];
  /** Nur im ersten Jahr der Selbstständigkeit: Anzahl der Einlagen im Jahr. Sonst null, der Punkt entfällt */
  firstYear?: { contributions: number } | null;
};

export type YearClose = { year: number; checks: YearCloseCheck[]; done: number; allDone: boolean };

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Zeiträume der Voranmeldung eines Jahres als Schlüssel ("2026-01" … bzw. "2026-Q1" …) */
export function vatPeriodKeys(year: number, period: "MONTHLY" | "QUARTERLY"): string[] {
  return period === "QUARTERLY" ? [1, 2, 3, 4].map((q) => `${year}-Q${q}`) : Array.from({ length: 12 }, (_, m) => `${year}-${String(m + 1).padStart(2, "0")}`);
}

const MONTHS = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
const periodLabel = (key: string) => (key.includes("-Q") ? `${key.slice(-1)}. Quartal` : MONTHS[Number(key.slice(5, 7)) - 1]);

export function buildYearClose(i: YearCloseInput): YearClose {
  const y = i.year;
  const missing = i.missing ?? [];
  const gaps = missing
    .slice(0, 3)
    .map((m) => `${m.supplier}: ${m.months.map((k) => MONTHS[Number(k.slice(5, 7)) - 1]).join(", ")}`)
    .join(" · ");
  const checks: YearCloseCheck[] = [
    {
      id: "complete",
      label: `Alle Belege aus ${y} da`,
      done: i.manual.includes("complete"),
      detail: missing.length
        ? `Bei monatlichen Lieferanten fehlen Belege. ${gaps}${missing.length > 3 ? ` und ${missing.length - 3} weitere` : ""}`
        : "Rechnungen, Quittungen, Abos und Fahrten des ganzen Jahres hochgeladen? Was nie hochgeladen wurde, kann quittiert nicht sehen.",
      href: null,
      manual: true,
    },
    { id: "receipts", label: "Hochgeladene Belege verbucht", done: i.inbox === 0, detail: i.inbox ? `Noch ${n(i.inbox, "Beleg", "Belege")} zu prüfen` : null, href: i.inbox ? "/belege?status=inbox" : null },
    { id: "clarify", label: "Nichts in Klärung", done: i.clarify === 0, detail: i.clarify ? `${n(i.clarify, "Beleg wartet", "Belege warten")} auf Klärung` : null, href: i.clarify ? "/belege?status=klaerung" : null },
  ];
  if (i.bankUnmatched !== null)
    checks.push({ id: "bank", label: "Bankumsätze zugeordnet", done: i.bankUnmatched === 0, detail: i.bankUnmatched ? `${n(i.bankUnmatched, "Umsatz", "Umsätze")} aus ${y} offen` : null, href: i.bankUnmatched ? "/bankabgleich" : null });
  checks.push({
    id: "drafts",
    label: "Keine Rechnungsentwürfe mehr",
    done: i.drafts === 0,
    detail: i.drafts ? `${n(i.drafts, "Entwurf", "Entwürfe")} mit Datum in ${y}: festschreiben oder löschen` : null,
    href: i.drafts ? "/rechnungen" : null,
  });
  if (i.openMinutes !== null) {
    const h = (i.openMinutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 });
    checks.push({ id: "time", label: "Zeiten abgerechnet", done: i.openMinutes === 0, detail: i.openMinutes ? `${h} h aus ${y} noch nicht abgerechnet` : null, href: i.openMinutes ? "/zeiterfassung" : null });
  }
  if (i.homeOffice != null)
    checks.push({ id: "homeoffice", label: "Homeoffice-Tage eingetragen", done: i.homeOffice === 0, detail: i.homeOffice ? `${n(i.homeOffice, "Tag", "Tage")} mit erfasster Zeit: Warst du da zu Hause?` : null, href: i.homeOffice ? `/homeoffice?jahr=${y}` : null });
  if (i.vat) {
    const filed = new Set(i.vat.filed);
    const missing = i.vat.expected.filter((k) => !filed.has(k));
    const deviating = i.vat.deviating.filter((k) => i.vat!.expected.includes(k));
    const open = missing.length ? missing : deviating;
    const links = open.map((k) => ({ label: periodLabel(k), href: `/berichte?bericht=ustva&jahr=${y}&zeitraum=${k.includes("-Q") ? k.slice(5) : `M${k.slice(5, 7)}`}` }));
    const detail = open.length ? `${missing.length ? "Noch nicht als abgegeben markiert" : "Weicht von der Abgabe ab"}: ${open.map(periodLabel).join(", ")}` : null;
    checks.push({ id: "vat", label: "Alle Voranmeldungen abgegeben", done: !missing.length && !deviating.length, detail, href: links[0]?.href ?? null, links });
  }
  if (i.firstYear)
    checks.push({
      id: "contribution",
      label: "Geräte aus Privatbesitz eingelegt",
      done: i.manual.includes("contribution"),
      detail: i.firstYear.contributions
        ? `${n(i.firstYear.contributions, "Gerät", "Geräte")} eingelegt. Noch weitere, die du schon vorher hattest und jetzt beruflich nutzt?`
        : "Dein erstes Jahr: Laptop, Handy oder Monitor, die du schon vorher hattest und jetzt beruflich nutzt, kannst du einlegen und den Restwert abschreiben.",
      href: null,
      manual: true,
      action: { label: "Gerät einlegen", href: "/anlagen?einlage" },
    });
  checks.push(
    {
      id: "private",
      label: "Privatanteile geklärt",
      done: i.manual.includes("private"),
      detail: "Private Nutzung von Auto, Telefon oder Internet: Die rechnet quittiert noch nicht. Kläre sie mit deiner Steuerberatung oder in der Steuererklärung.",
      href: null,
      manual: true,
    },
    {
      id: "open-items",
      label: `Offene Posten zum 31.12. geprüft`,
      done: i.manual.includes("open-items"),
      detail: "Forderungen und unbezahlte Belege zum Jahresende: Stimmen sie mit Bank und Kunden überein?",
      href: null,
      manual: true,
    },
  );
  const done = checks.filter((c) => c.done).length;
  return { year: y, checks, done, allDone: done === checks.length };
}

/**
 * Für welches Jahr steht der Abschluss an? Vom 1. Dezember an das laufende Jahr, von Januar bis zur Abgabefrist Ende
 * Juli das Vorjahr. Danach (August bis November) keine Karte.
 */
export function yearCloseDue(today: Date): number | null {
  const m = today.getMonth();
  if (m === 11) return today.getFullYear();
  if (m <= 6) return today.getFullYear() - 1;
  return null;
}
