"use client";

import { useState } from "react";
import { Disclosure } from "@/components/disclosure";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { type DocumentStructure, type QuotePart, type QuoteSection, SECTION_KINDS, SECTION_MODES, sectionKind, type SectionKind } from "../../structure";
import type { DocumentDraft, DraftItem } from "../../types";
import { CustomerCombobox } from "../customer-combobox";
import { LinesField } from "../lines-field";
import { isBlankItem } from "../mobile/draft-steps";
import { Chips } from "../mobile/panel";
import { CYCLES, INTERVALS, parseAmount } from "../outline-editor";
import { isSingleFlat } from "../quote-steps";
import { BuyerFields, DateFields, docWords, type DocumentViewProps, TextFields } from "../view-fields";

/** Rechts geöffnet: eine Stelle des Dokuments, ein Teil oder ein Abschnitt (über die Position, die Kennung kann sich ändern) */
export type Side = { page: "buyer" | "dates" | "text" | "closing" | "plan" | "scope" | "more" } | { page: "part"; part: number } | { page: "section"; part: number; index: number };

export function sideTitle(side: Side, parts: QuotePart[]) {
  if (side.page === "part") return `Teil ${parts[side.part]?.key ?? ""}`.trim();
  if (side.page === "section") return `Abschnitt ${parts[side.part]?.sections[side.index]?.key ?? ""}`.trim();
  return { buyer: "Kunde", dates: "Datum und Frist", text: "Betreff und Einleitung", closing: "Schlusstext und Bedingungen", plan: "Zahlungsplan", scope: "Nicht enthalten und Kostenhinweise", more: "Weitere Angaben" }[side.page];
}

/** Felder der rechten Spalte: genau das, was zu der angeklickten Stelle des Dokuments gehört */
export function SideFields({
  side,
  patch,
  setPart,
  setSection,
  setKind,
  onRemoved,
  ...p
}: DocumentViewProps & {
  onOutline: (structure: DocumentStructure, items: DraftItem[]) => void;
  side: Side;
  patch: (v: Partial<DocumentDraft>) => void;
  setPart: (part: number, v: Partial<QuotePart>) => void;
  setSection: (part: number, index: number, v: Partial<QuoteSection>) => void;
  setKind: (part: number, index: number, kind: SectionKind) => void;
  onRemoved: () => void;
}) {
  const { draft } = p;
  const isInvoice = draft.type === "INVOICE";
  const words = docWords(draft.type);
  const parts = draft.structure?.parts ?? [];
  switch (side.page) {
    case "buyer":
      return (
        <>
          {p.customers.length > 0 && <CustomerCombobox customers={p.customers} value={draft.customerId} onSelect={p.onCustomer} />}
          {p.errors.buyer?.map((m) => <FieldError key={m}>{m}</FieldError>)}
          {draft.customerId && <p className="text-sm text-muted-foreground">Änderungen gelten nur für {words.only}, nicht für den Kunden.</p>}
          {p.reverseCharge && <p className="text-sm text-muted-foreground">Reverse Charge: 0 % Umsatzsteuer, der Hinweis steht {words.inside}.</p>}
          <BuyerFields draft={draft} patch={patch} projects={p.projects} id="d" />
        </>
      );
    case "dates":
      return <DateFields draft={draft} patch={patch} errors={p.errors} id="d" />;
    case "text":
      return <TextFields draft={draft} patch={patch} defaults={p.defaults} onSalutation={p.onSalutation} id="d" />;
    case "closing":
      return (
        <>
          <Field>
            <FieldLabel htmlFor="d-closing">Schlusstext</FieldLabel>
            <Textarea id="d-closing" rows={5} value={draft.closingText} onChange={(e) => patch({ closingText: e.target.value })} placeholder={p.defaults.closing} />
          </Field>
          {p.slots.conditions}
        </>
      );
    case "plan":
      return p.slots.plan;
    case "scope":
      return p.slots.scope;
    case "more":
      return p.slots.moreFields;
    case "part": {
      const part = parts[side.part];
      if (!part) return null;
      const blocked = part.sections.some((s) => draft.items.some((it) => it.section === s.key && !isBlankItem(it)));
      return (
        <>
          <TextField id="d-section-title" label="Titel" value={part.title} onChange={(title) => setPart(side.part, { title })} placeholder="z. B. Jahrestagung 2027" />
          <p className="text-sm text-muted-foreground">Alles Weitere ist freiwillig und steht klein unter dem Titel.</p>
          <TextField id="d-part-summary" label="Kurzbeschreibung" value={part.summary} onChange={(summary) => setPart(side.part, { summary })} />
          <TextField id="d-part-period" label="Zeitraum" value={part.period} onChange={(period) => setPart(side.part, { period })} placeholder="z. B. Okt. 2026 bis Jan. 2027" />
          <TextField id="d-part-description" label="Beschreibung" lines value={part.description} onChange={(description) => setPart(side.part, { description })} />
          <RemoveButton
            label="Teil entfernen"
            blocked={blocked ? "Entfernen geht, sobald keine Positionen mehr in seinen Abschnitten stehen." : null}
            onClick={() => {
              if (draft.structure) p.onOutline({ ...draft.structure, parts: parts.filter((_, i) => i !== side.part) }, draft.items);
              onRemoved();
            }}
          />
        </>
      );
    }
    case "section": {
      const section = parts[side.part]?.sections[side.index];
      if (!section) return null;
      const set = (v: Partial<QuoteSection>) => setSection(side.part, side.index, v);
      return (
        <>
          <TextField id="d-section-title" label="Titel" value={section.title} onChange={(title) => set({ title })} placeholder="z. B. Konzeption" />
          {!isInvoice && <KindFields section={section} singleFlat={isSingleFlat(draft.items.filter((it) => it.section === section.key))} set={set} onKind={(kind) => setKind(side.part, side.index, kind)} />}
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
              setPart(side.part, { sections: parts[side.part].sections.filter((_, i) => i !== side.index) });
              onRemoved();
            }}
          />
        </>
      );
    }
  }
}

function TextField({ id, label, value, onChange, placeholder, lines }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; lines?: boolean }) {
  const props = { id, value, placeholder, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) };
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
function KindFields({ section, singleFlat, set, onKind }: { section: QuoteSection; singleFlat: boolean; set: (v: Partial<QuoteSection>) => void; onKind: (kind: SectionKind) => void }) {
  const kind = sectionKind(section);
  const cycles = [...(kind === "option" ? [{ value: "" as const, label: "einmalig" }] : []), ...CYCLES];
  return (
    <>
      <Field>
        <FieldTitle>Wie zählt der Abschnitt?</FieldTitle>
        <Chips touch={false} label="Art des Abschnitts" options={SECTION_KINDS} value={kind} onChange={(v) => v !== kind && onKind(v)} />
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
          <Chips touch={false} label="Takt des Betrags" options={cycles} value={section.cycle} onChange={(cycle) => set({ cycle, ...(!cycle && { invoiceInterval: "", inAdvance: false }) })} />
        </Field>
      )}
      {(kind === "option" || kind === "recurring") && section.cycle && (
        <>
          <Field>
            <FieldTitle>Rechnung</FieldTitle>
            <Chips touch={false} label="Rechnung" options={[...INTERVALS]} value={section.invoiceInterval} onChange={(invoiceInterval) => set({ invoiceInterval })} />
          </Field>
          <div className="flex items-center gap-2.5">
            <Switch id="d-section-advance" checked={section.inAdvance} onCheckedChange={(inAdvance) => set({ inAdvance })} />
            <label htmlFor="d-section-advance" className="text-sm">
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
