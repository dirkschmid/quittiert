import { usesFirstPerson } from "@/features/conditions/blocks";
import { enDefaultTexts, type DocLang } from "@/lib/doc-i18n";
import type { TemplateConfig } from "./types";

type Texts = Pick<TemplateConfig, "quoteIntroText" | "quoteClosingText" | "invoiceIntroText" | "invoiceClosingText" | "quoteIntroTextEn" | "quoteClosingTextEn" | "invoiceIntroTextEn" | "invoiceClosingTextEn">;

/**
 * Einleitung bzw. Schlusstext der Vorlage in der Sprache des Dokuments. Englisch: eigene Fassung der Vorlage, sonst
 * der eingebaute Text in der Ich- oder Wir-Form passend zur Rechtsform. Gilt, solange im Dokument kein eigener Text steht.
 */
export function templateText(t: Partial<Texts>, part: "intro" | "closing", isInvoice: boolean, lang: DocLang, legalForm?: string | null): string {
  const key = `${isInvoice ? "invoice" : "quote"}${part === "intro" ? "Intro" : "Closing"}Text` as "quoteIntroText";
  if (lang !== "EN") return t[key] ?? "";
  const own = t[`${key}En` as keyof Texts];
  if (own?.trim()) return own;
  const en = enDefaultTexts(usesFirstPerson(legalForm));
  return en[`${isInvoice ? "invoice" : "quote"}${part === "intro" ? "Intro" : "Closing"}` as keyof typeof en];
}
