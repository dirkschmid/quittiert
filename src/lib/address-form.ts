import { docTexts, type DocLang } from "./doc-i18n";

/** SIE oder DU. ALT nur bei Dokumenten, die vor der Einführung festgeschrieben wurden: Ihre Anrede ändert sich nicht mehr. */
export type AddressForm = "SIE" | "DU" | "ALT";

export const asAddressForm = (v: string | null | undefined): AddressForm => (v === "DU" || v === "ALT" ? v : "SIE");
/** Ansprache für ein neues Dokument, das aus einem anderen entsteht oder zu einem Kunden gehört */
export const newAddressForm = (v: string | null | undefined): "SIE" | "DU" => (v === "DU" ? "DU" : "SIE");

const NOT_A_PERSON = /abteilung|buchhaltung|einkauf|verkauf|vertrieb|team|büro|geschäftsstelle|geschäftsführung|geschäftsleitung|vorstand|verwaltung|sekretariat|rechnung|kreditoren|empfang|zentrale|leitung|personal|redaktion|service|support|accounting|office|department|finance|invoice|\b(?:familie|eheleute|firma|verein|stiftung|gmbh|ag|kg|ug|gbr|ohg|und|and)\b/i;
const HONORIFIC = /(Frau|Herr|Ms\.?|Mrs\.?|Mr\.?)\s+(?:Dr\.\s+)?(.+)$/;
const TITLES = /^((?:(?:Prof|Dr)\.\s*)+)/;

/** Anrede aus dem Ansprechpartner: „Sehr geehrte Frau Lumen,“, „Guten Tag Maurice Muster,“, per Du „Hallo Maurice,“ */
export function salutationFor(contact: string, lang: DocLang, form: AddressForm): string {
  const T = docTexts(lang);
  const en = lang === "EN";
  const m = contact.match(HONORIFIC);
  const titles = TITLES.exec((m ? m[2] : contact).trim())?.[1].replace(/\s*$/, " ") ?? "";
  const words = (m ? m[2] : contact).trim().replace(TITLES, "").trim().split(/\s+/).filter(Boolean);
  // Ohne „Herr“ oder „Frau“ nur, was sicher ein Name ist: keine Abteilung, keine Ziffern, kein „Nachname, Vorname“
  const isName = !!m || (words.length > 0 && words.length <= 5 && !NOT_A_PERSON.test(contact) && words.every((w) => /^[\p{L}'’.-]+$/u.test(w)) && /^\p{Lu}/u.test(words[0]) && /^\p{Lu}/u.test(words[words.length - 1]));

  if (form === "DU") {
    // „Herr Muster“ und „Herr von Muster“ nennen keinen Vornamen, „Familie Muster“ mehrere Personen
    const first = isName && !NOT_A_PERSON.test(contact) && /^\p{Lu}/u.test(words[0]) && (words.length > 1 || !m) ? words[0] : "";
    return `${en ? "Hello" : "Hallo"}${first ? ` ${first}` : ""},`;
  }
  if (m) return T.dear(/^(Frau|Ms|Mrs)/.test(m[1]) ? "f" : "m", /Dr\./.test(contact) ? "Dr. " : "", words[words.length - 1]);
  if (form === "SIE" && isName && words.length > 1) return `${en ? "Dear" : "Guten Tag"} ${titles}${words.join(" ")},`;
  return T.salutation;
}

type CustomerAddress = { type: string; contactName: string | null; addressForm: string; salutation: string | null };
/**
 * Anrede, die ein Kunde fest ins Dokument mitbringt: seine eigene, bei Privatpersonen die aus dem Namen (sie haben im
 * Dokument keinen Ansprechpartner). Leer = das Dokument leitet sie vom Ansprechpartner ab.
 */
export const customerSalutation = (c: CustomerAddress, lang: DocLang) =>
  c.salutation?.trim() || (c.type === "PERSON" && c.contactName ? salutationFor(c.contactName, lang, newAddressForm(c.addressForm)) : "");
