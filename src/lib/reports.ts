/**
 * Steuerberichte: Umsatzsteuer-Voranmeldung (ELSTER-Kennzahlen), Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG)
 * und Kleinunternehmer-Monitor (§ 19 UStG). Reine Funktionen ohne Datenbank – testbar und von Seite,
 * Export und Tests gemeinsam genutzt.
 *
 * Grundsätze:
 * - EÜR nach Zufluss-/Abflussprinzip (§ 11 EStG): Einnahmen = Zahlungseingänge im Zeitraum, Ausgaben =
 *   bezahlte Belege nach Zahlungsdatum. Stornorechnungen gehen mit negativem Vorzeichen ein.
 * - Umsatzsteuer: Ist-Versteuerung nach Zahlungseingang (§ 13 Abs. 1 Nr. 1 b UStG), Soll-Versteuerung nach
 *   Rechnungsdatum. Vorsteuer nach Belegdatum (§ 15 Abs. 1 UStG: Abzug, sobald Rechnung und Leistung vorliegen).
 * - Kleinunternehmer: Grenzen nach § 19 Abs. 1 UStG (ab 2025: 25.000 € Vorjahr, 100.000 € laufendes Jahr),
 *   bemessen nach vereinnahmten Entgelten (netto).
 */

import { countedDays, DAY_RATE, dayCount, homeOfficeAmount, homeOfficeRow, MAX_DAYS, NO_HOME_OFFICE, type HomeOfficeData } from "./home-office";
import type { TaxCategory } from "./calc";
import { monthPeriod, quarterPeriod, yearPeriod, type Period } from "./periods";
import { bookValueAt, depreciationIn, type DepreciableAsset } from "./depreciation";

// ── Eingaben ──────────────────────────────────────────────────

export type ReportTaxGroup = { category: TaxCategory; rate: number; base: number; tax: number };

export type ReportDocument = {
  id: string;
  number: string;
  type: "INVOICE" | "CANCELLATION";
  issueDate: string; // JJJJ-MM-TT
  buyerName: string;
  buyerCountryCode: string;
  /** Steuerstatus zum Zeitpunkt der Ausstellung (Snapshot am Dokument) */
  smallBusiness: boolean;
  netTotal: number;
  taxTotal: number;
  grossTotal: number;
  groups: ReportTaxGroup[];
  payments: { id: string; date: string; amount: number }[];
};

export type ReportReceipt = {
  id: string;
  supplierName: string;
  receiptNumber: string | null;
  receiptDate: string | null;
  paidAt: string | null;
  net: number;
  tax: number;
  gross: number;
  account: string | null;
  accountLabel: string | null;
  /** Beleg einer Anlage: zählt nicht sofort als Ausgabe, sondern über die AfA (Vorsteuer bleibt sofort abziehbar) */
  assetId?: string | null;
  /** Reverse Charge (§ 13b UStG): Sitz des Anbieters; die Umsatzsteuer schuldet dann der Empfänger */
  reverseCharge?: "EU" | "NON_EU" | null;
};

/** Anlage für die EÜR: AfA im Zeitraum aus src/lib/depreciation.ts */
export type ReportAsset = DepreciableAsset & { id: string; name: string; disposalKind?: "SALE" | "WITHDRAWAL" | "SCRAP" | null; disposalProceeds?: number | null };

/** Zahlung ans Finanzamt (PAYMENT) oder Erstattung (REFUND), Zeilen siehe euerVatRows; Beträge immer positiv. */
export type ReportVatPayment = {
  id: string;
  kind: "PAYMENT" | "REFUND";
  amount: number;
  paidAt: string;
  periodKey: string | null;
  dueDate: string | null;
  assignedYear: number | null;
  /** Ohne Zeitraum: "ANNUAL" (Jahreserklärung), "SPECIAL" (Sondervorauszahlung) oder "OTHER" */
  purpose?: string | null;
  note: string | null;
};

export type TaxProfile = { smallBusiness: boolean; method: "IST" | "SOLL" };

// ── Ausgaben ──────────────────────────────────────────────────

/** Ein Beleg oder eine Rechnung, die in eine Summe eingeflossen ist (für den Drill-down). */
export type ReportEntry = {
  id: string;
  kind: "payment" | "invoice" | "receipt" | "asset" | "vat" | "homeoffice";
  href: string;
  date: string;
  title: string;
  detail: string;
  /** Der Betrag, der tatsächlich in die Summe eingeht (anteilig bei Teilzahlungen) */
  amount: number;
};

export type ReportLine = {
  key: string;
  label: string;
  /** Zeile der Anlage EÜR bzw. ELSTER-Kennzahl */
  ref?: string;
  amount: number;
  /** Nur Info, geht nicht in die Summe ein (z. B. nicht abziehbarer Anteil) */
  informational?: boolean;
  hint?: string;
  entries: ReportEntry[];
};

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const sum = (vals: number[]) => r2(vals.reduce((s, v) => s + v, 0));
const inRange = (iso: string | null | undefined, p: Period) => !!iso && iso.slice(0, 10) >= p.from && iso.slice(0, 10) <= p.to;
const docHref = (d: ReportDocument) => `/rechnungen/${d.id}`;
const receiptHref = (r: ReportReceipt) => `/belege/${r.id}`;
const docTitle = (d: ReportDocument) => `${d.type === "CANCELLATION" ? "Storno " : ""}${d.number}`;

// ── Zeitraum aus der URL ──────────────────────────────────────

/** `zeitraum`: "J" (Jahr), "Q1"–"Q4" oder "M01"–"M12". Unbekanntes fällt auf das Jahr zurück. */
export function parseReportPeriod(year: number, code: string | undefined): Period {
  const q = /^Q([1-4])$/.exec(code ?? "");
  if (q) return quarterPeriod(year, Number(q[1]));
  const m = /^M(0[1-9]|1[0-2])$/.exec(code ?? "");
  if (m) return monthPeriod(year, Number(m[1]) - 1);
  return yearPeriod(year);
}

/** Zeitraum aus seinem Schlüssel ("2026-10", "2026-Q4"); null, wenn der Schlüssel nicht passt. */
export function periodFromKey(key: string | null | undefined): Period | null {
  const m = /^(\d{4})-(Q[1-4]|(?:0[1-9]|1[0-2]))$/.exec(key ?? "");
  if (!m) return null;
  return parseReportPeriod(Number(m[1]), m[2].startsWith("Q") ? m[2] : `M${m[2]}`);
}

export const periodCode = (p: Period) => (p.kind === "year" ? "J" : p.kind === "quarter" ? p.key.slice(5) : `M${p.key.slice(5)}`);

/** Derselbe Zeitraum ein Jahr früher (Vorjahresvergleich). */
export function previousYearPeriod(p: Period): Period {
  const year = Number(p.from.slice(0, 4)) - 1;
  return parseReportPeriod(year, periodCode(p));
}

// ── Zahlungen anteilig auf Steuergruppen verteilen ───────────

type Share = { doc: ReportDocument; group: ReportTaxGroup; base: number; tax: number; date: string; paymentId?: string };

/** Ist: Zahlungseingänge im Zeitraum anteilig je Steuergruppe. Soll: Rechnungen nach Rechnungsdatum. */
function taxableShares(docs: ReportDocument[], p: Period, method: "IST" | "SOLL"): Share[] {
  const out: Share[] = [];
  for (const doc of docs) {
    if (method === "SOLL") {
      if (!inRange(doc.issueDate, p)) continue;
      for (const g of doc.groups) out.push({ doc, group: g, base: g.base, tax: g.tax, date: doc.issueDate });
      continue;
    }
    if (!doc.grossTotal) continue;
    for (const pay of doc.payments) {
      if (!inRange(pay.date, p)) continue;
      const ratio = pay.amount / doc.grossTotal;
      for (const g of doc.groups) out.push({ doc, group: g, base: g.base * ratio, tax: g.tax * ratio, date: pay.date, paymentId: pay.id });
    }
  }
  return out;
}

const shareEntry = (s: Share, amount: number): ReportEntry => ({
  id: `${s.paymentId ?? s.doc.id}-${s.group.category}-${s.group.rate}`,
  kind: s.paymentId ? "payment" : "invoice",
  href: docHref(s.doc),
  date: s.date,
  title: docTitle(s.doc),
  detail: s.paymentId ? `${s.doc.buyerName} · Zahlungseingang, anteilig ${s.group.rate} %` : `${s.doc.buyerName} · ${s.group.rate} %`,
  amount: r2(amount),
});

// ── Umsatzsteuer-Voranmeldung ─────────────────────────────────

export type VatReturnLine = ReportLine & { tax?: number; copyValue: string };
/** Kennziffern mit einem Steuerbetrag in Cent; alle anderen sind Bemessungsgrundlagen in vollen Euro. */
export const VAT_AMOUNT_KEYS: ReadonlySet<string> = new Set(["kz47", "kz66", "kz67", "kz83", "kz85"]);

/** Steuersatz für bezogene Leistungen mit Reverse Charge: Software, Werbung und Lizenzen liegen beim Regelsatz. */
export const REVERSE_CHARGE_RATE = 19;
const REVERSE_CHARGE_FIELDS = [
  { origin: "EU", base: "46", tax: "47", label: "Leistungen von Anbietern in der EU (§ 13b Abs. 1 UStG)" },
  { origin: "NON_EU", base: "84", tax: "85", label: "Leistungen von Anbietern außerhalb der EU (§ 13b Abs. 2 UStG)" },
] as const;

export type VatReturn = { period: Period; method: "IST" | "SOLL"; lines: VatReturnLine[]; payable: number; payableLine: VatReturnLine };

/** ELSTER erwartet Bemessungsgrundlagen in vollen Euro, abgerundet (Cent entfallen). */
const wholeEuros = (v: number) => Math.trunc(r2(v));
/** Für Hinweistexte: mit Tausenderpunkt */
const money = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
/** Für ELSTER (Kopieren): ohne Tausenderpunkt */
const de = (v: number, digits = 2) => v.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });

const ZERO_RATE_FIELDS: Partial<Record<TaxCategory, { ref: string; label: string }>> = {
  E: { ref: "Kz 48", label: "Steuerfreie Umsätze ohne Vorsteuerabzug (§ 4 Nr. 8–29 UStG)" },
  K: { ref: "Kz 41", label: "Innergemeinschaftliche Lieferungen an Abnehmer mit USt-IdNr." },
  G: { ref: "Kz 43", label: "Weitere steuerfreie Umsätze mit Vorsteuerabzug (z. B. Ausfuhr)" },
  Z: { ref: "Kz 87", label: "Umsätze zum Nullsatz (§ 12 Abs. 3 UStG)" },
  O: { ref: "Kz 45", label: "Nicht steuerbare Umsätze (Leistungsort nicht im Inland)" },
};

export function computeVatReturn(docs: ReportDocument[], receipts: ReportReceipt[], p: Period, method: "IST" | "SOLL"): VatReturn {
  // Rechnungen aus der Kleinunternehmerzeit enthalten keine Umsatzsteuer und gehören nicht in die Voranmeldung
  const shares = taxableShares(docs.filter((d) => !d.smallBusiness), p, method);
  const lines: VatReturnLine[] = [];

  for (const rate of [19, 7]) {
    const sel = shares.filter((s) => s.group.category === "S" && s.group.rate === rate);
    // Kz 81 steht immer da (Hauptzeile), Kz 86 nur, wenn es 7-%-Umsätze gibt
    if (rate === 7 && !sel.length) continue;
    const base = wholeEuros(sum(sel.map((s) => s.base)));
    const tax = r2((base * rate) / 100);
    lines.push({
      key: `kz${rate === 19 ? 81 : 86}`,
      ref: rate === 19 ? "Kz 81" : "Kz 86",
      label: `Steuerpflichtige Umsätze zu ${rate} %`,
      amount: base,
      tax,
      copyValue: String(base),
      hint: `Bemessungsgrundlage in vollen Euro. Steuer ${money(tax)} (ELSTER rechnet sie selbst aus).`,
      entries: sel.map((s) => shareEntry(s, s.base)),
    });
  }

  // Reverse Charge: Inland (§ 13b) Kz 60, EU-Dienstleistung Kz 21
  const ae = shares.filter((s) => s.group.category === "AE");
  const aeGroups = [
    { ref: "Kz 60", key: "kz60", label: "Steuerpflichtige Umsätze, für die der Leistungsempfänger die Steuer schuldet (§ 13b UStG)", sel: ae.filter((s) => s.doc.buyerCountryCode === "DE") },
    { ref: "Kz 21", key: "kz21", label: "Nicht steuerbare sonstige Leistungen im EU-Ausland (§ 18b UStG)", sel: ae.filter((s) => s.doc.buyerCountryCode !== "DE") },
  ];
  for (const [category, field] of Object.entries(ZERO_RATE_FIELDS) as [TaxCategory, { ref: string; label: string }][]) {
    const sel = shares.filter((s) => s.group.category === category);
    if (!sel.length) continue;
    const base = wholeEuros(sum(sel.map((s) => s.base)));
    lines.push({ key: field.ref.replace(" ", "").toLowerCase(), ref: field.ref, label: field.label, amount: base, copyValue: String(base), entries: sel.map((s) => shareEntry(s, s.base)) });
  }
  for (const g of aeGroups) {
    if (!g.sel.length) continue;
    const base = wholeEuros(sum(g.sel.map((s) => s.base)));
    lines.push({ key: g.key, ref: g.ref, label: g.label, amount: base, copyValue: String(base), entries: g.sel.map((s) => shareEntry(s, s.base)) });
  }

  // Einkäufe mit Reverse Charge: Steuer selbst berechnen (Kz 46/47, 84/85) und zugleich als Vorsteuer abziehen (Kz 67).
  // Zeitraum nach Belegdatum wie die Vorsteuer.
  const rc = receipts.filter((r) => r.reverseCharge && r.tax === 0 && inRange(r.receiptDate, p) && r.net !== 0);
  const rcTax = (r: ReportReceipt) => r2((r.net * REVERSE_CHARGE_RATE) / 100);
  const rcEntry = (r: ReportReceipt, amount: number): ReportEntry => ({ id: r.id, kind: "receipt", href: receiptHref(r), date: r.receiptDate!, title: r.supplierName, detail: [r.receiptNumber, "Reverse Charge"].filter(Boolean).join(" · "), amount });
  let reverseTax = 0;
  for (const f of REVERSE_CHARGE_FIELDS) {
    const sel = rc.filter((r) => r.reverseCharge === f.origin);
    if (!sel.length) continue;
    const base = wholeEuros(sum(sel.map((r) => r.net)));
    const tax = r2((sel.reduce((s, r) => s + r.net, 0) * REVERSE_CHARGE_RATE) / 100);
    reverseTax = r2(reverseTax + tax);
    lines.push({ key: `kz${f.base}`, ref: `Kz ${f.base}`, label: f.label, amount: base, copyValue: String(base), hint: "Rechnungsbetrag ohne Umsatzsteuer, in vollen Euro.", entries: sel.map((r) => rcEntry(r, r.net)) });
    lines.push({ key: `kz${f.tax}`, ref: `Kz ${f.tax}`, label: `Steuer darauf, ${REVERSE_CHARGE_RATE} %`, amount: tax, copyValue: de(tax), hint: "Der Anbieter berechnet keine Umsatzsteuer, du meldest sie selbst an.", entries: sel.map((r) => rcEntry(r, rcTax(r))) });
  }

  // Vorsteuer: verbuchte Eingangsrechnungen nach Belegdatum
  const vat = receipts.filter((r) => inRange(r.receiptDate, p) && r.tax !== 0);
  const inputTax = sum(vat.map((r) => r.tax));
  lines.push({
    key: "kz66",
    ref: "Kz 66",
    label: "Vorsteuerbeträge aus Rechnungen von anderen Unternehmern",
    amount: inputTax,
    copyValue: de(inputTax),
    hint: "Nach Belegdatum: Die Vorsteuer darfst du abziehen, sobald Rechnung und Leistung vorliegen (§ 15 UStG).",
    entries: vat.map((r) => ({ id: r.id, kind: "receipt", href: receiptHref(r), date: r.receiptDate!, title: r.supplierName, detail: [r.receiptNumber, r.accountLabel].filter(Boolean).join(" · "), amount: r.tax })),
  });

  if (rc.length)
    lines.push({
      key: "kz67",
      ref: "Kz 67",
      label: "Vorsteuerbeträge aus Leistungen im Sinne des § 13b UStG",
      amount: reverseTax,
      copyValue: de(reverseTax),
      hint: "Derselbe Betrag, den du bei Reverse Charge anmeldest. Unterm Strich zahlst du dafür nichts.",
      entries: rc.map((r) => rcEntry(r, rcTax(r))),
    });

  const outputTax = r2(sum(lines.map((l) => l.tax ?? 0)) + reverseTax);
  const totalInputTax = r2(inputTax + reverseTax);
  const payable = r2(outputTax - totalInputTax);
  const payableLine: VatReturnLine = {
    key: "kz83",
    ref: "Kz 83",
    label: payable >= 0 ? "Verbleibende Umsatzsteuer-Vorauszahlung" : "Verbleibender Überschuss (Erstattung)",
    amount: payable,
    copyValue: de(payable),
    hint: `Umsatzsteuer ${money(outputTax)} abzüglich Vorsteuer ${money(totalInputTax)}.`,
    entries: [...lines.filter((l) => l.tax).flatMap((l) => l.entries), ...lines.find((l) => l.key === "kz66")!.entries.map((e) => ({ ...e, amount: -e.amount }))],
  };
  return { period: p, method, lines, payable, payableLine };
}


// ── Umsatzsteuer-Zahlungen in der EÜR ─────────────────────────

/**
 * Zeilen der Anlage EÜR für Vorsteuer und gezahlte Umsatzsteuer. Der Vordruck 2026 hat bei den
 * Ausgaben eine Zeile mehr als der für 2025, die Einnahmen behalten ihre Nummern (BMF-Schreiben vom 01.09.2026). Jedes neue Jahr mit dem
 * Vordruck vergleichen.
 */
export const euerVatRows = (year: number) => (year >= 2026 ? { inputTax: 58, paid: 59, refunded: 18 } : { inputTax: 57, paid: 58, refunded: 18 });

/** Letzter Tag der „kurzen Zeit“ nach Jahresende (§ 11 Abs. 2 Satz 2 mit Abs. 1 Satz 2 EStG). */
const TEN_DAY_LAST = "01-10";

/**
 * Jahr, dem eine USt-Zahlung in der EÜR zugeordnet wird.
 * Standard ist das Jahr der Zahlung. Ausnahme (10-Tage-Regel): Eine Zahlung vom 1. bis 10. Januar für einen Zeitraum des
 * Vorjahres zählt zum Vorjahr, wenn sie auch bis zum 10. Januar fällig war. Mit Dauerfristverlängerung liegt die
 * Fälligkeit für Dezember (und das 4. Quartal) erst am 10. Februar, dann greift die Regel nicht; für November
 * (Fälligkeit 10. Januar) schon. Für Erstattungen gilt dasselbe (Zeile 18 verweist ebenfalls auf die Regel); ein von Hand gesetztes Jahr geht vor.
 */
export function vatPaymentYear(p: Pick<ReportVatPayment, "kind" | "paidAt" | "periodKey" | "dueDate" | "assignedYear">): { year: number; rule: "manual" | "ten-day" | "paid" } {
  if (p.assignedYear != null) return { year: p.assignedYear, rule: "manual" };
  const y = Number(p.paidAt.slice(0, 4));
  const inWindow = (d: string | null) => !!d && d.slice(0, 4) === String(y) && d.slice(5, 10) <= TEN_DAY_LAST;
  const forPriorYear = p.periodKey ? Number(p.periodKey.slice(0, 4)) === y - 1 : true;
  if (inWindow(p.paidAt) && inWindow(p.dueDate) && forPriorYear) return { year: y - 1, rule: "ten-day" };
  return { year: y, rule: "paid" };
}

/** Datum, unter dem die Zahlung in der EÜR zählt: das Zahlungsdatum, bei abweichendem Jahr der Rand des Zuordnungsjahres. */
export function vatPaymentEffectiveDate(p: ReportVatPayment): string {
  const { year } = vatPaymentYear(p);
  const paidYear = Number(p.paidAt.slice(0, 4));
  if (year < paidYear) return `${year}-12-31`;
  if (year > paidYear) return `${year}-01-01`;
  return p.paidAt.slice(0, 10);
}

const vatPaymentDetail = (v: ReportVatPayment) => {
  const { rule, year } = vatPaymentYear(v);
  const base = v.kind === "PAYMENT" ? "Zahlung ans Finanzamt" : "Erstattung vom Finanzamt";
  const where = rule === "ten-day" ? `10-Tage-Regel, gezählt für ${year}` : rule === "manual" ? `von Hand für ${year}` : null;
  const scope = v.periodKey ? `Zeitraum ${v.periodKey}` : v.purpose === "ANNUAL" ? "Jahreserklärung" : v.purpose === "SPECIAL" ? "Sondervorauszahlung" : null;
  return [base, scope, where].filter(Boolean).join(" · ");
};

// ── Einnahmenüberschussrechnung ───────────────────────────────

/** Bewirtungskosten sind nur zu 70 % als Betriebsausgabe abziehbar (§ 4 Abs. 5 Nr. 2 EStG). */
export const ENTERTAINMENT_ACCOUNT = "4650";
export const ENTERTAINMENT_DEDUCTIBLE = 0.7;

/** Hinweis unter der EÜR (Seite, PDF, Steuer-Paket): was noch fehlt und was eingerechnet ist. */
export const euerNote = (profile: { smallBusiness: boolean }, year: number) =>
  `Abschreibungen (AfA) aus dem Anlagenverzeichnis${profile.smallBusiness ? " sind" : ` und erfasste Umsatzsteuer-Zahlungen und -Erstattungen (Zeilen ${euerVatRows(year).paid} und ${euerVatRows(year).refunded}) sind`} enthalten. Vorläufig: Privatanteile und Geldeinlagen fehlen.`;

export type IncomeStatement = {
  period: Period;
  income: ReportLine[];
  expenses: ReportLine[];
  totalIncome: number;
  totalExpenses: number;
  profit: number;
  /** Verbuchte Belege ohne Zahlungsdatum – zählen erst, wenn sie bezahlt sind */
  unpaidReceipts: ReportEntry[];
};

export function computeIncomeStatement(
  docs: ReportDocument[],
  receipts: ReportReceipt[],
  p: Period,
  profile: TaxProfile,
  groupOf: (account: string | null) => { code: string; label: string },
  assets: ReportAsset[] = [],
  vatPayments: ReportVatPayment[] = [],
  homeOffice: HomeOfficeData = NO_HOME_OFFICE,
): IncomeStatement {
  // ── Einnahmen: jeder Zahlungseingang im Zeitraum ──
  const smallBiz: ReportEntry[] = [];
  const taxable: ReportEntry[] = [];
  const taxFree: ReportEntry[] = [];
  const vatReceived: ReportEntry[] = [];
  for (const doc of docs) {
    if (!doc.grossTotal) continue;
    for (const pay of doc.payments) {
      if (!inRange(pay.date, p)) continue;
      const base = { kind: "payment" as const, href: docHref(doc), date: pay.date, title: docTitle(doc) };
      if (doc.smallBusiness) {
        smallBiz.push({ ...base, id: pay.id, detail: `${doc.buyerName} · Zahlungseingang`, amount: pay.amount });
        continue;
      }
      const ratio = pay.amount / doc.grossTotal;
      const net = (cats: (c: TaxCategory) => boolean) => r2(doc.groups.filter((g) => cats(g.category)).reduce((s, g) => s + g.base * ratio, 0));
      const taxableNet = net((c) => c === "S");
      const freeNet = net((c) => c !== "S");
      const tax = r2(doc.groups.reduce((s, g) => s + g.tax * ratio, 0));
      if (taxableNet) taxable.push({ ...base, id: `${pay.id}-net`, detail: `${doc.buyerName} · netto`, amount: taxableNet });
      if (freeNet) taxFree.push({ ...base, id: `${pay.id}-free`, detail: `${doc.buyerName} · steuerfrei`, amount: freeNet });
      if (tax) vatReceived.push({ ...base, id: `${pay.id}-vat`, detail: `${doc.buyerName} · enthaltene USt`, amount: tax });
    }
  }
  // Privat entnommene Anlage: der Zeitwert zählt als Einnahme (Sachentnahme)
  const withdrawals: ReportEntry[] = assets
    .filter((a) => a.disposalKind === "WITHDRAWAL" && a.disposedAt && inRange(a.disposedAt, p) && (a.disposalProceeds ?? 0) > 0)
    .map((a) => ({ id: `entnahme-${a.id}`, kind: "asset" as const, href: `/anlagen#${a.id}`, date: a.disposedAt!, title: a.name, detail: "Entnahme zum Zeitwert", amount: r2(a.disposalProceeds!) }));
  // Erstattete Umsatzsteuer (Zeile 18): nur Regelbesteuerte, nach Zuordnungsdatum im Zeitraum
  const vatEntry = (v: ReportVatPayment): ReportEntry => ({ id: `ustz-${v.id}`, kind: "vat", href: `/berichte?jahr=${v.paidAt.slice(0, 4)}`, date: vatPaymentEffectiveDate(v), title: v.kind === "PAYMENT" ? "Umsatzsteuer ans Finanzamt" : "Umsatzsteuer-Erstattung", detail: vatPaymentDetail(v), amount: r2(v.amount) });
  const vatInRange = (kind: ReportVatPayment["kind"]) => (profile.smallBusiness ? [] : vatPayments.filter((v) => v.kind === kind && inRange(vatPaymentEffectiveDate(v), p)).map(vatEntry));
  const vatRefunds = vatInRange("REFUND");
  const income: ReportLine[] = [
    { key: "ku", ref: "Zeile 12", label: "Betriebseinnahmen als Kleinunternehmer (§ 19 UStG)", entries: smallBiz },
    { key: "taxable", ref: "Zeile 15", label: "Umsatzsteuerpflichtige Betriebseinnahmen (netto)", entries: taxable },
    { key: "taxfree", ref: "Zeile 16", label: "Umsatzsteuerfreie und nicht steuerbare Betriebseinnahmen", entries: taxFree },
    { key: "vat", ref: "Zeile 17", label: "Vereinnahmte Umsatzsteuer", entries: vatReceived },
    { key: "vat-refund", ref: "Zeile 18", label: "Vom Finanzamt erstattete Umsatzsteuer", entries: vatRefunds },
    { key: "withdrawal", ref: "Entnahme", label: "Entnahme von Anlagen (Zeitwert)", entries: withdrawals },
  ]
    .map((l) => ({ ...l, amount: sum(l.entries.map((e) => e.amount)) }))
    .filter((l) => l.entries.length);

  // ── Ausgaben: bezahlte Belege nach Zahlungsdatum ──
  const paid = receipts.filter((r) => inRange(r.paidAt, p));
  const groups = new Map<string, ReportLine>();
  const inputTax: ReportEntry[] = [];
  for (const r of paid) {
    // Anlage: nur die Vorsteuer zählt sofort, der Kaufpreis über die AfA (Zeile unten)
    if (r.assetId) {
      if (!profile.smallBusiness && r.tax) inputTax.push({ id: `${r.id}-vst`, kind: "receipt", href: receiptHref(r), date: r.paidAt!, title: r.supplierName, detail: [r.receiptNumber, "Vorsteuer, Anlage"].filter(Boolean).join(" · "), amount: r.tax });
      continue;
    }
    const account = groupOf(r.account);
    // Kleinunternehmer: kein Vorsteuerabzug → Bruttobetrag ist Aufwand. Regelbesteuerung: netto + Vorsteuer separat.
    const cost = profile.smallBusiness ? r.gross : r.net;
    const entry: ReportEntry = { id: r.id, kind: "receipt", href: receiptHref(r), date: r.paidAt!, title: r.supplierName, detail: [r.receiptNumber, profile.smallBusiness ? "brutto" : "netto"].filter(Boolean).join(" · "), amount: r2(cost) };
    const line = groups.get(account.code) ?? { key: `acc-${account.code}`, ref: `SKR03 ${account.code}`, label: account.label, amount: 0, entries: [] };
    line.entries.push(entry);
    groups.set(account.code, line);
    if (!profile.smallBusiness && r.tax) inputTax.push({ ...entry, id: `${r.id}-vst`, detail: [r.receiptNumber, "Vorsteuer"].filter(Boolean).join(" · "), amount: r.tax });
  }
  const expenses: ReportLine[] = [];
  for (const line of [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, "de"))) {
    const total = sum(line.entries.map((e) => e.amount));
    if (line.key === `acc-${ENTERTAINMENT_ACCOUNT}`) {
      const deductible = r2(total * ENTERTAINMENT_DEDUCTIBLE);
      expenses.push({ ...line, amount: deductible, hint: `70 % abzugsfähig (§ 4 Abs. 5 Nr. 2 EStG). Gesamt ${money(total)}.` });
      expenses.push({ key: "entertainment-nd", label: "davon nicht abziehbar (30 %)", amount: r2(total - deductible), informational: true, entries: line.entries });
    } else expenses.push({ ...line, amount: total });
  }
  // AfA: Anteil des Zeitraums je Anlage (monatsgenau), unabhängig vom Zahlungsdatum des Kaufs
  const afa: ReportEntry[] = assets
    .map((a) => ({ a, amount: depreciationIn(a, p.from, p.to) }))
    .filter((x) => x.amount > 0)
    .map(({ a, amount }) => ({ id: `afa-${a.id}`, kind: "asset" as const, href: `/anlagen#${a.id}`, date: a.acquiredAt, title: a.name, detail: "AfA im Zeitraum", amount }));
  // Abgang (Verkauf, Entnahme, Ausmusterung): der Restbuchwert nach der letzten AfA wird Ausgabe
  const rest: ReportEntry[] = assets
    .filter((a) => a.disposedAt && inRange(a.disposedAt, p))
    .map((a) => ({ a, amount: bookValueAt(a, a.disposedAt!) }))
    .filter((x) => x.amount > 0)
    .map(({ a, amount }) => ({ id: `rest-${a.id}`, kind: "asset" as const, href: `/anlagen#${a.id}`, date: a.disposedAt!, title: a.name, detail: "Restbuchwert beim Abgang", amount }));
  if (rest.length) expenses.push({ key: "asset-rest", ref: "Abgang", label: "Restbuchwert ausgeschiedener Anlagen", amount: sum(rest.map((e) => e.amount)), entries: rest });
  if (afa.length) expenses.push({ key: "afa", ref: "AfA", label: "Abschreibungen (AfA)", amount: sum(afa.map((e) => e.amount)), entries: afa });
  const rows = euerVatRows(Number(p.from.slice(0, 4)));
  if (inputTax.length) expenses.push({ key: "vst", ref: `Zeile ${rows.inputTax}`, label: "Gezahlte Vorsteuerbeträge", amount: sum(inputTax.map((e) => e.amount)), entries: inputTax });

  // Tagespauschale fürs Homeoffice: je Monat ein Eintrag, Höchstzahl über das ganze Jahr
  const homeDays = countedDays(homeOffice).filter((d) => inRange(d, p));
  if (homeDays.length) {
    const months = [...new Set(homeDays.map((d) => d.slice(0, 7)))].map((m) => ({ m, days: homeDays.filter((d) => d.startsWith(m)) }));
    const entries = months.map(({ m, days }): ReportEntry => ({
      id: `homeoffice-${m}`, kind: "homeoffice", href: `/homeoffice?jahr=${m.slice(0, 4)}`, date: days[0], title: `Homeoffice ${m.slice(5)}/${m.slice(0, 4)}`, detail: `${dayCount(days.length)} ab diesem Datum`, amount: homeOfficeAmount(days.length),
    }));
    expenses.push({ key: "homeoffice", ref: `Zeile ${homeOfficeRow(Number(p.from.slice(0, 4)))}`, label: "Homeoffice (Tagespauschale)", hint: `${dayCount(homeDays.length)} zu je ${DAY_RATE} €, höchstens ${MAX_DAYS} Tage im Jahr.`, amount: homeOfficeAmount(homeDays.length), entries });
  }

  const vatPaid = vatInRange("PAYMENT");
  if (vatPaid.length) expenses.push({ key: "vat-paid", ref: `Zeile ${rows.paid}`, label: "An das Finanzamt gezahlte Umsatzsteuer", amount: sum(vatPaid.map((e) => e.amount)), entries: vatPaid });

  const totalIncome = sum(income.map((l) => l.amount));
  const totalExpenses = sum(expenses.filter((l) => !l.informational).map((l) => l.amount));
  const unpaidReceipts = receipts
    .filter((r) => !r.paidAt && inRange(r.receiptDate, p))
    .map((r) => ({ id: r.id, kind: "receipt" as const, href: receiptHref(r), date: r.receiptDate!, title: r.supplierName, detail: r.receiptNumber ?? "ohne Zahlungsdatum", amount: r.gross }));

  return { period: p, income, expenses, totalIncome, totalExpenses, profit: r2(totalIncome - totalExpenses), unpaidReceipts };
}

// ── Kleinunternehmer-Monitor ──────────────────────────────────

export const SMALL_BUSINESS_PRIOR_LIMIT = 25_000;
export const SMALL_BUSINESS_CURRENT_LIMIT = 100_000;
export const WARN_RATIO = 0.8;

export type LimitState = "ok" | "warn" | "exceeded";
export type SmallBusinessMonitor = {
  year: number;
  priorYear: { revenue: number; limit: number; state: LimitState; entries: ReportEntry[] };
  currentYear: { revenue: number; limit: number; state: LimitState; entries: ReportEntry[] };
  /** Laufendes Jahr über 25.000 €: im Folgejahr keine Kleinunternehmerregelung mehr */
  nextYearAtRisk: boolean;
};

const limitState = (v: number, limit: number): LimitState => (v > limit ? "exceeded" : v >= limit * WARN_RATIO ? "warn" : "ok");

/** Gesamtumsatz nach vereinnahmten Entgelten (netto) eines Kalenderjahres. */
function receivedRevenue(docs: ReportDocument[], year: number): { revenue: number; entries: ReportEntry[] } {
  const p = yearPeriod(year);
  const entries: ReportEntry[] = [];
  for (const doc of docs) {
    if (!doc.grossTotal) continue;
    for (const pay of doc.payments) {
      if (!inRange(pay.date, p)) continue;
      const net = doc.smallBusiness ? pay.amount : r2((pay.amount * doc.netTotal) / doc.grossTotal);
      entries.push({ id: pay.id, kind: "payment", href: docHref(doc), date: pay.date, title: docTitle(doc), detail: doc.buyerName, amount: net });
    }
  }
  return { revenue: sum(entries.map((e) => e.amount)), entries };
}

export function computeSmallBusinessMonitor(docs: ReportDocument[], year: number): SmallBusinessMonitor {
  const prior = receivedRevenue(docs, year - 1);
  const current = receivedRevenue(docs, year);
  return {
    year,
    priorYear: { ...prior, limit: SMALL_BUSINESS_PRIOR_LIMIT, state: limitState(prior.revenue, SMALL_BUSINESS_PRIOR_LIMIT) },
    currentYear: { ...current, limit: SMALL_BUSINESS_CURRENT_LIMIT, state: limitState(current.revenue, SMALL_BUSINESS_CURRENT_LIMIT) },
    nextYearAtRisk: current.revenue > SMALL_BUSINESS_PRIOR_LIMIT,
  };
}

// ── Steuergruppen eines Dokuments ─────────────────────────────

/** Bemessungsgrundlage und Steuer je Kategorie und Satz aus den Positionen (Nettobeträge je Zeile). */
export function taxGroups(items: { category: TaxCategory; rate: number; lineNet: number }[], smallBusiness: boolean): ReportTaxGroup[] {
  const map = new Map<string, ReportTaxGroup>();
  for (const it of items) {
    const category: TaxCategory = smallBusiness ? "E" : it.category;
    const rate = smallBusiness ? 0 : it.rate;
    const key = `${category}|${rate}`;
    const g = map.get(key) ?? { category, rate, base: 0, tax: 0 };
    g.base = r2(g.base + it.lineNet);
    map.set(key, g);
  }
  return [...map.values()].map((g) => ({ ...g, tax: r2((g.base * g.rate) / 100) }));
}
