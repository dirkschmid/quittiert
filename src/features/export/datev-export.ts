import "server-only";
import { db } from "@/lib/db";
import { calculate } from "@/lib/calc";
import { assetAccount, DATEV_ACCOUNTS, datevText, debitorAccount, inputTaxKey, revenueAccount, signed, type DatevBooking } from "@/lib/datev";
import { bookValueAt, depreciationIn } from "@/lib/depreciation";
import { toDateInput } from "@/lib/dates";
import { getCompanySettings } from "@/features/settings/queries";

const inRange = (from: Date, to: Date) => ({ gte: from, lte: to });

/** Ausgangsrechnungen (je Steuersatz eine Buchung) + Zahlungseingänge im Zeitraum. */
export async function invoiceBookings(from: Date, to: Date): Promise<DatevBooking[]> {
  // Steuerstatus kommt je Rechnung aus dem Snapshot (inv.smallBusiness), nicht aus der aktuellen Einstellung
  const [issued, paid] = await Promise.all([
    db.document.findMany({
      // Auch stornierte Rechnungen (wurden ausgestellt) und Stornorechnungen (negativ → Haben)
      where: { type: { in: ["INVOICE", "CANCELLATION"] }, status: { not: "DRAFT" }, issueDate: inRange(from, to) },
      include: { items: true },
    }),
    db.payment.findMany({
      where: { paymentDate: inRange(from, to), document: { type: "INVOICE" } },
      select: { amount: true, paymentDate: true, method: true, document: { select: { number: true, grossTotal: true, buyerName: true, buyerCustomerNumber: true } } },
    }),
  ]);

  const out: DatevBooking[] = [];
  for (const inv of issued) {
    // Maßgeblich sind die beim Festschreiben gespeicherten Steuersätze – nicht die heutige Einstellung.
    const calc = calculate(
      inv.items.map((i) => ({ quantity: i.quantity.toString(), unitPrice: i.unitPrice.toString(), discountPercent: i.discountPercent.toString(), taxRate: i.taxRate.toString(), taxCategory: i.taxCategory })),
    );
    for (const t of calc.taxes) {
      out.push({
        ...signed(t.base + t.tax, "S"),
        account: debitorAccount(inv.buyerCustomerNumber),
        contra: revenueAccount(t.rate, t.category, inv.smallBusiness && t.rate === 0 && t.category === "E"),
        date: toDateInput(inv.issueDate),
        doc1: inv.number ?? "",
        text: `${inv.type === "CANCELLATION" ? "Storno " : ""}${inv.buyerName ?? "Kunde"} ${calc.taxes.length > 1 ? `(${t.rate} %)` : ""}`.trim(),
      });
    }
  }
  // Zahlungseingänge (auch Teilzahlungen) einzeln: 1200 Bank bzw. 1000 Kasse an Debitor
  for (const p of paid) {
    const partial = p.amount.lt(p.document.grossTotal);
    out.push({
      amount: p.amount.toNumber(),
      sh: "S",
      account: p.method === "CASH" ? DATEV_ACCOUNTS.cash : DATEV_ACCOUNTS.bank,
      contra: debitorAccount(p.document.buyerCustomerNumber),
      date: toDateInput(p.paymentDate),
      doc1: p.document.number ?? "",
      text: `${partial ? "Teilzahlung" : "Zahlung"} ${p.document.buyerName ?? ""}`.trim(),
    });
  }
  return out;
}

/**
 * Anlagen im Zeitraum: AfA (Abschreibungen an Anlagekonto, zum Ende des Zeitraums), Einlage aus dem Privatvermögen
 * (Anlagekonto an Privateinlage), Abgang mit Restbuchwert und bei Entnahme der Zeitwert als Erlös.
 */
export async function assetBookings(from: Date, to: Date): Promise<DatevBooking[]> {
  const assets = await db.asset.findMany();
  const [f, t] = [toDateInput(from), toDateInput(to)];
  const out: DatevBooking[] = [];
  for (const a of assets) {
    const base = { acquiredAt: toDateInput(a.acquiredAt), cost: a.cost.toNumber(), usefulLifeMonths: a.usefulLifeMonths, fullFirstYear: a.fullFirstYear, disposedAt: a.disposedAt ? toDateInput(a.disposedAt) : null };
    const account = assetAccount(a.category);
    const text = datevText(a.name, 60);
    if (a.kind === "CONTRIBUTION" && base.acquiredAt >= f && base.acquiredAt <= t)
      out.push({ amount: base.cost, sh: "S", account, contra: DATEV_ACCOUNTS.privateDeposit, date: base.acquiredAt, doc1: "Einlage", text: `Einlage ${text}` });
    const afa = depreciationIn(base, f, t);
    if (afa > 0) out.push({ amount: afa, sh: "S", account: DATEV_ACCOUNTS.depreciation, contra: account, date: base.disposedAt && base.disposedAt <= t ? base.disposedAt : t, doc1: "AfA", text: `AfA ${text}` });
    if (base.disposedAt && base.disposedAt >= f && base.disposedAt <= t) {
      const rest = bookValueAt(base, base.disposedAt);
      if (rest > 0) out.push({ amount: rest, sh: "S", account: DATEV_ACCOUNTS.assetDisposal, contra: account, date: base.disposedAt, doc1: "Abgang", text: `Abgang ${text}` });
      const value = a.disposalProceeds?.toNumber() ?? 0;
      if (a.disposalKind === "WITHDRAWAL" && value > 0)
        out.push({ amount: value, sh: "S", account: DATEV_ACCOUNTS.withdrawal, contra: DATEV_ACCOUNTS.withdrawalRevenue, date: base.disposedAt, doc1: "Entnahme", text: `Entnahme ${text}` });
    }
  }
  return out;
}

/** Konto einer USt-Zahlung: Voranmeldung, Sondervorauszahlung oder Jahreserklärung */
export const vatPaymentAccount = (v: { periodKey: string | null; purpose: string | null }) =>
  v.periodKey ? DATEV_ACCOUNTS.vatPrepayment : v.purpose === "SPECIAL" ? DATEV_ACCOUNTS.vatSpecialPrepayment : v.purpose === "ANNUAL" ? DATEV_ACCOUNTS.vatPriorYear : DATEV_ACCOUNTS.vatPrepayment;

/**
 * Zahlungen ans Finanzamt (USt-Konto an Bank) und Erstattungen (Bank an USt-Konto) im Zeitraum, nach Zahlungsdatum.
 * Die 10-Tage-Regel betrifft nur die EÜR; gebucht wird, wann das Geld floss.
 */
export async function vatPaymentBookings(from: Date, to: Date): Promise<DatevBooking[]> {
  const rows = await db.vatPayment.findMany({ where: { paidAt: inRange(from, to) }, orderBy: { paidAt: "asc" } });
  return rows.map((v) => {
    const account = vatPaymentAccount(v);
    const scope = v.periodKey ?? (v.purpose === "SPECIAL" ? "Sondervorauszahlung" : v.purpose === "ANNUAL" ? "Jahreserklärung" : "");
    const payment = v.kind === "PAYMENT";
    return {
      amount: v.amount.toNumber(),
      sh: "S" as const,
      account: payment ? account : DATEV_ACCOUNTS.bank,
      contra: payment ? DATEV_ACCOUNTS.bank : account,
      date: toDateInput(v.paidAt),
      doc1: v.periodKey ?? "USt",
      text: datevText(`${payment ? "USt-Zahlung" : "USt-Erstattung"} ${scope}`.trim(), 60),
    };
  });
}

/** Verbuchte Eingangsbelege (bei gemischten Sätzen je Satz eine Buchung) + Zahlungsausgänge. */
export async function receiptBookings(from: Date, to: Date): Promise<DatevBooking[]> {
  // Kleinunternehmer: kein Vorsteuerabzug → Bruttobetrag ohne BU-Schlüssel auf das Aufwandskonto
  const small = !!(await getCompanySettings())?.isSmallBusiness;
  const vstKey = (rate: number) => (small ? "" : inputTaxKey(rate));
  const [booked, paid] = await Promise.all([
    db.receipt.findMany({ where: { status: "BOOKED", receiptDate: inRange(from, to) }, include: { asset: { select: { category: true } } } }),
    db.receipt.findMany({ where: { status: "BOOKED", paidAt: inRange(from, to) }, select: { receiptNumber: true, paidAt: true, grossAmount: true, supplierName: true } }),
  ]);
  const out: DatevBooking[] = [];
  for (const r of booked) {
    // Beleg einer Anlage: aufs Anlagekonto statt auf ein Aufwandskonto (die AfA folgt als eigene Buchung)
    const account = r.asset ? assetAccount(r.asset.category) : (r.skr03Account ?? "4900");
    const base = { sh: "S" as const, account, contra: DATEV_ACCOUNTS.payables, date: toDateInput(r.receiptDate), doc1: r.receiptNumber ?? "", text: r.supplierName ?? "Beleg" };
    const lines = r.taxLines ? (JSON.parse(r.taxLines) as { rate: number; net: number; tax: number }[]) : null;
    if (lines && lines.length > 1) {
      for (const l of lines) out.push({ ...base, amount: l.net + l.tax, buKey: vstKey(l.rate), text: `${base.text} (${l.rate} %)` });
    } else {
      out.push({ ...base, amount: r.grossAmount?.toNumber() ?? 0, buKey: vstKey(r.taxRate?.toNumber() ?? 0) });
    }
  }
  for (const p of paid) {
    out.push({
      amount: p.grossAmount?.toNumber() ?? 0,
      sh: "S",
      account: DATEV_ACCOUNTS.payables,
      contra: DATEV_ACCOUNTS.bank,
      date: toDateInput(p.paidAt),
      doc1: p.receiptNumber ?? "",
      text: `Zahlung ${p.supplierName ?? ""}`.trim(),
    });
  }
  // Anlagen gehören zur Ausgabenseite: AfA, Einlagen und Abgänge im selben Stapel wie die Belege
  out.push(...(await assetBookings(from, to)));
  // Umsatzsteuer ans Finanzamt (nur Regelbesteuerte; Kleinunternehmer haben keine Einträge)
  if (!small) out.push(...(await vatPaymentBookings(from, to)));
  return out;
}
