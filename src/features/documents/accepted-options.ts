import { allSections, type DocumentStructure, type QuoteSection } from "./structure";

/**
 * Beauftragte Optionen eines Angebots. Eine Option steht im Angebot „nur auf Wunsch“ und zählt erst, wenn der Kunde
 * sie beauftragt hat: dann wie ein fester Abschnitt (Budget, Kontingente, Zeit erfassen, Abrechnen, Stand für den
 * Kunden). Gespeichert als Kennungen durch Komma getrennt (`Document.acceptedOptions`). Client-sicher.
 */
export function parseAcceptedOptions(value: string | null | undefined): Set<string> {
  return new Set((value ?? "").split(",").map((k) => k.trim()).filter(Boolean));
}

export const serializeAcceptedOptions = (keys: Iterable<string>) => [...new Set(keys)].sort((a, b) => a.localeCompare(b, "de", { numeric: true })).join(",") || null;

/** Zählt der Abschnitt als beauftragt? Feste Abschnitte immer, Optionen nur, wenn beauftragt. */
export const isOrdered = (section: Pick<QuoteSection, "key" | "option">, accepted: Set<string>) => !section.option || accepted.has(section.key);

/** Alle Optionen des Angebots, auch solche mit laufenden Kosten */
export const optionSections = (structure: DocumentStructure | null | undefined) => (structure ? allSections(structure).map(({ section }) => section).filter((s) => s.option) : []);
