import { parseEInvoice, type EInvoice } from "./einvoice";
import { UNIT_CODES } from "./units";
import { isLeitwegChecksumValid, isLeitwegFormat, isValidIban, isValidVatId } from "./validation";

/**
 * Strukturprüfung der fertigen XRechnung-XML (EN 16931 + CIUS XRechnung 3.0).
 *
 * Ergänzt den Live-Check im Editor (`xrechnung-check.ts`, prüft die Eingaben): Hier wird geprüft,
 * was tatsächlich in der Datei steht, die der Kunde bekommt. Jede Meldung nennt das Feld auf
 * Deutsch, die Business-Term-Nummer (BT) und die Regel.
 *
 * Kein Ersatz für den KoSIT-Validator (Schematron), aber er fängt die Ablehnungsgründe ab,
 * die in der Praxis vorkommen.
 */

export type ValidatorIssue = {
  rule: string;
  bt?: string;
  field: string;
  message: string;
  level: "error" | "warning";
  /** Wo es zu beheben ist */
  fix?: "settings" | "customer" | "document" | "items";
};

export type ValidationReport = { ok: boolean; errors: number; warnings: number; checked: number; issues: ValidatorIssue[] };

export const XRECHNUNG_CUSTOMIZATION = "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0";
/** Typcodes, die XRechnung 3.0 erlaubt (UNTDID 1001, Auswahl) */
const TYPE_CODES = new Set(["326", "380", "381", "384", "389", "875", "876", "877"]);
const CATEGORIES = new Set(["S", "Z", "E", "AE", "K", "G", "O", "L", "M"]);
const PAYMENT_MEANS = new Set(["10", "30", "31", "42", "48", "49", "54", "55", "57", "58", "59", "97", "ZZZ"]);
const SEPA_TRANSFER = new Set(["30", "58"]);
const near = (a: number, b: number) => Math.abs(a - b) <= 0.011;
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export function validateXRechnungXml(xml: string, opts: { smallBusiness?: boolean } = {}): ValidationReport {
  let e: EInvoice;
  try {
    e = parseEInvoice(xml);
  } catch (err) {
    const issue: ValidatorIssue = { rule: "XML", field: "Datei", message: err instanceof Error ? err.message : "XML nicht lesbar", level: "error" };
    return { ok: false, errors: 1, warnings: 0, checked: 1, issues: [issue] };
  }

  const issues: ValidatorIssue[] = [];
  let checked = 0;
  const check = (ok: boolean, issue: ValidatorIssue) => {
    checked++;
    if (!ok) issues.push(issue);
  };
  const s = e.seller;
  const b = e.buyer;

  // ── Dokument ──
  check(e.customizationId === XRECHNUNG_CUSTOMIZATION, { rule: "BR-DE-21", bt: "BT-24", field: "Spezifikationskennung", message: `Muss „${XRECHNUNG_CUSTOMIZATION}“ lauten, steht aber „${e.customizationId || "leer"}“.`, level: "error" });
  check(!!e.number, { rule: "BR-02", bt: "BT-1", field: "Rechnungsnummer", message: "Rechnungsnummer fehlt. Erst festschreiben, dann exportieren.", level: "error", fix: "document" });
  check(!!e.issueDate && /^\d{4}-\d{2}-\d{2}$/.test(e.issueDate), { rule: "BR-03", bt: "BT-2", field: "Rechnungsdatum", message: "Rechnungsdatum fehlt oder ist kein Datum.", level: "error", fix: "document" });
  check(TYPE_CODES.has(e.typeCode), { rule: "BR-DE-17", bt: "BT-3", field: "Rechnungsart", message: `Typcode ${e.typeCode} ist in XRechnung nicht zulässig.`, level: "error" });
  check(e.currency === "EUR", { rule: "BR-05", bt: "BT-5", field: "Währung", message: `Währung ${e.currency}: Für Deutschland bitte EUR.`, level: "warning" });
  check(!!e.buyerReference, { rule: "BR-DE-15", bt: "BT-10", field: "Leitweg-ID / Käuferreferenz", message: "Pflicht in der XRechnung. Bei Behörden die Leitweg-ID, sonst z. B. Bestell- oder Kundennummer des Käufers.", level: "error", fix: "customer" });
  if (e.buyerReference && /^\d{2,12}(-[A-Za-z0-9]{1,30})?-\d{2}$/.test(e.buyerReference)) {
    check(isLeitwegFormat(e.buyerReference), { rule: "Leitweg-ID", bt: "BT-10", field: "Leitweg-ID", message: "Format: Grobadressierung-Feinadressierung-Prüfziffer, z. B. 04011000-12345-03.", level: "error", fix: "customer" });
    check(isLeitwegChecksumValid(e.buyerReference), { rule: "Leitweg-ID", bt: "BT-10", field: "Leitweg-ID", message: `Die Prüfziffer von ${e.buyerReference} stimmt nicht. Bitte beim Auftraggeber nachfragen.`, level: "error", fix: "customer" });
  }
  check(!!e.serviceDateStart || e.lines.length === 0, { rule: "BR-DE-TMP-32", bt: "BT-72 / BG-14", field: "Leistungsdatum", message: "Leistungsdatum oder Leistungszeitraum fehlt (§ 14 Abs. 4 Nr. 6 UStG).", level: "warning", fix: "document" });
  if (e.typeCode === "384") check(!!e.precedingInvoice, { rule: "BR-55", bt: "BT-25", field: "Bezug auf Originalrechnung", message: "Eine Rechnungskorrektur braucht die Nummer der Originalrechnung.", level: "error" });

  // ── Verkäufer ──
  check(!!s.name, { rule: "BR-06", bt: "BT-27", field: "Name des Verkäufers", message: "Firmenname fehlt.", level: "error", fix: "settings" });
  check(!!s.city, { rule: "BR-DE-3", bt: "BT-37", field: "Ort des Verkäufers", message: "Ort fehlt.", level: "error", fix: "settings" });
  check(!!s.zip, { rule: "BR-DE-4", bt: "BT-38", field: "PLZ des Verkäufers", message: "Postleitzahl fehlt.", level: "error", fix: "settings" });
  check(/^[A-Z]{2}$/.test(s.countryCode), { rule: "BR-09", bt: "BT-40", field: "Land des Verkäufers", message: "Ländercode (ISO 3166, z. B. DE) fehlt.", level: "error", fix: "settings" });
  check(!!s.contactName, { rule: "BR-DE-5", bt: "BT-41", field: "Ansprechpartner", message: "Name einer Kontaktstelle fehlt.", level: "error", fix: "settings" });
  check(!!s.phone, { rule: "BR-DE-6", bt: "BT-42", field: "Telefon des Verkäufers", message: "Telefonnummer fehlt (in XRechnung Pflicht).", level: "error", fix: "settings" });
  check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email), { rule: "BR-DE-7", bt: "BT-43", field: "E-Mail des Verkäufers", message: "Gültige E-Mail-Adresse fehlt.", level: "error", fix: "settings" });
  check(!!s.endpoint, { rule: "BR-DE-30", bt: "BT-34", field: "Elektronische Adresse des Verkäufers", message: "Fehlt. In XRechnung 3.0 Pflicht, üblich ist die E-Mail-Adresse.", level: "error", fix: "settings" });
  check(!!s.vatId || !!s.legalId, { rule: "BR-CO-26", bt: "BT-29 / BT-30 / BT-31", field: "Kennung des Verkäufers", message: "Ohne USt-IdNr. braucht die E-Rechnung eine Verkäuferkennung oder Registernummer. quittiert setzt dafür die Steuernummer ein, wenn beides fehlt.", level: "error", fix: "settings" });
  check(!!s.vatId || !!s.taxNumber, { rule: "§ 14 UStG", bt: "BT-31 / BT-32", field: "USt-IdNr. oder Steuernummer", message: "Mindestens eine von beiden muss in der Rechnung stehen.", level: "error", fix: "settings" });
  if (s.vatId) check(isValidVatId(s.vatId), { rule: "BT-31", bt: "BT-31", field: "USt-IdNr. des Verkäufers", message: `${s.vatId} hat kein gültiges Format.`, level: "error", fix: "settings" });

  // ── Käufer ──
  check(!!b.name, { rule: "BR-07", bt: "BT-44", field: "Name des Käufers", message: "Empfänger fehlt.", level: "error", fix: "customer" });
  check(!!b.city, { rule: "BR-DE-8", bt: "BT-52", field: "Ort des Käufers", message: "Ort fehlt.", level: "error", fix: "customer" });
  check(!!b.zip, { rule: "BR-DE-9", bt: "BT-53", field: "PLZ des Käufers", message: "Postleitzahl fehlt.", level: "error", fix: "customer" });
  check(/^[A-Z]{2}$/.test(b.countryCode), { rule: "BR-11", bt: "BT-55", field: "Land des Käufers", message: "Ländercode fehlt.", level: "error", fix: "customer" });
  check(!!b.endpoint, { rule: "BR-DE-31", bt: "BT-49", field: "Elektronische Adresse des Käufers", message: "Fehlt. Bei Behörden die Leitweg-ID, sonst die E-Mail-Adresse des Kunden hinterlegen.", level: "error", fix: "customer" });

  // ── Zahlung ──
  check(PAYMENT_MEANS.has(e.payment.meansCode), { rule: "BR-DE-1", bt: "BT-81", field: "Zahlungsart", message: e.payment.meansCode ? `Zahlungsart ${e.payment.meansCode} ist unbekannt.` : "Zahlungsart fehlt.", level: "error", fix: "document" });
  if (SEPA_TRANSFER.has(e.payment.meansCode)) {
    check(!!e.payment.iban, { rule: "BR-DE-19", bt: "BT-84", field: "IBAN", message: "Bei Überweisung muss die IBAN in der Rechnung stehen.", level: "error", fix: "settings" });
    if (e.payment.iban) check(isValidIban(e.payment.iban), { rule: "BR-DE-19", bt: "BT-84", field: "IBAN", message: `Die Prüfsumme der IBAN ${e.payment.iban} stimmt nicht.`, level: "error", fix: "settings" });
  }
  check(!!e.dueDate || !!e.payment.terms || e.totals.payable <= 0, { rule: "BR-CO-25", bt: "BT-9 / BT-20", field: "Fälligkeit", message: "Bei offenem Betrag braucht es ein Fälligkeitsdatum oder Zahlungsbedingungen.", level: "error", fix: "document" });

  // ── Positionen ──
  check(e.lines.length > 0, { rule: "BR-16", bt: "BG-25", field: "Positionen", message: "Die Rechnung hat keine Position.", level: "error", fix: "items" });
  e.lines.forEach((l, i) => {
    const pos = `Position ${l.id || i + 1}`;
    check(!!l.name, { rule: "BR-25", bt: "BT-153", field: `${pos}: Bezeichnung`, message: "Bezeichnung fehlt.", level: "error", fix: "items" });
    check(!!l.unitCode, { rule: "BR-23", bt: "BT-130", field: `${pos}: Einheit`, message: "Einheitencode fehlt.", level: "error", fix: "items" });
    if (l.unitCode)
      check(l.unitCode in UNIT_CODES || /^[A-Z0-9]{2,3}$/.test(l.unitCode), { rule: "BR-CL-23", bt: "BT-130", field: `${pos}: Einheit`, message: `„${l.unitCode}“ ist kein UN/ECE-Rec-20-Code (z. B. HUR, C62, DAY).`, level: "error", fix: "items" });
    check(l.unitPrice >= 0, { rule: "BR-27", bt: "BT-146", field: `${pos}: Einzelpreis`, message: "Der Einzelpreis darf nicht negativ sein. Gutschriften laufen über die Menge.", level: "error", fix: "items" });
    // Positionsrabatte senken den Betrag; höher als Menge × Preis darf er nicht sein
    check(l.net <= r2(l.quantity * l.unitPrice) + 0.011 || l.quantity < 0, { rule: "BR-LIN", bt: "BT-131", field: `${pos}: Nettobetrag`, message: `Menge × Preis (${r2(l.quantity * l.unitPrice).toFixed(2)}) weicht vom Positionsbetrag (${l.net.toFixed(2)}) ab. Rabatte prüfen.`, level: "warning", fix: "items" });
    check(CATEGORIES.has(l.taxCategory), { rule: "BR-CO-04", bt: "BT-151", field: `${pos}: Steuerkategorie`, message: "Steuerkategorie fehlt oder ist unbekannt.", level: "error", fix: "items" });
  });

  // ── Summen (EN 16931 BR-CO) ──
  const lineSum = r2(e.lines.reduce((a, l) => a + l.net, 0));
  check(near(lineSum, e.totals.lineNet), { rule: "BR-CO-10", bt: "BT-106", field: "Summe der Positionen", message: `Summe der Positionen ${lineSum.toFixed(2)} ≠ ${e.totals.lineNet.toFixed(2)}.`, level: "error" });
  const taxSum = r2(e.taxes.reduce((a, t) => a + t.tax, 0));
  check(near(taxSum, e.totals.tax), { rule: "BR-CO-14", bt: "BT-110", field: "Umsatzsteuer gesamt", message: `Summe der Steuerbeträge ${taxSum.toFixed(2)} ≠ ${e.totals.tax.toFixed(2)}.`, level: "error" });
  check(near(r2(e.totals.net + e.totals.tax), e.totals.gross), { rule: "BR-CO-15", bt: "BT-112", field: "Rechnungsbetrag", message: "Netto + Steuer ergibt nicht den Bruttobetrag.", level: "error" });
  check(near(r2(e.totals.gross - e.totals.prepaid), e.totals.payable), { rule: "BR-CO-16", bt: "BT-115", field: "Zahlbetrag", message: "Brutto − Anzahlung ergibt nicht den Zahlbetrag.", level: "error" });

  // ── Steueraufschlüsselung ──
  for (const t of e.taxes) {
    const label = `Steuergruppe ${t.category} ${t.rate} %`;
    check(near(r2((t.base * t.rate) / 100), t.tax), { rule: `BR-${t.category}-08`, bt: "BT-117", field: label, message: `Steuer ${t.tax.toFixed(2)} ≠ ${t.base.toFixed(2)} × ${t.rate} %.`, level: "error" });
    if (t.category === "S") check(t.rate > 0, { rule: "BR-S-05", bt: "BT-119", field: label, message: "Normalsatz mit 0 %: Kategorie oder Satz falsch.", level: "error", fix: "items" });
    if (t.category !== "S" && t.category !== "L" && t.category !== "M") check(t.rate === 0, { rule: `BR-${t.category}-05`, bt: "BT-119", field: label, message: "Steuerbefreite Kategorie mit Steuersatz über 0 %.", level: "error", fix: "items" });
    if (["E", "AE", "K", "G", "O"].includes(t.category))
      check(!!t.exemptionReason, { rule: `BR-${t.category}-10`, bt: "BT-120 / BT-121", field: label, message: "Befreiungsgrund fehlt.", level: "error", fix: "document" });
    if (t.category === "AE" || t.category === "K") check(!!b.vatId, { rule: `BR-${t.category}-02`, bt: "BT-48", field: "USt-IdNr. des Käufers", message: "Bei Reverse Charge und innergemeinschaftlicher Lieferung Pflicht.", level: "error", fix: "customer" });
  }

  // ── Kleinunternehmer (§ 19 UStG) ──
  if (opts.smallBusiness) {
    // Reverse Charge (AE) ist auch für Kleinunternehmer zulässig – dort schuldet der Leistungsempfänger die Steuer
    const local = e.taxes.filter((t) => t.category !== "AE");
    check(e.taxes.length > 0 && local.every((t) => t.category === "E" && t.rate === 0) && e.taxes.every((t) => t.rate === 0), { rule: "§ 19 UStG", bt: "BT-118", field: "Steuerkategorie (Kleinunternehmer)", message: "Als Kleinunternehmer muss jede Steuergruppe Kategorie E (oder AE bei Reverse Charge) mit 0 % sein.", level: "error" });
    check(e.totals.tax === 0, { rule: "§ 19 UStG", bt: "BT-110", field: "Umsatzsteuer (Kleinunternehmer)", message: "Kleinunternehmer dürfen keine Umsatzsteuer ausweisen.", level: "error" });
    if (local.length) check(local.some((t) => /§\s*19/.test(t.exemptionReason)), { rule: "§ 19 UStG", bt: "BT-120", field: "Befreiungsgrund (Kleinunternehmer)", message: "Der Hinweis auf § 19 UStG fehlt im Befreiungsgrund.", level: "error" });
  }

  const errors = issues.filter((i) => i.level === "error").length;
  return { ok: errors === 0, errors, warnings: issues.length - errors, checked, issues };
}
