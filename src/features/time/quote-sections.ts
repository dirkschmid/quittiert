import type { ProjectQuote } from "@/features/projects/project-quotes";

/** Ein Abschnitt, auf den Zeit erfasst werden kann. Pauschalen sind wählbar, aber immer intern (kein Satz). */
export type TrackableSection = { quoteId: string; quoteNumber: string | null; key: string; title: string; rate: number | null; flat: boolean };

/** Abschnitte der verbindlichen Angebote eines Projekts, je Angebot in der Reihenfolge der Kennungen (A1, A2, B1 …). */
export function trackableSections(quotes: Pick<ProjectQuote, "id" | "number" | "binding" | "sections" | "flatSections">[]): TrackableSection[] {
  return quotes
    .filter((q) => q.binding)
    .flatMap((q) =>
      [
        ...q.sections.map((s) => ({ quoteId: q.id, quoteNumber: q.number, key: s.key, title: s.title, rate: s.rate, flat: false })),
        ...q.flatSections.map((s) => ({ quoteId: q.id, quoteNumber: q.number, key: s.key, title: s.title, rate: null, flat: true })),
      ].sort((a, b) => a.key.localeCompare(b.key, "de", { numeric: true })),
    );
}
