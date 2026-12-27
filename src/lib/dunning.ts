import { formatCurrency, formatDate } from "./format";
import { formatIban } from "./validation";

/**
 * Mahnwesen in drei Stufen. Rein und testbar: Beträge, Fristen, Titel und Texte.
 *
 * Rechtlicher Rahmen (Hinweise, keine Rechtsberatung):
 * - Verzug tritt spätestens 30 Tage nach Fälligkeit und Zugang der Rechnung ein, bei Verbrauchern nur,
 *   wenn die Rechnung darauf hinweist (§ 286 Abs. 3 BGB). Eine Mahnung nach Fälligkeit begründet ihn sofort.
 * - Mahngebühren sind nur in Höhe tatsächlicher Kosten durchsetzbar (Porto, Material) – üblich 1–5 €.
 *   Die erste Zahlungserinnerung ist deshalb kostenlos.
 * - Verzugszinsen (§ 288 BGB) und die 40-€-Pauschale bei Unternehmen werden nicht automatisch berechnet.
 */

export type DunningLevel = 1 | 2 | 3;

export const DUNNING_LEVELS: Record<DunningLevel, { title: string; short: string; action: string }> = {
  1: { title: "Zahlungserinnerung", short: "Erinnerung", action: "Zahlungserinnerung erstellen" },
  2: { title: "1. Mahnung", short: "1. Mahnung", action: "1. Mahnung erstellen" },
  3: { title: "2. Mahnung – Letzte Zahlungsaufforderung", short: "2. Mahnung", action: "Letzte Mahnung erstellen" },
};

export type DunningSettings = { feeLevel2: number; feeLevel3: number; days: number };

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Nächste Stufe nach den bisherigen Mahnungen, oder null, wenn alle drei verschickt sind. */
export const nextDunningLevel = (previousLevels: number[]): DunningLevel | null => {
  const last = previousLevels.length ? Math.max(...previousLevels) : 0;
  return last >= 3 ? null : ((last + 1) as DunningLevel);
};

/** Beträge einer Mahnstufe. Gebühren früherer Stufen werden mitgeführt, solange sie offen sind. */
export function dunningAmounts(level: DunningLevel, gross: number, paid: number, settings: DunningSettings, previousFees: number[] = []) {
  const open = r2(Math.max(0, gross - paid));
  const fee = level === 1 ? 0 : level === 2 ? settings.feeLevel2 : settings.feeLevel3;
  const earlierFees = r2(previousFees.reduce((s, f) => s + f, 0));
  return { open, fee: r2(fee), earlierFees, totalDue: r2(open + fee + earlierFees) };
}

export function addDaysIso(isoDate: string, days: number) {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type DunningTextInput = {
  level: DunningLevel;
  invoiceNumber: string;
  invoiceDate: string;
  originalDueDate: string | null;
  gross: number;
  paid: number;
  open: number;
  fee: number;
  earlierFees: number;
  totalDue: number;
  dueDate: string;
  /** Ich-Form (Standard) oder Wir-Form, siehe usesFirstPerson */
  firstPerson?: boolean;
  /** Per Du statt per Sie (Ansprache des Dokuments) */
  informal?: boolean;
};

/** Brieftext unter dem Titel (für PDF und E-Mail). Kundentexte per Sie oder Du, Ich- oder Wir-Form je nach Rechtsform. */
export function dunningLetter(i: DunningTextInput): { intro: string; closing: string } {
  const me = i.firstPerson !== false;
  const du = !!i.informal;
  const pay = du ? "überweise" : "überweisen Sie";
  const crossed = `Sollte sich ${du ? "deine" : "Ihre"} Zahlung mit diesem Schreiben überschnitten haben, ${du ? "betrachte" : "betrachten Sie"} es bitte als gegenstandslos.`;
  const ref = `${me ? "meine" : "unsere"} Rechnung ${i.invoiceNumber} vom ${formatDate(i.invoiceDate)}`;
  const was = i.originalDueDate ? ` war am ${formatDate(i.originalDueDate)} fällig` : " ist fällig";
  const partial = i.paid > 0 ? ` Vielen Dank für ${du ? "deine" : "Ihre"} Teilzahlung über ${formatCurrency(i.paid)}; offen ist noch ${formatCurrency(i.open)}.` : "";
  const until = formatDate(i.dueDate);
  if (i.level === 1)
    return {
      intro: `sicher ist es ${du ? "deiner" : "Ihrer"} Aufmerksamkeit entgangen: ${capitalize(ref)}${was}, und ${me ? "ich konnte" : "wir konnten"} bisher keinen vollständigen Zahlungseingang feststellen.${partial}`,
      closing: `Bitte ${pay} den offenen Betrag bis zum ${until}. ${crossed}`,
    };
  if (i.level === 2)
    return {
      intro: `leider ${me ? "habe ich trotz meiner" : "haben wir trotz unserer"} Zahlungserinnerung noch keinen vollständigen Zahlungseingang für ${ref} erhalten.${partial}`,
      closing: `Bitte ${pay} den Gesamtbetrag einschließlich Mahngebühr bis zum ${until}. ${crossed}`,
    };
  return {
    intro: `trotz Zahlungserinnerung und Mahnung ist ${ref} bis heute nicht vollständig beglichen.${partial}`,
    closing: `${me ? "Ich fordere" : "Wir fordern"} ${du ? "dich" : "Sie"} hiermit letztmalig auf, den Gesamtbetrag bis zum ${until} zu überweisen. Nach Ablauf dieser Frist ${me ? "werde ich" : "werden wir"} die Forderung ohne weitere Ankündigung an ein Inkassounternehmen bzw. zur gerichtlichen Durchsetzung abgeben; die dadurch entstehenden Kosten gehen zu ${du ? "deinen" : "Ihren"} Lasten.`,
  };
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** E-Mail für den manuellen Versand (Proton Mail). */
export function dunningEmail(i: DunningTextInput & { salutation: string; iban: string | null; senderName: string; companyName: string }) {
  const { intro, closing } = dunningLetter(i);
  const title = DUNNING_LEVELS[i.level].title;
  const lines = [i.salutation.trim() || "Guten Tag,", "", intro, ""];
  lines.push(`Offener Rechnungsbetrag: ${formatCurrency(i.open)}`);
  if (i.earlierFees) lines.push(`Mahngebühren aus früheren Schreiben: ${formatCurrency(i.earlierFees)}`);
  if (i.fee) lines.push(`Mahngebühr: ${formatCurrency(i.fee)}`);
  if (i.fee || i.earlierFees) lines.push(`Zu zahlen: ${formatCurrency(i.totalDue)}`);
  lines.push("", closing);
  if (i.iban) lines.push("", `IBAN: ${formatIban(i.iban)}`, `Verwendungszweck: ${i.invoiceNumber}`);
  lines.push("", `Die ${title.split(" –")[0]} liegt als PDF bei.`);
  // Bis zur 1. Mahnung freundlich gesprächsbereit; die letzte Zahlungsaufforderung bleibt bewusst knapp
  if (i.level < 3) lines.push(`Bei Fragen ${i.firstPerson !== false ? "stehe ich" : "stehen wir"} ${i.informal ? "dir" : "Ihnen"} gerne zur Verfügung.`);
  lines.push("", i.informal ? "Viele Grüße" : "Mit freundlichen Grüßen", i.senderName);
  if (i.companyName && i.companyName !== i.senderName) lines.push(i.companyName);
  return { subject: `${title.split(" –")[0]} zu Rechnung ${i.invoiceNumber}`, body: lines.join("\n") };
}
