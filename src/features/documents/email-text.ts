import { formatCurrency, formatDate } from "@/lib/format";
import { formatIban } from "@/lib/validation";
import { docDate, docMoney, type DocLang } from "@/lib/doc-i18n";

/**
 * Anschreiben für den manuellen E-Mail-Versand (z. B. Proton Mail). Kundentexte stehen per Sie und in der
 * Ich-Form (Einzelunternehmer, DESIGN_PRINCIPLES §6). Rein und testbar – keine Datenbank, kein Browser.
 */
export type EmailInput = {
  type: "INVOICE" | "CANCELLATION" | "QUOTE";
  number: string;
  /** Anrede aus dem Render-Modell, z. B. „Sehr geehrte Frau Dr. Lumen,“ */
  salutation: string;
  subject: string;
  gross: number;
  open: number;
  dueDate: string | null;
  validUntil: string | null;
  iban: string | null;
  sourceNumber: string | null;
  withXml: boolean;
  /** PDF ist zugleich E-Rechnung (ZUGFeRD) */
  zugferd?: boolean;
  senderName: string;
  companyName: string;
  /** Dokumentsprache – Englisch für Kunden im Ausland */
  language?: DocLang;
};

export function buildEmail(i: EmailInput): { subject: string; body: string } {
  if (i.language === "EN") return buildEmailEn(i);
  const what = i.subject.trim() ? ` für „${i.subject.trim()}“` : "";
  const lines: string[] = [i.salutation.trim() || "Guten Tag,", ""];
  let subject: string;

  if (i.type === "CANCELLATION") {
    subject = `Stornorechnung ${i.number}${i.sourceNumber ? ` zu Rechnung ${i.sourceNumber}` : ""}`;
    lines.push(`anbei sende ich Ihnen die Stornorechnung ${i.number}${i.sourceNumber ? ` zu meiner Rechnung ${i.sourceNumber}` : ""}. Der Rechnungsbetrag von ${formatCurrency(Math.abs(i.gross))} wird damit aufgehoben.`);
  } else if (i.type === "QUOTE") {
    subject = `Angebot ${i.number}${i.companyName ? ` von ${i.companyName}` : ""}`;
    lines.push(`vielen Dank für Ihre Anfrage. Anbei sende ich Ihnen mein Angebot ${i.number}${what} über ${formatCurrency(i.gross)}.`);
    if (i.validUntil) lines.push(`Das Angebot gilt bis zum ${formatDate(i.validUntil)}.`);
  } else {
    subject = `Rechnung ${i.number}${i.companyName ? ` von ${i.companyName}` : ""}`;
    lines.push(`anbei sende ich Ihnen meine Rechnung ${i.number}${what} über ${formatCurrency(i.gross)}.`);
    if (i.open > 0) {
      lines.push("");
      const amount = i.open < i.gross ? `den offenen Betrag von ${formatCurrency(i.open)}` : "den Betrag";
      lines.push(`Bitte überweisen Sie ${amount}${i.dueDate ? ` bis zum ${formatDate(i.dueDate)}` : ""}${i.iban ? " auf folgendes Konto:" : "."}`);
      if (i.iban) {
        lines.push(`IBAN: ${formatIban(i.iban)}`);
        lines.push(`Verwendungszweck: ${i.number}`);
      }
    } else {
      lines.push("Der Betrag ist bereits beglichen, vielen Dank dafür.");
    }
  }

  lines.push("");
  if (i.type !== "QUOTE")
    lines.push(
      i.zugferd
        ? i.withXml
          ? "Die Rechnung liegt als PDF mit eingebetteter elektronischer Rechnung (ZUGFeRD) und zusätzlich als XRechnung (XML) bei."
          : "Die Rechnung liegt als PDF bei. Sie ist zugleich eine elektronische Rechnung (ZUGFeRD) und lässt sich direkt in Ihre Buchhaltung übernehmen."
        : i.withXml
          ? "Die Rechnung liegt als PDF und zusätzlich als elektronische Rechnung (XRechnung, XML) bei."
          : "Die Rechnung liegt als PDF bei.",
    );
  lines.push(`Bei Fragen stehe ich Ihnen gerne zur Verfügung.${i.type === "QUOTE" ? " Ich freue mich auf Ihre Rückmeldung." : ""}`, "", "Mit freundlichen Grüßen", i.senderName);
  if (i.companyName && i.companyName !== i.senderName) lines.push(i.companyName);
  return { subject, body: lines.join("\n") };
}

/** Englisches Anschreiben – gleicher Aufbau, Ich-Form, englische Zahlen- und Datumsformate */
function buildEmailEn(i: EmailInput): { subject: string; body: string } {
  const money = (v: number) => docMoney("EN", v);
  const date = (iso: string) => docDate("EN", iso);
  const what = i.subject.trim() ? ` for “${i.subject.trim()}”` : "";
  const from = i.companyName ? ` from ${i.companyName}` : "";
  const lines: string[] = [i.salutation.trim() || "Dear Sir or Madam,", ""];
  let subject: string;

  if (i.type === "CANCELLATION") {
    subject = `Credit Note ${i.number}${i.sourceNumber ? ` for Invoice ${i.sourceNumber}` : ""}`;
    lines.push(`Please find attached credit note ${i.number}${i.sourceNumber ? ` for my invoice ${i.sourceNumber}` : ""}. The invoice amount of ${money(Math.abs(i.gross))} is hereby cancelled.`);
  } else if (i.type === "QUOTE") {
    subject = `Quote ${i.number}${from}`;
    lines.push(`Thank you for your enquiry. Please find attached my quote ${i.number}${what} amounting to ${money(i.gross)}.`);
    if (i.validUntil) lines.push(`The quote is valid until ${date(i.validUntil)}.`);
  } else {
    subject = `Invoice ${i.number}${from}`;
    lines.push(`Please find attached my invoice ${i.number}${what} amounting to ${money(i.gross)}.`);
    if (i.open > 0) {
      lines.push("");
      const amount = i.open < i.gross ? `the outstanding amount of ${money(i.open)}` : "the amount";
      lines.push(`Please transfer ${amount}${i.dueDate ? ` by ${date(i.dueDate)}` : ""}${i.iban ? " to the following account:" : "."}`);
      if (i.iban) {
        lines.push(`IBAN: ${formatIban(i.iban)}`);
        lines.push(`Reference: ${i.number}`);
      }
    } else {
      lines.push("The amount has already been settled – thank you.");
    }
  }

  lines.push("");
  if (i.type !== "QUOTE")
    lines.push(
      i.zugferd
        ? i.withXml
          ? "The invoice is attached as a PDF with an embedded electronic invoice (ZUGFeRD/Factur-X) and additionally as an XRechnung (XML)."
          : "The invoice is attached as a PDF. It is also an electronic invoice (ZUGFeRD/Factur-X) that your accounting software can import directly."
        : i.withXml
          ? "The invoice is attached as a PDF and additionally as an electronic invoice (XRechnung, XML)."
          : "The invoice is attached as a PDF.",
    );
  lines.push(`If you have any questions, please do not hesitate to contact me.${i.type === "QUOTE" ? " I look forward to hearing from you." : ""}`, "", "Kind regards", i.senderName);
  if (i.companyName && i.companyName !== i.senderName) lines.push(i.companyName);
  return { subject, body: lines.join("\n") };
}
