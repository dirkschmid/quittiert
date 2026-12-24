"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DocumentStructure } from "../../structure";
import { movePart, moveSection, sectionToPart, stepSection } from "./outline-steps";
import { Grip, IconButton } from "./parts";

type Id = { kind: "part"; index: number } | { kind: "section"; key: string };
const idOf = (x: Id) => (x.kind === "part" ? `part-${x.index}` : `section-${x.key}`);

/**
 * Übersicht gegliederter Rechnungen: springt zum Abschnitt und ist der einzige Ort, an dem Teile und Abschnitte
 * ihre Reihenfolge ändern. Im Dokument lägen sie zum Ziehen zu weit auseinander.
 */
export function OutlineNav({
  structure,
  sums,
  active,
  dragging,
  onOutline,
  onJump,
  onAddSection,
  onAddPart,
  onDropItem,
}: {
  structure: DocumentStructure;
  sums: Map<string, number>;
  active: string | null;
  /** Wird gerade eine Position gezogen? Dann ist jeder Abschnitt ein Ziel */
  dragging: boolean;
  onOutline: (s: DocumentStructure) => void;
  onJump: (key: string) => void;
  onAddSection: (part: number) => void;
  onAddPart: () => void;
  onDropItem: (section: string) => void;
}) {
  const [drag, setDrag] = useState<Id | null>(null);
  const [over, setOver] = useState<string | null>(null);
  /** Eintrag mit eingeblendeten Pfeilen */
  const [arrows, setArrows] = useState<string | null>(null);
  const many = { parts: structure.parts.length > 1, sections: structure.parts.flatMap((p) => p.sections).length > 1 };
  const end = () => {
    setDrag(null);
    setOver(null);
  };

  const step = (x: Id, direction: 1 | -1) => {
    if (x.kind === "section") return void onOutline(stepSection(structure, x.key, direction));
    const to = x.index + direction;
    if (!structure.parts[to]) return;
    onOutline(movePart(structure, x.index, to));
    const moved = idOf({ kind: "part", index: to });
    if (arrows === idOf(x)) setArrows(moved);
    return moved;
  };
  const target = (x: Id) => ({
    onDragOver: (e: React.DragEvent) => {
      const ok = dragging ? x.kind === "section" : drag && (drag.kind === "section" || x.kind === "part") && idOf(drag) !== idOf(x);
      if (!ok) return;
      e.preventDefault();
      setOver(idOf(x));
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      if (dragging && x.kind === "section") onDropItem(x.key);
      else if (drag?.kind === "section") onOutline(x.kind === "section" ? moveSection(structure, drag.key, x.key) : sectionToPart(structure, drag.key, x.index));
      else if (drag?.kind === "part" && x.kind === "part") onOutline(movePart(structure, drag.index, x.index));
      setArrows(null);
      end();
    },
  });
  const grip = (x: Id, label: string) => (
    <Grip id={idOf(x)} label={label} onStart={() => setDrag(x)} onEnd={end} onStep={(d) => step(x, d)} onClick={() => setArrows((a) => (a === idOf(x) ? null : idOf(x)))} className="mt-0.5" />
  );
  const mover = (x: Id, label: string) =>
    arrows === idOf(x) && (
      <div role="group" aria-label={`${label} verschieben`} className="flex gap-1.5 py-1 pl-7">
        <IconButton label={`${label} nach oben`} onClick={() => step(x, -1)}>
          <ArrowUp />
        </IconButton>
        <IconButton label={`${label} nach unten`} onClick={() => step(x, 1)}>
          <ArrowDown />
        </IconButton>
        <Button type="button" variant="outline" size="sm" onClick={() => setArrows(null)}>
          Fertig
        </Button>
      </div>
    );
  const mark = (x: Id) => over === idOf(x) && "bg-accent ring-2 ring-ring";

  return (
    <nav aria-label="Gliederung" className="space-y-4">
      {structure.parts.map((part, index) => {
        const id: Id = { kind: "part", index };
        const name = `Teil ${part.key || index + 1}`;
        const named = !!(part.key || part.title);
        return (
          <div key={index}>
            <div data-drag-row {...target(id)} className={cn("flex items-start gap-1 rounded-lg", mark(id))}>
              {many.parts && grip(id, name)}
              <p className="min-w-0 py-1.5 font-heading text-sm font-semibold break-words">{named ? `${part.key} ${part.title}`.trim() : "Abschnitte"}</p>
            </div>
            {mover(id, name)}
            <ul>
              {part.sections.map((section) => {
                const own: Id = { kind: "section", key: section.key };
                const label = `Abschnitt ${section.key}`;
                return (
                  <li key={section.key}>
                    <div data-drag-row {...target(own)} className={cn("flex items-start gap-1 rounded-lg", mark(own))}>
                      {many.sections && grip(own, label)}
                      <button
                        type="button"
                        aria-current={active === section.key || undefined}
                        onClick={() => onJump(section.key)}
                        className="flex min-h-8 min-w-0 flex-1 justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-lime aria-[current]:font-medium aria-[current]:text-lime-foreground"
                      >
                        <span className="min-w-0 break-words">
                          {section.key} {section.title.trim() || "Ohne Titel"}
                        </span>
                        <span className="num shrink-0">{formatCurrency(sums.get(section.key) ?? 0)}</span>
                      </button>
                    </div>
                    {mover(own, label)}
                  </li>
                );
              })}
            </ul>
            <Button type="button" variant="outline" size="sm" className={cn("mt-1.5", many.sections && "ml-7")} onClick={() => onAddSection(index)}>
              <Plus /> Abschnitt{part.key && <span className="sr-only"> in Teil {part.key}</span>}
            </Button>
          </div>
        );
      })}
      <Button type="button" variant="outline" size="sm" onClick={onAddPart}>
        <Plus /> Teil
      </Button>
    </nav>
  );
}
