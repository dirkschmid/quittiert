/** Kategorien des Leistungskatalogs: geteilt von der Verwaltung und der Auswahlliste im Editor. */

export const NO_CATEGORY = "Ohne Kategorie";

/** Gruppen nach Kategorie (A–Z, „Ohne Kategorie“ zuletzt). Hat keine Leistung eine Kategorie, gibt es eine Gruppe „Leistungskatalog“. */
export function groupByCategory<T extends { category?: string | null }>(items: T[]): { name: string; items: T[] }[] {
  if (!items.some((i) => i.category)) return items.length ? [{ name: "Leistungskatalog", items }] : [];
  const map = new Map<string, T[]>();
  for (const i of items) {
    const k = i.category || NO_CATEGORY;
    map.set(k, [...(map.get(k) ?? []), i]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === NO_CATEGORY ? 1 : b === NO_CATEGORY ? -1 : a.localeCompare(b, "de")))
    .map(([name, items]) => ({ name, items }));
}

/**
 * Suche im Katalog (Filter für cmdk): Jedes eingegebene Wort muss in Bezeichnung, Beschreibung oder Kategorie
 * vorkommen. Keine unscharfe Buchstabensuche, die „hosting“ als verstreute Buchstaben in „Workshop … inkl. …“ fände.
 * Treffer am Anfang der Bezeichnung stehen vorn.
 */
export function catalogMatch(value: string, search: string): number {
  const v = value.toLocaleLowerCase("de");
  const words = search.toLocaleLowerCase("de").split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  if (!words.every((w) => v.includes(w))) return 0;
  return v.startsWith(words[0]) ? 1 : v.includes(` ${words[0]}`) ? 0.8 : 0.5;
}
