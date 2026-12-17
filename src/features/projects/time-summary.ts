import type { ProjectEntry } from "./detail";

/** Offen heißt: abrechenbar und noch in keiner Rechnung, auch keinem Entwurf */
const isOpen = (e: ProjectEntry) => e.billable && !e.invoice;
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export type MonthGroup = { key: string; entries: ProjectEntry[]; minutes: number; openMinutes: number; openValue: number };

/** Zeiten nach Monat (JJJJ-MM), in der Reihenfolge der Einträge, mit Stunden und dem noch offenen Betrag je Monat */
export function groupByMonth(entries: ProjectEntry[]): MonthGroup[] {
  const map = new Map<string, MonthGroup>();
  for (const e of entries) {
    const key = e.date.slice(0, 7);
    const g = map.get(key) ?? { key, entries: [], minutes: 0, openMinutes: 0, openValue: 0 };
    g.entries.push(e);
    g.minutes += e.minutes;
    if (isOpen(e)) {
      g.openMinutes += e.minutes;
      g.openValue += e.amount;
    }
    map.set(key, g);
  }
  // Erst die Summe runden (die Beträge der Einträge sind ungerundet), sonst laufen Cent-Rundungen auseinander
  return [...map.values()].map((g) => ({ ...g, openValue: r2(g.openValue) }));
}

export type ActivityGroup = { title: string; minutes: number; openValue: number };

/**
 * Stunden nach Tätigkeit: Einträge mit gleicher Beschreibung (ohne Groß- und Kleinschreibung) zusammengefasst, die größten
 * zuerst. Ab `limit` Gruppen landet der Rest in einer Zeile „Weitere“, damit die Übersicht kurz bleibt.
 */
export function groupByActivity(entries: ProjectEntry[], limit = 5): ActivityGroup[] {
  const map = new Map<string, ActivityGroup>();
  for (const e of entries) {
    const title = e.description.trim() || "Ohne Beschreibung";
    const key = title.toLocaleLowerCase("de-DE");
    const g = map.get(key) ?? { title, minutes: 0, openValue: 0 };
    g.minutes += e.minutes;
    if (isOpen(e)) g.openValue += e.amount;
    map.set(key, g);
  }
  const rounded = (g: ActivityGroup) => ({ ...g, openValue: r2(g.openValue) });
  const sorted = [...map.values()].sort((a, b) => b.minutes - a.minutes || a.title.localeCompare(b.title, "de-DE"));
  if (sorted.length <= limit) return sorted.map(rounded);
  const rest = sorted.slice(limit - 1);
  return [
    ...sorted.slice(0, limit - 1).map(rounded),
    rounded({ title: `${rest.length} weitere`, minutes: rest.reduce((s, g) => s + g.minutes, 0), openValue: rest.reduce((s, g) => s + g.openValue, 0) }),
  ];
}
