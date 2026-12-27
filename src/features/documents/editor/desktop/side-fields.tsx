"use client";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import type { QuotePart } from "../../structure";
import type { DocumentDraft } from "../../types";
import { CustomerCombobox } from "../customer-combobox";
import type { OutlineActions } from "../outline-actions";
import { PartFields, SectionFields } from "../outline-fields";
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
  actions,
  onRemoved,
  ...p
}: DocumentViewProps & {
  side: Side;
  patch: (v: Partial<DocumentDraft>) => void;
  actions: OutlineActions;
  onRemoved: () => void;
}) {
  const { draft } = p;
  const words = docWords(draft.type);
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
      return <TextFields draft={draft} patch={patch} defaults={p.defaults} onSalutation={p.onSalutation} onAddressForm={p.onAddressForm} id="d" />;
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
    case "part":
      return <PartFields draft={draft} actions={actions} part={side.part} onRemoved={onRemoved} />;
    case "section":
      return <SectionFields draft={draft} actions={actions} part={side.part} index={side.index} onRemoved={onRemoved} />;
  }
}
