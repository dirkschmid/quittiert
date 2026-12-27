import { usesFirstPerson } from "@/features/conditions/blocks";
import { enDefaultTexts, type DocLang } from "@/lib/doc-i18n";
import { TEMPLATE_DEFAULTS, type TemplateConfig } from "./types";

type Texts = Pick<TemplateConfig, "quoteIntroText" | "quoteClosingText" | "invoiceIntroText" | "invoiceClosingText" | "quoteIntroTextEn" | "quoteClosingTextEn" | "invoiceIntroTextEn" | "invoiceClosingTextEn">;

/**
 * Einleitung bzw. Schlusstext der Vorlage in der Sprache des Dokuments. Englisch: eigene Fassung der Vorlage, sonst
 * der eingebaute Text in der Ich- oder Wir-Form passend zur Rechtsform. Gilt, solange im Dokument kein eigener Text steht.
 */
export function templateText(t: Partial<Texts>, part: "intro" | "closing", isInvoice: boolean, lang: DocLang, legalForm?: string | null, informal = false): string {
  const key = `${isInvoice ? "invoice" : "quote"}${part === "intro" ? "Intro" : "Closing"}Text` as "quoteIntroText";
  if (lang !== "EN") {
    const text = voiceText(t[key] ?? "", usesFirstPerson(legalForm));
    return informal ? informalText(key as GermanKey, text) : text;
  }
  const own = t[`${key}En` as keyof Texts];
  if (own?.trim()) return own;
  const en = enDefaultTexts(usesFirstPerson(legalForm));
  return en[`${isInvoice ? "invoice" : "quote"}${part === "intro" ? "Intro" : "Closing"}` as keyof typeof en];
}

type GermanKey = "quoteIntroText" | "quoteClosingText" | "invoiceIntroText" | "invoiceClosingText";

/** Deutsche Standardtexte der Vorlage in der Wir-Form, für Firmen mit Rechtsform wie GmbH oder GbR */
export const DE_DEFAULT_TEXTS_WE: Record<GermanKey, string> = {
  quoteIntroText: "gerne unterbreiten wir Ihnen folgendes Angebot:",
  quoteClosingText: "Wir freuen uns auf Ihre Rückmeldung und die Zusammenarbeit.",
  invoiceIntroText: "vielen Dank für Ihren Auftrag. Hiermit berechnen wir Ihnen folgende Leistungen:",
  invoiceClosingText: TEMPLATE_DEFAULTS.invoiceClosingText ?? "",
};

const KEYS: GermanKey[] = ["quoteIntroText", "quoteClosingText", "invoiceIntroText", "invoiceClosingText"];

/** Deutsche Standardtexte per Du: Ich-Form, Wir-Form */
const DE_DEFAULT_TEXTS_DU: Record<GermanKey, [me: string, we: string]> = {
  quoteIntroText: ["gerne mache ich dir folgendes Angebot:", "gerne machen wir dir folgendes Angebot:"],
  quoteClosingText: ["Ich freue mich auf deine Rückmeldung und die Zusammenarbeit.", "Wir freuen uns auf deine Rückmeldung und die Zusammenarbeit."],
  invoiceIntroText: ["vielen Dank für deinen Auftrag. Hiermit berechne ich dir folgende Leistungen:", "vielen Dank für deinen Auftrag. Hiermit berechnen wir dir folgende Leistungen:"],
  invoiceClosingText: Array(2).fill("Bitte überweise den Rechnungsbetrag unter Angabe der Rechnungsnummer bis zum Fälligkeitsdatum auf das unten genannte Konto.") as [string, string],
};

/** Standardtext per Du. Eigene Texte im Layout bleiben, wie sie sind: Die App schreibt nichts um, was du formuliert hast. */
function informalText(key: GermanKey, text: string): string {
  if (text.trim() === TEMPLATE_DEFAULTS[key]) return DE_DEFAULT_TEXTS_DU[key][0];
  if (text.trim() === DE_DEFAULT_TEXTS_WE[key]) return DE_DEFAULT_TEXTS_DU[key][1];
  return text;
}

/**
 * Standardtext in die passende Form bringen: Steht genau der eingebaute Text der anderen Form da, kommt der dieser
 * Form. Eigene Texte bleiben, wie sie sind.
 */
export function voiceText(text: string, firstPerson: boolean): string {
  const trimmed = text.trim();
  for (const k of KEYS) {
    const me = TEMPLATE_DEFAULTS[k] ?? "";
    const [from, to] = firstPerson ? [DE_DEFAULT_TEXTS_WE[k], me] : [me, DE_DEFAULT_TEXTS_WE[k]];
    if (from && from !== to && trimmed === from) return to;
  }
  return text;
}

/** Neue Vorlage: Standardtexte gleich in der Form, die zur Rechtsform passt */
export function voiceTexts<T extends Partial<Record<GermanKey, string | null>>>(data: T, legalForm?: string | null): T {
  const firstPerson = usesFirstPerson(legalForm);
  const out = { ...data };
  for (const k of KEYS) {
    const v = out[k];
    if (typeof v === "string") (out as Record<GermanKey, string | null | undefined>)[k] = voiceText(v, firstPerson);
  }
  return out;
}
