import type { DocumentStructure, QuotePart } from "../../structure";

/** Teile und Abschnitte ordnen. Kennungen vergibt danach `normalizeOutline`, in Rechnungen bleiben die des Angebots. */

const withParts = (s: DocumentStructure, parts: QuotePart[]): DocumentStructure => ({ ...s, parts });

function place(s: DocumentStructure, key: string) {
  for (const [part, p] of s.parts.entries()) {
    const index = p.sections.findIndex((x) => x.key === key);
    if (index >= 0) return { part, index, section: p.sections[index] };
  }
  return null;
}

function insert(s: DocumentStructure, key: string, part: number, index: number): DocumentStructure {
  const from = place(s, key);
  if (!from || !s.parts[part]) return s;
  const parts = s.parts.map((p) => ({ ...p, sections: p.sections.filter((x) => x.key !== key) }));
  parts[part].sections.splice(index, 0, from.section);
  return withParts(s, parts);
}

/** Abschnitt an die Stelle eines anderen, auch in dessen Teil. Nach unten landet er dahinter, sonst davor. */
export function moveSection(s: DocumentStructure, key: string, target: string): DocumentStructure {
  const from = place(s, key);
  const to = place(s, target);
  if (!from || !to || key === target) return s;
  // Liegt beides im selben Teil, rückt nach dem Herausnehmen alles auf: derselbe Index heißt dann „dahinter“
  return insert(s, key, to.part, to.index);
}

/** Abschnitt ans Ende eines Teils */
export const sectionToPart = (s: DocumentStructure, key: string, part: number) => {
  const from = place(s, key);
  return from && s.parts[part] ? insert(s, key, part, s.parts[part].sections.length) : s;
};

/** Eine Stelle weiter; am Rand in den Nachbarteil */
export function stepSection(s: DocumentStructure, key: string, direction: 1 | -1): DocumentStructure {
  const from = place(s, key);
  if (!from) return s;
  if (s.parts[from.part].sections[from.index + direction]) return insert(s, key, from.part, from.index + direction);
  const part = from.part + direction;
  return s.parts[part] ? insert(s, key, part, direction > 0 ? 0 : s.parts[part].sections.length) : s;
}

export function movePart(s: DocumentStructure, from: number, to: number): DocumentStructure {
  if (from === to || !s.parts[from] || !s.parts[to]) return s;
  const parts = [...s.parts];
  parts.splice(to, 0, parts.splice(from, 1)[0]);
  return withParts(s, parts);
}
