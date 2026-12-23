"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, List, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/disclosure";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { CalcLine } from "@/lib/calc";
import { newPart, newSection, SECTION_KINDS, SECTION_MODES, sectionKind, tempKey, withSectionKind, type DocumentStructure, type QuotePart, type QuoteSection, type SectionKind } from "../structure";
import { newItem, type DraftItem } from "../types";
import type { CatalogService } from "./catalog-picker";
import { ItemsTable } from "./items-table";
import { LinesField } from "./lines-field";

const CYCLES = [
  { value: "MONTH", label: "monatlich" },
  { value: "YEAR", label: "jährlich" },
] as const;
const INTERVALS = [
  { value: "", label: "wie der Betrag" },
  { value: "MONTH", label: "monatlich" },
  { value: "QUARTER", label: "quartalsweise" },
  { value: "YEAR", label: "jährlich" },
] as const;

const moveIn = <T,>(list: T[], from: number, to: number) => {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};

/** Deutsche Zahl → Zahl; leer oder ungültig → null */
const parseAmount = (v: string) => {
  const s = v.replace(/\s|€/g, "");
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  return Number.isFinite(n) && n > 0 ? n : null;
};

type TableProps = { smallBusiness: boolean; services: CatalogService[]; reverseCharge: boolean };

/**
 * Gegliederte Angebote (und daraus erstellte Rechnungen): Teile mit Abschnitten, die Positionen stehen in ihrem
 * Abschnitt. Kennungen vergibt der Editor im Angebot aus der Reihenfolge, Rechnungen behalten die des Angebots
 * (siehe `normalizeOutline`). Die Art eines Abschnitts
 * (fest, Richtwert, Option, laufend) ist eine Wahl. Seltenes liegt unter „Details“ und „Darstellung“.
 */
export function OutlineEditor({
  structure,
  items,
  lines,
  onChange,
  isQuote,
  table,
}: {
  structure: DocumentStructure;
  items: DraftItem[];
  lines: CalcLine[];
  /** Gliederung und Positionen gemeinsam ändern; der Editor ordnet und benennt danach neu */
  onChange: (structure: DocumentStructure, items: DraftItem[]) => void;
  isQuote: boolean;
  table: TableProps;
}) {
  const indexed = items.map((it, i) => ({ it, i }));
  const sections = structure.parts.flatMap((p) => p.sections);
  const targets = sections.map((s) => ({ key: s.key, title: s.title }));
  const used = new Set(items.map((it) => it.section).filter(Boolean));

  const setParts = (parts: QuotePart[], nextItems = items) => onChange({ ...structure, parts }, nextItems);
  /** Zurück zur einfachen Positionsliste: Teile und Abschnitte weg, Positionen bleiben (Konditionen usw. auch) */
  const dissolve = () => onChange({ ...structure, parts: [] }, items.map((it) => ({ ...it, section: "" })));
  const hasExtras = sections.some((s) => s.option || s.cycle);
  const setPart = (pi: number, patch: Partial<QuotePart>) => setParts(structure.parts.map((p, i) => (i === pi ? { ...p, ...patch } : p)));
  const setSection = (pi: number, si: number, patch: Partial<QuoteSection>) =>
    setPart(pi, { sections: structure.parts[pi].sections.map((s, i) => (i === si ? { ...s, ...patch } : s)) });
  // Neue Teile und Abschnitte bekommen vorläufige Kennungen; normalizeOutline vergibt danach die endgültigen
  const addPart = () => setParts([...structure.parts, { ...newPart(tempKey()), sections: [newSection(tempKey())] }]);
  const addSection = (pi: number) => setPart(pi, { sections: [...structure.parts[pi].sections, newSection(tempKey())] });
  const setKind = (pi: number, si: number, kind: SectionKind) => {
    const r = withSectionKind(structure.parts[pi].sections[si], items, kind);
    setParts(
      structure.parts.map((p, i) => (i === pi ? { ...p, sections: p.sections.map((s, j) => (j === si ? r.section : s)) } : p)),
      r.items,
    );
  };

  /** Teilmenge der Positionen eines Abschnitts ersetzen ("" = ohne Abschnitt) */
  const replaceSubset = (key: string, subset: DraftItem[]) => onChange(structure, [...items.filter((it) => it.section !== key), ...subset]);
  /** In einen anderen Abschnitt: dessen Art gilt (zählt zur Summe oder nicht), Spannen nur bei Richtwert */
  const move = (from: DraftItem, target: string) => {
    const sec = sections.find((s) => s.key === target);
    const kind = sec ? sectionKind(sec) : null;
    onChange(
      structure,
      items.map((it) =>
        it.key === from.key ? { ...it, section: target, estimate: kind ? kind !== "fest" : it.estimate, quantityMax: kind && kind !== "richtwert" ? "" : it.quantityMax } : it,
      ),
    );
  };

  const tableFor = (key: string, opts: { allowRange: boolean; allowEstimates: boolean; excluded?: boolean }) => {
    const subset = indexed.filter((x) => x.it.section === key);
    return (
      <ItemsTable
        items={subset.map((x) => x.it)}
        lines={subset.map((x) => lines[x.i])}
        onChange={(next) => replaceSubset(key, next)}
        smallBusiness={table.smallBusiness}
        services={table.services}
        reverseCharge={table.reverseCharge}
        section={key || undefined}
        sections={targets}
        allowEstimates={opts.allowEstimates}
        allowRange={opts.allowRange}
        indexOf={(local) => subset[local]?.i ?? local}
        onMove={(local, target) => move(subset[local].it, target)}
        newItemEstimate={!!opts.excluded}
      />
    );
  };

  const free = items.some((it) => !it.section);
  /** Rechnung: Zusätzliches, das nicht im Angebot steht (Fahrtkosten, Auslagen), zählt so bei keinem Abschnitt mit */
  const rootRef = useRef<HTMLDivElement>(null);
  const addFree = () => {
    const item = newItem(table.smallBusiness || table.reverseCharge ? "0" : "19");
    onChange(structure, [table.reverseCharge ? { ...item, taxCategory: "AE" } : item, ...items]);
    // Die neue Position steht als erste im Dokument: Fokus auf ihre Bezeichnung
    requestAnimationFrame(() => rootRef.current?.querySelector<HTMLInputElement>("input[data-title]")?.focus());
  };

  return (
    <div ref={rootRef} className="space-y-8" data-section="structure">
      {!isQuote && !free && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="outline" size="sm" onClick={addFree}>
            <Plus /> Position ohne Abschnitt
          </Button>
          <p className="text-xs text-muted-foreground">Für Zusätzliches, das nicht im Angebot steht, z. B. Fahrtkosten.</p>
        </div>
      )}
      {free && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Ohne Abschnitt</p>
          {tableFor("", { allowRange: isQuote, allowEstimates: isQuote })}
        </div>
      )}

      {structure.parts.map((part, pi) => (
        <section key={pi} className="space-y-4" aria-label={`Teil ${part.key || pi + 1}`}>
          {/* Ein einzelner Teil ohne Kennung (nur Abschnitte) hat keine eigene Überschrift */}
          {(part.key || structure.parts.length > 1) && (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge className="num shrink-0">{part.key}</Badge>
                <Input
                  value={part.title}
                  onChange={(e) => setPart(pi, { title: e.target.value })}
                  placeholder="Titel des Teils, z. B. Jahrestagung 2027"
                  className="h-9 font-medium"
                  aria-label={`Titel von Teil ${part.key}`}
                />
                <ItemMenu
                  label={`Teil ${part.key}`}
                  onUp={pi > 0 ? () => setParts(moveIn(structure.parts, pi, pi - 1)) : undefined}
                  onDown={pi < structure.parts.length - 1 ? () => setParts(moveIn(structure.parts, pi, pi + 1)) : undefined}
                  onRemove={() => setParts(structure.parts.filter((_, i) => i !== pi))}
                  removeBlocked={part.sections.some((s) => used.has(s.key)) ? "Enthält Abschnitte mit Positionen" : undefined}
                />
              </div>
              <Disclosure
                variant="plain"
                title="Übersicht und Beschreibung"
                summary={[part.summary, part.period].filter(Boolean).join(" · ") || "Kurzbeschreibung für die Übersicht, Zeitraum"}
                className="border-t-0"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  <Input value={part.summary} onChange={(e) => setPart(pi, { summary: e.target.value })} placeholder="Kurzbeschreibung für die Übersicht" className="h-9" aria-label="Kurzbeschreibung des Teils" />
                  <Input value={part.period} onChange={(e) => setPart(pi, { period: e.target.value })} placeholder="Zeitraum, z. B. Okt. 2026 bis Jan. 2027" className="h-9" aria-label="Zeitraum des Teils" />
                  <Textarea rows={2} value={part.description} onChange={(e) => setPart(pi, { description: e.target.value })} placeholder="Beschreibung des Teils (optional)" className="text-sm sm:col-span-2" aria-label="Beschreibung des Teils" />
                </div>
              </Disclosure>
            </div>
          )}

          {part.sections.map((sec, si) => (
            <SectionBlock
              key={si}
              section={sec}
              isQuote={isQuote}
              itemCount={indexed.filter((x) => x.it.section === sec.key).length}
              singleFlat={(() => {
                const own = items.filter((it) => it.section === sec.key);
                return own.length === 1 && own[0].unitCode === "LS";
              })()}
              onChange={(patch) => setSection(pi, si, patch)}
              onKind={(kind) => setKind(pi, si, kind)}
              onUp={si > 0 ? () => setPart(pi, { sections: moveIn(part.sections, si, si - 1) }) : undefined}
              onDown={si < part.sections.length - 1 ? () => setPart(pi, { sections: moveIn(part.sections, si, si + 1) }) : undefined}
              onRemove={() => setPart(pi, { sections: part.sections.filter((_, i) => i !== si) })}
              removeBlocked={used.has(sec.key) ? "Erst die Positionen löschen oder verschieben" : undefined}
            >
              {tableFor(sec.key, { allowRange: sectionKind(sec) === "richtwert", allowEstimates: false, excluded: isQuote && sectionKind(sec) !== "fest" })}
            </SectionBlock>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => addSection(pi)}>
            <Plus /> Abschnitt{part.key ? ` in ${part.key}` : ""}
          </Button>
        </section>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        <Button type="button" variant="ghost" size="sm" onClick={addPart}>
          <Plus /> Teil hinzufügen
        </Button>
        {isQuote && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
                <List /> Gliederung auflösen
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Gliederung auflösen?</AlertDialogTitle>
                <AlertDialogDescription>
                  Das Angebot wird wieder eine einfache Liste von Positionen. Alle Positionen bleiben erhalten; Titel, Beschreibungen und Ergebnisse der Teile und Abschnitte entfallen.
                  {hasExtras && " Positionen aus Optionen und laufenden Kosten zählen danach zur Angebotssumme."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                <AlertDialogAction onClick={dissolve}>Gliederung auflösen</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
}

function SectionBlock({
  section: sec,
  isQuote,
  itemCount,
  singleFlat,
  onChange,
  onKind,
  onUp,
  onDown,
  onRemove,
  removeBlocked,
  children,
}: {
  section: QuoteSection;
  isQuote: boolean;
  itemCount: number;
  /** Genau eine Pauschal-Position: dann gibt es „Betrag bis“ für den Richtwert */
  singleFlat: boolean;
  onChange: (patch: Partial<QuoteSection>) => void;
  onKind: (kind: SectionKind) => void;
  onUp?: () => void;
  onDown?: () => void;
  onRemove: () => void;
  removeBlocked?: string;
  children: React.ReactNode;
}) {
  const kind = sectionKind(sec);
  const note = SECTION_KINDS.find((k) => k.value === kind)?.note;
  const [maxText, setMaxText] = useState<string | null>(null);
  const details = [sec.period, sec.billing && `Abrechnung: ${sec.billing}`, sec.result && "Ergebnis", sec.notes.length > 0 && `${sec.notes.length} ${sec.notes.length === 1 ? "Hinweis" : "Hinweise"}`].filter(Boolean).join(" · ");
  const look = [sec.mode && SECTION_MODES.find((m) => m.value === sec.mode)?.label, sec.sumLabel && `Summe „${sec.sumLabel}“`, sec.costTitle && `Übersicht „${sec.costTitle}“`].filter(Boolean).join(" · ");
  const recurring = kind === "recurring" || (kind === "option" && !!sec.cycle);

  return (
    <div className="rounded-lg border" data-section-key={sec.key}>
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-3 py-2">
        <Badge variant="outline" className="num shrink-0 bg-background">
          {sec.key}
        </Badge>
        <Input
          value={sec.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Titel des Abschnitts"
          className="h-8 min-w-40 flex-1 font-medium"
          aria-label={`Titel von Abschnitt ${sec.key}`}
        />
        {isQuote && (
          <Select value={kind} onValueChange={(v) => onKind(v as SectionKind)}>
            <SelectTrigger className="h-8 w-32" aria-label={`Art von Abschnitt ${sec.key}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SECTION_KINDS.map((k) => (
                <SelectItem key={k.value} value={k.value}>
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <ItemMenu label={`Abschnitt ${sec.key}`} onUp={onUp} onDown={onDown} onRemove={onRemove} removeBlocked={removeBlocked} />
      </div>

      <div className="space-y-4 p-2 sm:p-3">
        {isQuote && kind !== "fest" && (
          <div className="grid grid-cols-1 gap-3 rounded-md bg-muted/30 p-2 sm:grid-cols-2 sm:p-3">
            <p className="text-xs text-muted-foreground sm:col-span-2">{note}</p>
            {(kind === "richtwert" || kind === "option") && (
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor={`cond-${sec.key}`}>{kind === "richtwert" ? "Wovon hängt der Betrag ab?" : "Wann kommt die Option infrage?"}</FieldLabel>
                <Input
                  id={`cond-${sec.key}`}
                  value={sec.condition}
                  onChange={(e) => onChange({ condition: e.target.value })}
                  placeholder={kind === "richtwert" ? "z. B. Verbindlich nach Abschluss des Konzepts" : "z. B. Auf Wunsch nach dem Livegang"}
                  className="h-9"
                />
                <FieldDescription className="text-xs">Steht kursiv unter dem Abschnitt.</FieldDescription>
              </Field>
            )}
            {kind === "richtwert" && singleFlat && (
              <Field>
                <FieldLabel htmlFor={`max-${sec.key}`}>Pauschale bis</FieldLabel>
                <Input
                  id={`max-${sec.key}`}
                  value={maxText ?? (sec.amountMax ? sec.amountMax.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "")}
                  inputMode="decimal"
                  onChange={(e) => setMaxText(e.target.value)}
                  onBlur={(e) => {
                    onChange({ amountMax: parseAmount(e.target.value) });
                    setMaxText(null);
                  }}
                  placeholder="Obergrenze in Euro"
                  className="num h-9 text-right"
                />
                <FieldDescription className="text-xs">Der Preis der Position ist die Untergrenze.</FieldDescription>
              </Field>
            )}
            {kind === "richtwert" && !singleFlat && <p className="text-xs text-muted-foreground sm:col-span-2">Spannen tippst du direkt in die Menge, z. B. 5–7.</p>}
            {kind === "option" && (
              <Field>
                <FieldLabel htmlFor={`cycle-${sec.key}`}>Betrag</FieldLabel>
                <Select value={sec.cycle || "_once"} onValueChange={(v) => onChange({ cycle: v === "_once" ? "" : (v as QuoteSection["cycle"]), ...(v === "_once" && { invoiceInterval: "", inAdvance: false }) })}>
                  <SelectTrigger id={`cycle-${sec.key}`} className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_once">einmalig</SelectItem>
                    {CYCLES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            {recurring && (
              <>
                {kind === "recurring" && (
                  <Field>
                    <FieldLabel htmlFor={`cycle-${sec.key}`}>Betrag</FieldLabel>
                    <Select value={sec.cycle || "MONTH"} onValueChange={(v) => onChange({ cycle: v as QuoteSection["cycle"] })}>
                      <SelectTrigger id={`cycle-${sec.key}`} className="h-9 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CYCLES.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                <Field>
                  <FieldLabel htmlFor={`interval-${sec.key}`}>Rechnung</FieldLabel>
                  <Select value={sec.invoiceInterval || "_same"} onValueChange={(v) => onChange({ invoiceInterval: v === "_same" ? "" : (v as QuoteSection["invoiceInterval"]) })}>
                    <SelectTrigger id={`interval-${sec.key}`} className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INTERVALS.map((c) => (
                        <SelectItem key={c.value || "_same"} value={c.value || "_same"}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <label className="flex items-center gap-2 self-end pb-2 text-sm">
                  <Switch checked={sec.inAdvance} onCheckedChange={(v) => onChange({ inAdvance: v })} />
                  Abrechnung im Voraus
                </label>
              </>
            )}
          </div>
        )}

        {children}
        {itemCount === 0 && <p className="text-xs text-muted-foreground">Noch keine Position. „Position hinzufügen“ legt sie direkt in {sec.key} an.</p>}

        <div className="space-y-0">
          <Disclosure variant="plain" title="Details" summary={details || "Zeitraum, Abrechnung, Beschreibung, Ergebnis, Hinweise"}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={`period-${sec.key}`}>Zeitraum</FieldLabel>
                <Input id={`period-${sec.key}`} value={sec.period} onChange={(e) => onChange({ period: e.target.value })} placeholder="z. B. Dezember 2026" className="h-9" />
              </Field>
              <Field>
                <FieldLabel htmlFor={`billing-${sec.key}`}>Abrechnung</FieldLabel>
                <Input id={`billing-${sec.key}`} value={sec.billing} onChange={(e) => onChange({ billing: e.target.value })} placeholder="z. B. nach der Veranstaltung" className="h-9" />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor={`desc-${sec.key}`}>Beschreibung</FieldLabel>
                <Textarea id={`desc-${sec.key}`} rows={2} value={sec.description} onChange={(e) => onChange({ description: e.target.value })} className="text-sm" />
              </Field>
              <Field>
                <FieldLabel htmlFor={`result-${sec.key}`}>Ergebnis</FieldLabel>
                <Textarea id={`result-${sec.key}`} rows={2} value={sec.result} onChange={(e) => onChange({ result: e.target.value })} placeholder="Erscheint als hervorgehobene Box" className="text-sm" />
              </Field>
              <LinesField id={`notes-${sec.key}`} label="Hinweise" value={sec.notes} onChange={(notes) => onChange({ notes })} rows={2} hint="Ein Hinweis pro Zeile, **fett** erlaubt" />
            </div>
          </Disclosure>
          {isQuote && (
            <Disclosure variant="plain" title="Darstellung" summary={look || "Automatisch"}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor={`mode-${sec.key}`}>Abrechnungsart</FieldLabel>
                  <Select value={sec.mode || "_auto"} onValueChange={(v) => onChange({ mode: (v === "_auto" ? "" : v) as QuoteSection["mode"] })}>
                    <SelectTrigger id={`mode-${sec.key}`} className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SECTION_MODES.map((m) => (
                        <SelectItem key={m.value || "_auto"} value={m.value || "_auto"}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor={`sum-${sec.key}`}>Summenzeile</FieldLabel>
                  <Input id={`sum-${sec.key}`} value={sec.sumLabel} onChange={(e) => onChange({ sumLabel: e.target.value })} placeholder="Pauschale" className="h-9" />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`cost-${sec.key}`}>In der Kostenübersicht</FieldLabel>
                  <Input id={`cost-${sec.key}`} value={sec.costTitle} onChange={(e) => onChange({ costTitle: e.target.value })} placeholder={sec.title || "wie der Titel"} className="h-9" />
                </Field>
              </div>
            </Disclosure>
          )}
        </div>
      </div>
    </div>
  );
}

/** Verschieben und Entfernen leise im Menü */
function ItemMenu({ label, onUp, onDown, onRemove, removeBlocked }: { label: string; onUp?: () => void; onDown?: () => void; onRemove: () => void; removeBlocked?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" aria-label={`${label}: weitere Aktionen`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onSelect={onUp} disabled={!onUp}>
          <ArrowUp /> Nach oben
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onDown} disabled={!onDown}>
          <ArrowDown /> Nach unten
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onRemove} disabled={!!removeBlocked}>
          <Trash2 /> Entfernen
        </DropdownMenuItem>
        {removeBlocked && <p className="px-2 pb-1.5 text-xs text-muted-foreground">{removeBlocked}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
