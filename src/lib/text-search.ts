const plain = (s: string) => s.toLocaleLowerCase("de-DE").replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}/gu, "");

/** Alle Wörter der Suche kommen irgendwo vor; Groß- und Kleinschreibung, Umlautpunkte und ß sind egal */
export function matches(query: string, texts: (string | null | undefined)[]): boolean {
  const hay = plain(texts.filter(Boolean).join(" "));
  return plain(query).split(/\s+/).every((w) => hay.includes(w));
}
