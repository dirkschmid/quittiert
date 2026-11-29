import type { DocLang } from "@/lib/doc-i18n";

/** Texte einer Leistung in beiden Sprachen; englisch leer = deutsche Fassung gilt auch im Englischen */
export type CatalogTexts = { title: string; description: string | null; titleEn?: string | null; descriptionEn?: string | null };

/** Bezeichnung und Beschreibung in der Sprache des Dokuments (ohne englische Fassung: deutsch) */
export function catalogText(s: CatalogTexts, lang: DocLang): { title: string; description: string | null } {
  if (lang === "EN" && s.titleEn?.trim()) return { title: s.titleEn, description: s.descriptionEn ?? null };
  return { title: s.title, description: s.description };
}

/** Katalog für ein Dokument: Auswahlliste und eingefügte Positionen in dessen Sprache */
export const localizeCatalog = <T extends CatalogTexts>(services: T[], lang: DocLang): T[] =>
  lang === "DE" ? services : services.map((s) => ({ ...s, ...catalogText(s, lang) }));

const norm = (v: string | null | undefined) => (v ?? "").trim();

/**
 * Sprache gewechselt: Positionen, die unverändert aus dem Katalog stammen (Bezeichnung und Beschreibung wie in der
 * alten Sprache), bekommen die Fassung der neuen Sprache. Angepasste Positionen bleiben, wie sie sind.
 */
export function swapCatalogLanguage<I extends { title: string; description: string }>(items: I[], services: CatalogTexts[], from: DocLang, to: DocLang): I[] {
  if (from === to) return items;
  const withEn = services.filter((s) => s.titleEn?.trim());
  if (!withEn.length) return items;
  let changed = false;
  const out = items.map((it) => {
    const s = withEn.find((c) => {
      const t = catalogText(c, from);
      return norm(t.title) === norm(it.title) && norm(t.description) === norm(it.description);
    });
    if (!s) return it;
    const t = catalogText(s, to);
    changed = true;
    return { ...it, title: t.title, description: t.description ?? "" };
  });
  return changed ? out : items;
}
