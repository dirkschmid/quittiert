import "server-only";
import { db } from "@/lib/db";
import { EUER_FORM_YEARS, euerForm, missingVatPeriods, returnDeadline, VAT_FORM_YEARS, vatForm, type EuerForm, type VatForm } from "@/lib/tax-forms";
import { vatPeriodKeys } from "@/lib/year-close";
import { loadReports } from "./queries";

export type TaxFormsNotice = { id: string; text: string; action?: { label: string; href: string } };
export type TaxFormsData = {
  year: number;
  deadline: string;
  smallBusiness: boolean;
  /** null: Für dieses Jahr ist kein Vordruck hinterlegt */
  euer: EuerForm | null;
  /** null: Kleinunternehmer oder kein Vordruck hinterlegt */
  vat: VatForm | null;
  /** Was die Zahlen noch verändert */
  notices: TaxFormsNotice[];
  hasDepreciation: boolean;
};

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Die Jahreszahlen, geordnet nach den Zeilen der amtlichen Vordrucke. */
export async function loadTaxForms(year: number, today = new Date()): Promise<TaxFormsData> {
  const from = new Date(year, 0, 1);
  const to = new Date(year, 11, 31, 23, 59, 59);
  const [data, trips, filings, sales, invoices] = await Promise.all([
    loadReports(year, "J"),
    db.mileageTrip.findMany({ where: { receiptId: { not: null } }, select: { receiptId: true } }),
    db.vatFiling.findMany({ where: { periodKey: { startsWith: `${year}-` } }, orderBy: { version: "asc" }, select: { periodKey: true, payable: true } }),
    db.asset.count({ where: { disposalKind: "SALE", disposedAt: { gte: from, lte: to } } }),
    db.document.findMany({ where: { type: "INVOICE", finalizedAt: { not: null }, issueDate: { gte: from, lte: to } }, select: { smallBusiness: true } }),
  ]);
  const { smallBusiness } = data.profile;
  const withVat = !smallBusiness && VAT_FORM_YEARS.includes(year);
  const missing = withVat ? missingVatPeriods(vatPeriodKeys(year, data.vatPeriod === "QUARTERLY" ? "QUARTERLY" : "MONTHLY"), filings.map((f) => f.periodKey)) : [];

  const notices: TaxFormsNotice[] = [];
  if (today <= to) notices.push({ id: "running", text: `${year} ist noch nicht vorbei. Übertrag die Zahlen erst, wenn das Jahr abgeschlossen ist.` });
  // Gerechnet wird mit der heutigen Einstellung. Passt sie nicht zu den Rechnungen des Jahres, sind die Zahlen falsch
  if (invoices.some((d) => d.smallBusiness !== smallBusiness))
    notices.push({
      id: "regime",
      text: `Du hast ${year} auch Rechnungen ${smallBusiness ? "mit Umsatzsteuer" : "als Kleinunternehmer"} geschrieben, eingestellt ist aber ${smallBusiness ? "Kleinunternehmer" : "Umsatzsteuer"}. quittiert rechnet hier das ganze Jahr nach der heutigen Einstellung. Übertrag die Zahlen so nicht, sondern lass sie von einer Steuerberatung prüfen.`,
      action: { label: "Einstellung ansehen", href: "/einstellungen/steuern" },
    });
  if (data.pendingReceipts) notices.push({ id: "pending", text: `${n(data.pendingReceipts, "Beleg ist", "Belege sind")} noch nicht verbucht.`, action: { label: "Belege prüfen", href: "/belege" } });
  if (data.statement.unpaidReceipts.length)
    notices.push({ id: "unpaid", text: `${n(data.statement.unpaidReceipts.length, "Beleg hat", "Belege haben")} kein Zahlungsdatum und ${data.statement.unpaidReceipts.length === 1 ? "zählt" : "zählen"} deshalb nicht in der EÜR.`, action: { label: "In der EÜR ansehen", href: `/berichte?bericht=euer&jahr=${year}&zeitraum=J` } });
  if (withVat && data.undecidedReverseCharge.length)
    notices.push({ id: "reverse-charge", text: `Bei ${n(data.undecidedReverseCharge.length, "Beleg", "Belegen")} mit Reverse Charge fehlt der Sitz des Anbieters.`, action: { label: "Belege ansehen", href: `/berichte?bericht=ustva&jahr=${year}&zeitraum=J` } });
  if (missing.length)
    notices.push({ id: "filings", text: `${n(missing.length, "Voranmeldung ist", "Voranmeldungen sind")} nicht als abgegeben markiert. Warst du in dieser Zeit schon selbständig, fehlt ihr Betrag im Vorauszahlungssoll (Zeile 125).`, action: { label: "Zum Jahresabschluss", href: `/berichte/jahresabschluss?jahr=${year}` } });
  if (sales)
    notices.push({ id: "sales", text: `Du hast ${n(sales, "Anlage", "Anlagen")} verkauft. Der Erlös gehört in Zeile 19. Hast du dafür eine Rechnung geschrieben und ist sie bezahlt, steckt er schon in Zeile 12, 15 oder 16: Zieh ihn dort ab.`, action: { label: "Anlagen ansehen", href: "/anlagen" } });

  return {
    year,
    deadline: returnDeadline(year),
    smallBusiness,
    euer: EUER_FORM_YEARS.includes(year) ? euerForm(data.statement, year, new Set(trips.map((t) => t.receiptId!))) : null,
    vat: withVat ? vatForm(data.vat, year, filings.map((f) => ({ periodKey: f.periodKey, payable: f.payable.toNumber() }))) : null,
    notices,
    hasDepreciation: data.statement.expenses.some((l) => l.key === "afa" || l.key === "asset-rest"),
  };
}
