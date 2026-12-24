"use client";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CalcResult } from "@/lib/calc";
import { addDays, previousMonthRange } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { EditorCustomer } from "../queries";
import type { Requirement } from "../requirements";
import type { DocumentDraft } from "../types";
import type { CatalogService } from "./catalog-picker";
import { Chips } from "./mobile/panel";

/** Rechnung oder Angebot: Wörter, die beide neuen Ansichten in Sätze einsetzen */
export const docWords = (type: DocumentDraft["type"]) =>
  type === "INVOICE"
    ? { noun: "Rechnung", base: "/rechnungen", inside: "in der Rechnung", only: "diese Rechnung", recipient: "Empfänger der Rechnung", finalize: "Festschreiben" }
    : { noun: "Angebot", base: "/angebote", inside: "im Angebot", only: "dieses Angebot", recipient: "Empfänger des Angebots", finalize: "Festschreiben & senden" };

/** Was der DocumentEditor den beiden neuen Ansichten (Handy und Desktop) gibt */
export type DocumentViewProps = {
  draft: DocumentDraft;
  setDraft: React.Dispatch<React.SetStateAction<DocumentDraft>>;
  errors: Record<string, string[] | undefined>;
  calc: CalcResult;
  requirements: Requirement[];
  smallBusiness: boolean;
  reverseCharge: boolean;
  customers: EditorCustomer[];
  onCustomer: (c: EditorCustomer) => void;
  projects: { id: string; name: string }[];
  catalog: CatalogService[];
  /** Vorgabetexte aus dem Layout, solange die Felder leer sind */
  defaults: { salutation: string; intro: string; closing: string };
  onSalutation: (v: string) => void;
  /** Bausteine, die beide Ansichten teilen (siehe document-editor.tsx) */
  slots: Record<"origin" | "menu" | "companyNotice" | "moreFields" | "zeroRateFields" | "conditions" | "imports" | "notices" | "eInvoice" | "preview" | "plan" | "scope", React.ReactNode>;
  /** Zeilen des Zahlungsplans, wie sie im Angebot stehen; leer = ohne */
  planLines: string[];
  moreSummary: string;
  status: string;
  canSave: boolean;
  pending: boolean;
  dirty: boolean;
  onSave: () => void;
  /** Zurück zur Liste, auf Wunsch vorher speichern */
  onLeave: (save: boolean) => void;
  onFinalize: () => void;
  onClassic: () => void;
};

type FieldsProps = {
  draft: DocumentDraft;
  patch: (v: Partial<DocumentDraft>) => void;
  /** Vorsilbe der Feldkennungen */
  id: string;
  /** Handy: Felder und Auswahl in Fingergröße */
  touch?: boolean;
};

const BUYER_FIELDS: { key: keyof DocumentDraft["buyer"]; label: string; span: string; upper?: boolean }[] = [
  { key: "name", label: "Firma oder Name", span: "col-span-6" },
  { key: "contact", label: "Ansprechpartner (optional)", span: "col-span-6" },
  { key: "street", label: "Straße und Hausnummer", span: "col-span-6" },
  { key: "zip", label: "PLZ", span: "col-span-2" },
  { key: "city", label: "Ort", span: "col-span-4" },
  { key: "email", label: "E-Mail (optional)", span: "col-span-6" },
  { key: "vatId", label: "USt-IdNr. (optional)", span: "col-span-4", upper: true },
  { key: "countryCode", label: "Land", span: "col-span-2", upper: true },
];

/** Anschrift auf diesem Dokument, dazu das Projekt des Kunden */
export function BuyerFields({ draft, patch, id, touch, projects }: FieldsProps & { projects: { id: string; name: string }[] }) {
  return (
    <>
      <div className="grid grid-cols-6 gap-x-3 gap-y-4">
        {BUYER_FIELDS.map((f) => (
          <Field key={f.key} className={f.span}>
            <FieldLabel htmlFor={`${id}-buyer-${f.key}`}>{f.label}</FieldLabel>
            <Input
              id={`${id}-buyer-${f.key}`}
              type={f.key === "email" ? "email" : "text"}
              inputMode={f.key === "zip" ? "numeric" : undefined}
              maxLength={f.key === "countryCode" ? 2 : undefined}
              value={draft.buyer[f.key]}
              onChange={(e) => patch({ buyer: { ...draft.buyer, [f.key]: f.upper ? e.target.value.toUpperCase() : e.target.value } })}
              className={cn(touch && "h-12 text-base")}
            />
          </Field>
        ))}
      </div>
      {projects.length > 0 && (
        <Field>
          <FieldTitle>Projekt</FieldTitle>
          <Chips touch={touch} label="Projekt" options={[{ value: "", label: "Ohne Projekt" }, ...projects.map((x) => ({ value: x.id, label: x.name }))]} value={draft.projectId ?? ""} onChange={(v) => patch({ projectId: v || null })} />
        </Field>
      )}
    </>
  );
}

type DateProps = FieldsProps & { errors: Record<string, string[] | undefined> };
const daysBetween = (from: string, to: string) => (from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) : null);

export const DateFields = (p: DateProps) => (p.draft.type === "INVOICE" ? <InvoiceDates {...p} /> : <QuoteDates {...p} />);

/** Angebotsdatum und Gültigkeit; der Zeitraum der Leistung ist freiwillig */
function QuoteDates({ draft, patch, id, touch, errors }: DateProps) {
  const days = daysBetween(draft.issueDate, draft.validUntil);
  return (
    <>
      <DateInput id={`${id}-issue`} label="Angebotsdatum" value={draft.issueDate} onChange={(issueDate) => patch({ issueDate })} />
      <Field>
        <FieldTitle>Wie lange gilt das Angebot?</FieldTitle>
        {draft.issueDate && (
          <Chips touch={touch} label="Gültigkeit" options={["14", "30", "60"].map((value) => ({ value, label: `${value} Tage` }))} value={days === null ? null : String(days)} onChange={(v) => patch({ validUntil: addDays(draft.issueDate, Number(v)) })} />
        )}
        <DateInput id={`${id}-valid`} label="Gültig bis" value={draft.validUntil} min={draft.issueDate} onChange={(validUntil) => patch({ validUntil })} error={errors.validUntil?.[0]} />
      </Field>
      <Field>
        <FieldTitle>Zeitraum der Leistung (optional)</FieldTitle>
        <div className="space-y-3">
          <DateInput id={`${id}-service-start`} label="Von" value={draft.serviceDateStart} onChange={(serviceDateStart) => patch({ serviceDateStart })} error={errors.serviceDateStart?.[0]} />
          <DateInput id={`${id}-service-end`} label="Bis" value={draft.serviceDateEnd} min={draft.serviceDateStart} onChange={(serviceDateEnd) => patch({ serviceDateEnd })} error={errors.serviceDateEnd?.[0]} />
        </div>
      </Field>
    </>
  );
}

/** Rechnungsdatum, Leistungszeitraum, Fälligkeit: das Übliche per Knopf, alles andere von Hand */
function InvoiceDates({ draft, patch, id, touch, errors }: DateProps) {
  const days = daysBetween(draft.issueDate, draft.dueDate);
  const month = draft.issueDate ? previousMonthRange(draft.issueDate) : null;
  const servicePick = !draft.serviceDateStart ? null : draft.serviceDateStart === draft.issueDate && !draft.serviceDateEnd ? "day" : month && draft.serviceDateStart === month.serviceDateStart && draft.serviceDateEnd === month.serviceDateEnd ? "month" : null;
  return (
    <>
      <DateInput id={`${id}-issue`} label="Rechnungsdatum" value={draft.issueDate} onChange={(issueDate) => patch({ issueDate })} />
      <Field>
        <FieldTitle>Wann hast du geleistet?</FieldTitle>
        {draft.issueDate && (
          <Chips
            touch={touch}
            label="Leistungszeitraum"
            options={[
              { value: "day", label: "Am Rechnungsdatum" },
              { value: "month", label: "Im Vormonat" },
            ]}
            value={servicePick}
            onChange={(v) => patch(v === "day" ? { serviceDateStart: draft.issueDate, serviceDateEnd: "" } : previousMonthRange(draft.issueDate))}
          />
        )}
        <div className="space-y-3">
          <DateInput id={`${id}-service-start`} label="Von" value={draft.serviceDateStart} onChange={(serviceDateStart) => patch({ serviceDateStart })} error={errors.serviceDateStart?.[0]} />
          <DateInput id={`${id}-service-end`} label="Bis (optional)" value={draft.serviceDateEnd} min={draft.serviceDateStart} onChange={(serviceDateEnd) => patch({ serviceDateEnd })} error={errors.serviceDateEnd?.[0]} />
        </div>
      </Field>
      <Field>
        <FieldTitle>Zahlungsziel</FieldTitle>
        {draft.issueDate && (
          <Chips touch={touch} label="Zahlungsziel" options={["7", "14", "30"].map((value) => ({ value, label: `${value} Tage` }))} value={days === null ? null : String(days)} onChange={(v) => patch({ dueDate: addDays(draft.issueDate, Number(v)) })} />
        )}
        <DateInput id={`${id}-due`} label="Fällig am" value={draft.dueDate} onChange={(dueDate) => patch({ dueDate })} error={errors.dueDate?.[0]} />
      </Field>
    </>
  );
}

/** Betreff, Anrede und Einleitung über den Positionen */
export function TextFields({ draft, patch, id, touch, defaults, onSalutation }: FieldsProps & Pick<DocumentViewProps, "defaults" | "onSalutation">) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-subject`}>Betreff</FieldLabel>
        <Textarea id={`${id}-subject`} rows={1} maxLength={200} value={draft.subject} onChange={(e) => patch({ subject: e.target.value.replace(/\n/g, " ") })} placeholder={draft.type === "INVOICE" ? "z. B. Betreuung der Website, November 2026" : "z. B. Relaunch der Vereinswebsite"} className={cn("min-h-10", touch && "min-h-12 py-3 text-base")} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-salutation`}>Anrede</FieldLabel>
        <Input id={`${id}-salutation`} maxLength={200} value={draft.structure?.salutation ?? ""} onChange={(e) => onSalutation(e.target.value)} placeholder={defaults.salutation} className={cn(touch && "h-12 text-base")} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-intro`}>Einleitung</FieldLabel>
        <Textarea id={`${id}-intro`} rows={5} value={draft.introText} onChange={(e) => patch({ introText: e.target.value })} placeholder={defaults.intro} className={cn(touch && "text-base")} />
      </Field>
      <p className="text-sm text-muted-foreground">Leere Felder nehmen den grauen Text aus deinem Layout.</p>
    </>
  );
}

function DateInput({ id, label, value, min, error, onChange }: { id: string; label: string; value: string; min?: string; error?: string; onChange: (v: string) => void }) {
  return (
    <Field data-invalid={!!error || undefined}>
      {/* Name links, Datum rechts, je eine Zeile. Safari gibt Datumsfeldern eine eigene Mindestbreite, zwei nebeneinander
          überlappen dort; appearance-none und die feste Breite halten sie im Rahmen. */}
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={id} className="min-w-0 flex-1 font-normal">
          {label}
        </FieldLabel>
        <Input id={id} type="date" value={value} min={min || undefined} onChange={(e) => onChange(e.target.value)} className="num w-44 shrink-0 appearance-none [&::-webkit-date-and-time-value]:text-left" aria-invalid={!!error || undefined} />
      </div>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}

/** Zurück mit ungespeicherten Änderungen: erst fragen */
export function LeaveDialog({ open, onOpenChange, pending, onLeave }: { open: boolean; onOpenChange: (open: boolean) => void } & Pick<DocumentViewProps, "pending" | "onLeave">) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Entwurf speichern?</AlertDialogTitle>
          <AlertDialogDescription>Deine letzten Änderungen sind noch nicht gespeichert.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Weiter bearbeiten</AlertDialogCancel>
          <Button variant="outline" disabled={pending} onClick={() => onLeave(false)}>
            Nicht speichern
          </Button>
          <AlertDialogAction disabled={pending} onClick={() => onLeave(true)}>
            Speichern
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
