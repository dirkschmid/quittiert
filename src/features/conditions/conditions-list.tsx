"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConditionBlockPicker } from "./block-picker";
import { conditionLine, fillPlaceholders, parseConditionLine, PLACEHOLDERS, type ConditionBlockData, type PlaceholderValues } from "./blocks";

/**
 * Konditionen als Liste statt Textfeld: Jeder Punkt zeigt Titel und fertigen Text (Platzhalter wie {zahlungsziel}
 * schon ausgefüllt), lässt sich bearbeiten, verschieben und entfernen. Bausteine kommen über „Bausteine“, eigene
 * Punkte über „Eigener Punkt“. Gespeichert wird wie bisher als Zeilen „**Titel:** Text“.
 */
export function ConditionsList({
  id,
  lines,
  onChange,
  blocks,
  lang,
  placeholders,
}: {
  id: string;
  lines: string[];
  onChange: (lines: string[]) => void;
  blocks: (ConditionBlockData & { id: string })[];
  lang: "DE" | "EN";
  placeholders: PlaceholderValues;
}) {
  // Ein leerer Punkt bleibt nur stehen, solange er bearbeitet wird (neuer eigener Punkt); Indizes folgen `lines`
  const [editing, setEditing] = useState<number | null>(null);
  const items = lines.map(parseConditionLine);
  const visible = items.map((it, i) => ({ it, i })).filter(({ it, i }) => it.title || it.text || i === editing);

  const write = (next: { title: string; text: string }[]) => onChange(next.map(conditionLine).filter(Boolean));
  const update = (i: number, patch: Partial<{ title: string; text: string }>) => {
    // Während des Tippens auch leere Punkte stehen lassen (sonst springt die Liste)
    onChange(items.map((it, j) => conditionLine(j === i ? { ...it, ...patch } : it) || (j === i ? " " : "")).filter(Boolean));
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    write(next);
    if (editing === i) setEditing(i + d);
  };
  const remove = (i: number) => {
    write(items.filter((_, j) => j !== i));
    setEditing(null);
  };
  const addOwn = () => {
    const base = lines.filter((l) => l.trim());
    onChange([...base, " "]);
    setEditing(base.length);
  };
  const finish = () => {
    write(items);
    setEditing(null);
  };

  return (
    <div className="space-y-2" id={id}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Konditionen</p>
        <ConditionBlockPicker blocks={blocks} lines={lines} onChange={onChange} lang={lang} />
      </div>

      {visible.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground">
          Noch keine Konditionen. Wähle Bausteine wie Zahlung oder Abnahme oder schreib einen eigenen Punkt.
        </p>
      ) : (
        <ol className="divide-y rounded-lg border">
          {visible.map(({ it, i }, n) => {
            const label = it.title || `Punkt ${n + 1}`;
            return (
              <li key={i} className="px-3 py-2.5">
                {editing === i ? (
                  <div className="space-y-2">
                    <Input
                      value={it.title}
                      onChange={(e) => update(i, { title: e.target.value })}
                      placeholder="Titel, z. B. Zahlung (optional)"
                      aria-label={`Titel von ${label}`}
                      className="h-8 text-sm font-medium"
                    />
                    <Textarea
                      value={it.text}
                      onChange={(e) => update(i, { text: e.target.value })}
                      placeholder="Text der Kondition"
                      aria-label={`Text von ${label}`}
                      rows={2}
                      className="text-sm"
                      autoFocus={!it.text}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        Platzhalter füllt das Dokument: {PLACEHOLDERS.map((p) => `{${p.key}}`).join(", ")}
                      </p>
                      <Button type="button" size="sm" variant="outline" onClick={finish}>
                        <Check /> Fertig
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <button type="button" onClick={() => setEditing(i)} className="min-w-0 flex-1 rounded-sm text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {it.title && <span className="font-medium">{it.title}: </span>}
                      <span className="text-muted-foreground">{fillPlaceholders(it.text, placeholders) || "(ohne Text)"}</span>
                    </button>
                    <div className="flex shrink-0 items-center">
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${label} nach oben`}>
                        <ArrowUp />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`${label} nach unten`}>
                        <ArrowDown />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditing(i)} aria-label={`${label} bearbeiten`}>
                        <Pencil />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(i)} aria-label={`${label} entfernen`}>
                        <X />
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <Button type="button" variant="ghost" size="sm" onClick={addOwn}>
        <Plus /> Eigener Punkt
      </Button>
    </div>
  );
}
