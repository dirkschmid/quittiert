import { type DocumentStructure, newPart, newSection, type QuotePart, type QuoteSection, type SectionKind, tempKey, withSectionKind } from "../structure";
import type { DraftItem } from "../types";

/** Gliederung und Positionen zusammen ändern; Kennungen vergibt der DocumentEditor */
export type OnOutline = (structure: DocumentStructure, items: DraftItem[]) => void;

/** Schritte an Teilen und Abschnitten, für Handy und großen Bildschirm dieselben. `add…` nennt die Stelle des Neuen. */
export function outlineActions(structure: DocumentStructure | null, items: DraftItem[], onOutline: OnOutline) {
  const parts = structure?.parts ?? [];
  const setParts = (next: QuotePart[], nextItems = items) => structure && onOutline({ ...structure, parts: next }, nextItems);
  const setPart = (part: number, v: Partial<QuotePart>) => setParts(parts.map((x, i) => (i === part ? { ...x, ...v } : x)));
  return {
    setPart,
    setSection: (part: number, index: number, v: Partial<QuoteSection>) => setPart(part, { sections: parts[part].sections.map((x, i) => (i === index ? { ...x, ...v } : x)) }),
    setKind: (part: number, index: number, kind: SectionKind) => {
      const next = withSectionKind(parts[part].sections[index], items, kind);
      setParts(parts.map((x, i) => (i === part ? { ...x, sections: x.sections.map((s, j) => (j === index ? next.section : s)) } : x)), next.items);
    },
    addSection: (part: number) => {
      setPart(part, { sections: [...parts[part].sections, newSection(tempKey())] });
      return parts[part].sections.length;
    },
    addPart: () => {
      setParts([...parts, { ...newPart(tempKey()), sections: [newSection(tempKey())] }]);
      return parts.length;
    },
    removePart: (part: number) => setParts(parts.filter((_, i) => i !== part)),
    removeSection: (part: number, index: number) => setPart(part, { sections: parts[part].sections.filter((_, i) => i !== index) }),
  };
}

export type OutlineActions = ReturnType<typeof outlineActions>;
