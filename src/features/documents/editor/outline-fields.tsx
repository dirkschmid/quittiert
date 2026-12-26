"use client";

import { useState } from "react";
import { Disclosure } from "@/components/disclosure";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { type QuoteSection, SECTION_KINDS, SECTION_MODES, sectionKind, type SectionKind } from "../structure";
import type { DocumentDraft } from "../types";
import { LinesField } from "./lines-field";
import { isBlankItem } from "./mobile/draft-steps";
import { Chips } from "./mobile/panel";
import type { OutlineActions } from "./outline-actions";
import { CYCLES, INTERVALS, parseAmount } from "./outline-editor";
import { isSingleFlat } from "./quote-steps";

type Props = { draft: DocumentDraft; actions: OutlineActions; part: number; /** Fingergröße am Handy */ touch?: boolean; onRemoved: () => void };

/** Felder eines Teils, am großen Bildschirm in der rechten Spalte, am Handy als eigene Seite */
export function PartFields({ draft, actions, part, touch = false, onRemoved }: Props) {
  const own = draft.structure?.parts[part];
  if (!own) return null;
  const blocked = own.sections.some((s) => draft.items.some((it) => it.section === s.key && !isBlankItem(it)));
  return (
    <>
      <TextField id="d-section-title" focus={touch && !own.title} label="Titel" value={own.title} onChange={(title) => actions.setPart(part, { title })} placeholder="z. B. Jahrestagung 2027" />
      <p className="text-sm text-muted-foreground">Alles Weitere ist freiwillig und steht klein unter dem Titel.</p>
      <TextField id="d-part-summary" label="Kurzbeschreibung" value={own.summary} onChange={(summary) => actions.setPart(part, { summary })} />
      <TextField id="d-part-period" label="Zeitraum" value={own.period} onChange={(period) => actions.setPart(part, { period })} placeholder="z. B. Okt. 2026 bis Jan. 2027" />
      <TextField id="d-part-description" label="Beschreibung" lines value={own.description} onChange={(description) => actions.setPart(part, { description })} />
      <RemoveButton
        label="Teil entfernen"
        blocked={blocked ? "Entfernen geht, sobald keine Positionen mehr in seinen Abschnitten stehen." : null}
        onClick={() => {
          actions.removePart(part);
          onRemoved();
        }}
      />
    </>
  );
}

/** Felder eines Abschnitts: Titel, wie er zählt, dazu Freiwilliges */
export function SectionFields({ draft, actions, part, index, touch = false, onRemoved }: Props & { index: number }) {
  const isInvoice = draft.type === "INVOICE";
  const section = draft.structure?.parts[part]?.sections[index];
  if (!section) return null;
  const set = (v: Partial<QuoteSection>) => actions.setSection(part, index, v);
  return (
    <>
      <TextField id="d-section-title" focus={touch && !section.title} label="Titel" value={section.title} onChange={(title) => set({ title })} placeholder="z. B. Konzeption" />
      {!isInvoice && <KindFields touch={touch} section={section} singleFlat={isSingleFlat(draft.items.filter((it) => it.section === section.key))} set={set} onKind={(kind) => actions.setKind(part, index, kind)} />}
      <p className="text-sm text-muted-foreground">Alles Weitere ist freiwillig und steht klein beim Abschnitt.</p>
      <TextField id="d-section-period" label="Zeitraum" value={section.period} onChange={(period) => set({ period })} placeholder="z. B. Dezember 2026" />
      <TextField id="d-section-description" label="Beschreibung" lines value={section.description} onChange={(description) => set({ description })} />
      <TextField id="d-section-result" label="Ergebnis" lines value={section.result} onChange={(result) => set({ result })} placeholder="Was der Kunde am Ende bekommt" />
      <TextField id="d-section-billing" label="Abrechnung" value={section.billing} onChange={(billing) => set({ billing })} placeholder="z. B. nach der Veranstaltung" />
      <LinesField id="d-section-notes" label="Hinweise" value={section.notes} onChange={(notes) => set({ notes })} rows={2} hint="Ein Hinweis pro Zeile, **fett** erlaubt" />
      {!isInvoice && <LookFields section={section} set={set} />}
      <RemoveButton
        label="Abschnitt entfernen"
        blocked={draft.items.some((it) => it.section === section.key && !isBlankItem(it)) ? "Entfernen geht, sobald keine Positionen mehr darin stehen." : null}
        onClick={() => {
          actions.removeSection(part, index);
          onRemoved();
        }}
      />
    </>
  );
}

function TextField({ id, label, value, onChange, placeholder, lines, focus }: { id: string; /** Neu und noch ohne Titel: am Handy gleich schreiben */ focus?: boolean; label: string; value: string; onChange: (v: string) => void; placeholder?: string; lines?: boolean }) {
  const [autofocus] = useState(focus);
  const props = { id, value, ...(autofocus && { "data-autofocus": "" }), placeholder, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) };
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {lines ? <Textarea rows={2} {...props} /> : <Input {...props} />}
    </Field>
  );
}

function RemoveButton({ label, blocked, onClick }: { label: string; blocked: string | null; onClick: () => void }) {
  if (blocked) return <p className="text-sm text-muted-foreground">{blocked}</p>;
  return (
    <Button type="button" variant="outline" className="text-destructive" onClick={onClick}>
      {label}
    </Button>
  );
}

/** Angebot: Wie zählt der Abschnitt? Dazu nur die Felder, die zu dieser Art gehören */
function KindFields({ touch, section, singleFlat, set, onKind }: { touch: boolean; section: QuoteSection; singleFlat: boolean; set: (v: Partial<QuoteSection>) => void; onKind: (kind: SectionKind) => void }) {
  const kind = sectionKind(section);
  const cycles = [...(kind === "option" ? [{ value: "" as const, label: "einmalig" }] : []), ...CYCLES];
  return (
    <>
      <Field>
        <FieldTitle>Wie zählt der Abschnitt?</FieldTitle>
        <Chips touch={touch} label="Art des Abschnitts" options={SECTION_KINDS} value={kind} onChange={(v) => v !== kind && onKind(v)} />
        <FieldDescription>{SECTION_KINDS.find((k) => k.value === kind)?.note}</FieldDescription>
      </Field>
      {(kind === "richtwert" || kind === "option") && (
        <TextField
          id="d-section-condition"
          label={kind === "richtwert" ? "Wovon hängt der Betrag ab?" : "Wann kommt die Option infrage?"}
          value={section.condition}
          onChange={(condition) => set({ condition })}
          placeholder={kind === "richtwert" ? "z. B. Verbindlich nach Abschluss des Konzepts" : "z. B. Auf Wunsch nach dem Livegang"}
        />
      )}
      {kind === "richtwert" && (singleFlat ? <MaxField key={section.key} value={section.amountMax} onChange={(amountMax) => set({ amountMax })} /> : <p className="text-sm text-muted-foreground">Eine Spanne trägst du an der Position ein, dort gibt es neben der Menge das Feld „bis“.</p>)}
      {(kind === "option" || kind === "recurring") && (
        <Field>
          <FieldTitle>Betrag</FieldTitle>
          <Chips touch={touch} label="Takt des Betrags" options={cycles} value={section.cycle} onChange={(cycle) => set({ cycle, ...(!cycle && { invoiceInterval: "", inAdvance: false }) })} />
        </Field>
      )}
      {(kind === "option" || kind === "recurring") && section.cycle && (
        <>
          <Field>
            <FieldTitle>Rechnung</FieldTitle>
            <Chips touch={touch} label="Rechnung" options={[...INTERVALS]} value={section.invoiceInterval} onChange={(invoiceInterval) => set({ invoiceInterval })} />
          </Field>
          <div className={cn("flex items-center gap-2.5", touch && "min-h-11")}>
            <Switch id="d-section-advance" checked={section.inAdvance} onCheckedChange={(inAdvance) => set({ inAdvance })} />
            <label htmlFor="d-section-advance" className={touch ? "py-2.5 text-base" : "text-sm"}>
              Abrechnung im Voraus
            </label>
          </div>
        </>
      )}
    </>
  );
}

/** Obergrenze einer Pauschale: gilt schon beim Tippen, in deutscher Form steht sie nach dem Verlassen */
function MaxField({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <Field>
      <FieldLabel htmlFor="d-section-max">Pauschale bis (optional)</FieldLabel>
      <Input
        id="d-section-max"
        inputMode="decimal"
        value={text ?? (value ? value.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "")}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseAmount(e.target.value));
        }}
        onBlur={() => setText(null)}
        placeholder="Obergrenze in Euro"
        className="num"
      />
      <FieldDescription>Der Preis der Position ist die Untergrenze.</FieldDescription>
    </Field>
  );
}

/** Selten: wie der Abschnitt im Angebot beschriftet wird */
function LookFields({ section, set }: { section: QuoteSection; set: (v: Partial<QuoteSection>) => void }) {
  const summary = [section.mode && SECTION_MODES.find((m) => m.value === section.mode)?.label, section.sumLabel, section.costTitle].filter(Boolean).join(" · ");
  return (
    <Disclosure variant="plain" title="Darstellung" summary={summary || "Automatisch"} defaultOpen={!!summary}>
      <div className="space-y-4">
        <Field>
          <FieldLabel htmlFor="d-section-mode">Abrechnungsart</FieldLabel>
          <Select value={section.mode || "_auto"} onValueChange={(v) => set({ mode: (v === "_auto" ? "" : v) as QuoteSection["mode"] })}>
            <SelectTrigger id="d-section-mode" className="w-full">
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
        <TextField id="d-section-sum" label="Summenzeile" value={section.sumLabel} onChange={(sumLabel) => set({ sumLabel })} placeholder="Pauschale" />
        <TextField id="d-section-cost" label="In der Kostenübersicht" value={section.costTitle} onChange={(costTitle) => set({ costTitle })} placeholder={section.title || "wie der Titel"} />
      </div>
    </Disclosure>
  );
}
