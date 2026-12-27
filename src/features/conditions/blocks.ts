/**
 * Textbausteine für Konditionen: Platzhalter, Zeilenformat „**Titel:** Text“ und der Grundbestand
 * (gleich der Migration 20261122090000_condition_blocks; Rückfall für Tests und YAML ohne Datenbank).
 */

export type ConditionBlockData = { key: string; title: string; text: string; titleEn: string; textEn: string; defaultOn: boolean };

export const DEFAULT_CONDITION_BLOCKS: ConditionBlockData[] = [
  { key: "zahlung", title: "Zahlung", text: "Zahlbar innerhalb von {zahlungsziel} Tagen nach Rechnungsdatum ohne Abzug.", titleEn: "Payment", textEn: "Payable within {zahlungsziel} days of the invoice date without deduction.", defaultOn: true },
  { key: "abrechnung_aufwand", title: "Abrechnung nach Aufwand", text: "Abgerechnet wird der tatsächliche Aufwand in Viertelstunden mit Tätigkeitsnachweis. Zeichnet sich ab, dass ein Kontingent nicht ausreicht, melde ich mich, bevor es überschritten wird.", titleEn: "Time and materials", textEn: "Work is billed by the actual time spent, in quarter hours, with a record of activities. If an allowance looks insufficient, I will let you know before it is exceeded.", defaultOn: false },
  { key: "teilabrechnung", title: "Teilabrechnung", text: "Bei Projekten über mehrere Monate rechne ich monatlich den erbrachten Aufwand bzw. die abgeschlossenen Abschnitte ab.", titleEn: "Interim billing", textEn: "For projects spanning several months, I invoice the work done or the completed sections monthly.", defaultOn: false },
  { key: "mitwirkung", title: "Mitwirkung", text: "Inhalte, Zugänge und Freigaben stellen Sie rechtzeitig bereit. Verzögerungen dadurch verschieben die vereinbarten Termine entsprechend.", titleEn: "Cooperation", textEn: "You provide content, access and approvals in good time. Any resulting delays postpone the agreed dates accordingly.", defaultOn: true },
  { key: "termine", title: "Termine", text: "Termine gelten ab vollständiger Bereitstellung der benötigten Unterlagen. Mehraufwand durch Verzögerungen auf Ihrer Seite rechne ich nach Aufwand ab.", titleEn: "Schedule", textEn: "Dates apply from the complete provision of the required documents. Additional effort caused by delays on your side is billed by time spent.", defaultOn: false },
  { key: "aenderungen", title: "Änderungen", text: "Änderungswünsche nach Freigabe oder außerhalb des beschriebenen Umfangs rechne ich nach Absprache zum Stundensatz von {stundensatz} netto ab.", titleEn: "Changes", textEn: "Change requests after approval or beyond the described scope are billed by agreement at the hourly rate of {stundensatz} net.", defaultOn: true },
  { key: "abnahme", title: "Abnahme", text: "Nach Fertigstellung prüfen Sie die Leistung innerhalb von 14 Tagen. Melden Sie in dieser Zeit keine wesentlichen Mängel, gilt die Leistung als abgenommen, spätestens mit ihrer produktiven Nutzung.", titleEn: "Acceptance", textEn: "After completion, you review the work within 14 days. If you report no material defects during this period, the work is deemed accepted, at the latest when it is put into productive use.", defaultOn: false },
  { key: "richtwerte", title: "Richtwerte", text: "Als Richtwert gekennzeichnete Beträge sind Schätzungen. Verbindlich werden sie zum jeweils genannten Zeitpunkt; größere Abweichungen kündige ich vorher an.", titleEn: "Estimates", textEn: "Amounts marked as estimates are approximations. They become binding at the stated point in time; I will announce larger deviations in advance.", defaultOn: false },
  { key: "nebenkosten", title: "Nebenkosten", text: "Reisekosten, Unterkunft und Fremdleistungen (z. B. Lizenzen, Hosting) sind nicht enthalten und werden nach Beleg bzw. Absprache berechnet.", titleEn: "Expenses", textEn: "Travel, accommodation and third-party services (e.g. licences, hosting) are not included and are charged at cost or as agreed.", defaultOn: false },
  { key: "nutzungsrechte", title: "Nutzungsrechte", text: "Mit vollständiger Bezahlung erhalten Sie die einfachen, zeitlich unbegrenzten Nutzungsrechte für den vereinbarten Zweck.", titleEn: "Rights of use", textEn: "Upon full payment, you receive the simple, unlimited-in-time rights of use for the agreed purpose.", defaultOn: false },
  { key: "haftung", title: "Haftung", text: "Ich hafte unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper oder Gesundheit. Bei leichter Fahrlässigkeit hafte ich nur für die Verletzung wesentlicher Vertragspflichten, begrenzt auf den vorhersehbaren, vertragstypischen Schaden.", titleEn: "Liability", textEn: "I am liable without limitation for intent and gross negligence and for injury to life, body or health. In cases of slight negligence, I am only liable for breaches of essential contractual obligations, limited to the foreseeable damage typical for this type of contract.", defaultOn: false },
  { key: "absage", title: "Absage von Einsätzen", text: "Bei Absage eines Einsatztags weniger als 14 Tage vorher berechne ich 50 %, weniger als 3 Tage vorher 100 % des Tagessatzes.", titleEn: "Cancellation of on-site days", textEn: "If an on-site day is cancelled less than 14 days in advance, I charge 50 %, less than 3 days in advance 100 % of the daily rate.", defaultOn: false },
  { key: "gueltigkeit", title: "Gültigkeit", text: "Dieses Angebot gilt bis {gueltig_bis}.", titleEn: "Validity", textEn: "This quote is valid until {gueltig_bis}.", defaultOn: false },
  { key: "vertrag", title: "Vertrag", text: "Die Zusammenarbeit wird in einem Dienstleistungsvertrag mit klarer Leistungsbeschreibung geregelt. Ich arbeite mit eigenen Arbeitsmitteln und teile mir die Zeit frei ein.", titleEn: "Contract", textEn: "Our cooperation is governed by a service agreement with a clear description of services. I work with my own equipment and organise my time independently.", defaultOn: false },
  { key: "datenschutz", title: "Datenschutz", text: "Für den Zugriff auf personenbezogene Daten wird eine Vereinbarung zur Auftragsverarbeitung geschlossen.", titleEn: "Data protection", textEn: "Access to personal data requires a data processing agreement.", defaultOn: false },
];

/**
 * Ich- oder Wir-Form: Wer allein ist (Einzelunternehmen, Freiberufler, eingetragener Kaufmann „e. K.“) schreibt „ich“,
 * Firmen (GmbH, UG, GbR …) „wir“. Ohne Rechtsform gilt die Ich-Form. Dieselbe Regel gilt für Konditionen, Vorlagentexte,
 * E-Mails, Mahnungen, Nachfass-Text, Storno und den YAML-Import.
 */
export const usesFirstPerson = (legalForm?: string | null) =>
  !legalForm?.trim() || /einzel|freiberuf|freelanc|selbst|kauf(mann|frau)|inhaber|^\s*e\.?\s?k(fm|fr)?\.?\s*$/i.test(legalForm);

/** Grundbestand in der Wir-Form (nur die Bausteine, die „ich“ enthalten) */
export const WE_FORM: Record<string, { text: string; textEn: string }> = {
  abrechnung_aufwand: {
    text: "Abgerechnet wird der tatsächliche Aufwand in Viertelstunden mit Tätigkeitsnachweis. Zeichnet sich ab, dass ein Kontingent nicht ausreicht, melden wir uns, bevor es überschritten wird.",
    textEn: "Work is billed by the actual time spent, in quarter hours, with a record of activities. If an allowance looks insufficient, we will let you know before it is exceeded.",
  },
  teilabrechnung: {
    text: "Bei Projekten über mehrere Monate rechnen wir monatlich den erbrachten Aufwand bzw. die abgeschlossenen Abschnitte ab.",
    textEn: "For projects spanning several months, we invoice the work done or the completed sections monthly.",
  },
  termine: {
    text: "Termine gelten ab vollständiger Bereitstellung der benötigten Unterlagen. Mehraufwand durch Verzögerungen auf Ihrer Seite rechnen wir nach Aufwand ab.",
    textEn: "Dates apply from the complete provision of the required documents. Additional effort caused by delays on your side is billed by time spent.",
  },
  aenderungen: {
    text: "Änderungswünsche nach Freigabe oder außerhalb des beschriebenen Umfangs rechnen wir nach Absprache zum Stundensatz von {stundensatz} netto ab.",
    textEn: "Change requests after approval or beyond the described scope are billed by agreement at the hourly rate of {stundensatz} net.",
  },
  richtwerte: {
    text: "Als Richtwert gekennzeichnete Beträge sind Schätzungen. Verbindlich werden sie zum jeweils genannten Zeitpunkt; größere Abweichungen kündigen wir vorher an.",
    textEn: "Amounts marked as estimates are approximations. They become binding at the stated point in time; we will announce larger deviations in advance.",
  },
  haftung: {
    text: "Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper oder Gesundheit. Bei leichter Fahrlässigkeit haften wir nur für die Verletzung wesentlicher Vertragspflichten, begrenzt auf den vorhersehbaren, vertragstypischen Schaden.",
    textEn: "We are liable without limitation for intent and gross negligence and for injury to life, body or health. In cases of slight negligence, we are only liable for breaches of essential contractual obligations, limited to the foreseeable damage typical for this type of contract.",
  },
  absage: {
    text: "Bei Absage eines Einsatztags weniger als 14 Tage vorher berechnen wir 50 %, weniger als 3 Tage vorher 100 % des Tagessatzes.",
    textEn: "If an on-site day is cancelled less than 14 days in advance, we charge 50 %, less than 3 days in advance 100 % of the daily rate.",
  },
  vertrag: {
    text: "Die Zusammenarbeit wird in einem Dienstleistungsvertrag mit klarer Leistungsbeschreibung geregelt. Wir arbeiten mit eigenen Arbeitsmitteln und teilen uns die Zeit frei ein.",
    textEn: "Our cooperation is governed by a service agreement with a clear description of services. We work with our own equipment and organise our time independently.",
  },
};

/**
 * Welche Bausteine wechseln die Form? Nur unveränderte Bausteine des Grundbestands (Text gleich der anderen Form);
 * was du selbst geschrieben oder angepasst hast, bleibt, wie es ist. Deutsch und Englisch werden getrennt geprüft.
 */
export function blockVoiceUpdates(rows: { id: string; key: string; text: string; textEn: string }[], firstPerson: boolean) {
  const out: { id: string; text: string; textEn: string }[] = [];
  for (const r of rows) {
    const we = WE_FORM[r.key];
    const me = DEFAULT_CONDITION_BLOCKS.find((b) => b.key === r.key);
    if (!we || !me) continue;
    const [from, to] = firstPerson ? [we, me] : [me, we];
    const text = r.text.trim() === from.text ? to.text : r.text;
    const textEn = r.textEn.trim() === from.textEn ? to.textEn : r.textEn;
    if (text !== r.text || textEn !== r.textEn) out.push({ id: r.id, text, textEn });
  }
  return out;
}

/** Platzhalter, die das Dokument beim Anzeigen füllt */
export const PLACEHOLDERS = [
  { key: "zahlungsziel", label: "Zahlungsziel in Tagen" },
  { key: "stundensatz", label: "Stundensatz aus den Einstellungen" },
  { key: "tagessatz", label: "Tagessatz aus den Einstellungen" },
  { key: "gueltig_bis", label: "Gültig bis (Angebot)" },
] as const;

export type PlaceholderValues = Partial<Record<(typeof PLACEHOLDERS)[number]["key"], string>>;

/** {zahlungsziel} usw. ersetzen; unbekannte oder leere Platzhalter bleiben stehen, damit sie auffallen */
export const fillPlaceholders = (text: string, values: PlaceholderValues) =>
  text.replace(/\{([a-z_]+)\}/g, (all, key: string) => values[key as keyof PlaceholderValues] || all);

/** Zeile „**Titel:** Text“ in Titel und Text zerlegen (ohne Titel: nur Text) */
export function parseConditionLine(line: string): { title: string; text: string } {
  const m = /^\*\*(.+?):\*\*\s*([\s\S]*)$/.exec(line.trim());
  return m ? { title: m[1].trim(), text: m[2].trim() } : { title: "", text: line.trim() };
}

/** Titel und Text wieder als Zeile; ohne Titel nur der Text */
export function conditionLine({ title, text }: { title: string; text: string }) {
  const t = title.trim().replace(/:+$/, "");
  const body = text.trim().replace(/\s*\n\s*/g, " ");
  return t ? `**${t}:** ${body}`.trim() : body;
}

/** Baustein als Zeile der Konditionen */
export const blockLine = (b: Pick<ConditionBlockData, "title" | "text">) => `**${b.title.trim()}:** ${b.text.trim()}`;

type Lang = "DE" | "EN";
type Bilingual = Pick<ConditionBlockData, "title" | "text"> & Partial<Pick<ConditionBlockData, "titleEn" | "textEn">>;
/** Hat der Baustein eine englische Fassung? */
export const hasEnglish = (b: Bilingual) => !!b.titleEn?.trim() && !!b.textEn?.trim();
/** Zeile in der Sprache des Dokuments; ohne englische Fassung die deutsche */
export const blockLineFor = (b: Bilingual, lang: Lang) => (lang === "EN" && hasEnglish(b) ? blockLine({ title: b.titleEn!, text: b.textEn! }) : blockLine(b));

/** Steht der Baustein schon in den Konditionen? (erkannt am Titel in einer der beiden Sprachen, der Text darf angepasst sein) */
export const hasBlock = (lines: string[], b: Pick<ConditionBlockData, "title"> & Partial<Pick<ConditionBlockData, "titleEn">>) => {
  const heads = [b.title, b.titleEn].filter((t): t is string => !!t?.trim()).map((t) => `**${t.trim()}:**`);
  return lines.some((l) => heads.some((h) => l.trim().startsWith(h)));
};

/**
 * Sprache gewechselt: unveränderte Bausteine in die neue Sprache tauschen. Angepasste Zeilen und eigene Punkte
 * bleiben, wie sie sind (die App übersetzt keine freien Texte).
 */
export function swapBlockLanguage(lines: string[], blocks: Bilingual[], lang: Lang): string[] {
  return lines.map((line) => {
    const t = addressLine(line, false).trim();
    const b = blocks.find((x) => hasEnglish(x) && (addressLine(blockLine(x), false) === t || blockLine({ title: x.titleEn!, text: x.textEn! }) === t));
    return b ? blockLineFor(b, lang) : line;
  });
}

/** Wo der Grundbestand den Kunden anspricht: per Sie, per Du */
const FORMS: [sie: string, du: string][] = [
  ["stellen Sie rechtzeitig bereit", "stellst du rechtzeitig bereit"],
  ["auf Ihrer Seite", "auf deiner Seite"],
  ["prüfen Sie die Leistung", "prüfst du die Leistung"],
  ["Melden Sie in dieser Zeit", "Meldest du in dieser Zeit"],
  ["erhalten Sie die einfachen", "erhältst du die einfachen"],
];
const SIE_DU: [sie: string, du: string][] = [...DEFAULT_CONDITION_BLOCKS.map((b) => b.text), ...Object.values(WE_FORM).map((b) => b.text)]
  .map((t): [string, string] => [t, FORMS.reduce((x, [sie, du]) => x.replace(sie, du), t)])
  .filter(([sie, du]) => sie !== du);

/** Text eines unveränderten Bausteins per Sie oder Du; alles andere bleibt, wie es ist */
export function addressText(text: string, informal: boolean): string {
  const pair = SIE_DU.find((p) => p.includes(text.trim()));
  return pair ? pair[informal ? 1 : 0] : text;
}
/** Dasselbe für eine Zeile „**Titel:** Text“ */
export function addressLine(line: string, informal: boolean): string {
  const { title, text } = parseConditionLine(line);
  const next = addressText(text, informal);
  return next === text ? line : conditionLine({ title, text: next });
}

/** Kürzel aus dem Titel: klein, ohne Umlaute und Sonderzeichen („Änderungen“ → „aenderungen“) */
export const keyFromTitle = (title: string) =>
  title
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
