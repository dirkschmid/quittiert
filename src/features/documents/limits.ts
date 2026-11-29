import { LIMITS } from "./schema";

/**
 * Texte, die länger sind, als ein Dokument erlaubt, mit dem Namen der Position statt „items: Maximal … Zeichen“.
 * Läuft in Vorschau und Import des YAML, damit der Fehler schon vor dem Anlegen verständlich sichtbar ist.
 */
export function tooLongMessage(q: { subject: string; introText: string; closingText: string; items: { title: string; description: string }[] }): string | null {
  const n = (v: number) => v.toLocaleString("de-DE");
  const problems: string[] = [];
  const check = (label: string, value: string, max: number, tip = "") => {
    if (value.length > max) problems.push(`${label} hat ${n(value.length)} Zeichen, erlaubt sind ${n(max)}${tip}`);
  };
  check("Der Betreff", q.subject, LIMITS.subject);
  check("Die Einleitung", q.introText, LIMITS.text);
  check("Der Schlusstext", q.closingText, LIMITS.text);
  for (const it of q.items) {
    const name = `„${it.title.length > 60 ? `${it.title.slice(0, 60)}…` : it.title}“`;
    check(`Der Titel von ${name}`, it.title, LIMITS.itemTitle);
    check(`Die Leistungsbeschreibung von ${name}`, it.description, LIMITS.itemDescription, ". Am besten auf zwei Abschnitte aufteilen");
  }
  return problems.length ? `Zu lang für ein Dokument. ${problems.join(". ")}.` : null;
}
