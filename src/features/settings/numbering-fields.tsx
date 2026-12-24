"use client";

import { useState } from "react";
import { Wand2, RotateCcw } from "lucide-react";
import { Disclosure } from "@/components/disclosure";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DEFAULT_NUMBER_TEMPLATES, renderNumber, suggestCompanyCode, validateNumberTemplate, type NumberedType } from "@/lib/number-format";

const LABELS: Record<NumberedType, { label: string; name: string }> = {
  INVOICE: { label: "Rechnungen", name: "invoiceNumberTemplate" },
  QUOTE: { label: "Angebote", name: "quoteNumberTemplate" },
  CANCELLATION: { label: "Stornorechnungen", name: "cancellationNumberTemplate" },
};

/** Firmenkürzel und Nummernvorlagen mit Live-Vorschau. Felder heißen wie im Schema, das Formular liest sie per FormData. */
export function NumberingFields({
  companyName,
  initial,
  errors,
  onChange,
}: {
  companyName: string;
  initial: { code: string | null; templates: Record<NumberedType, string> };
  errors: (name: string) => string[] | undefined;
  onChange: () => void;
}) {
  // Ohne gespeichertes Kürzel bleibt das Feld leer und das Kürzel folgt dem Firmennamen (auch beim Speichern:
  // leer heißt „aus dem Firmennamen“). Sonst bekäme eine frische Installation das Kürzel eines leeren Namens.
  const [code, setCode] = useState(initial.code ?? "");
  const effective = code || suggestCompanyCode(companyName);
  const [templates, setTemplates] = useState(initial.templates);
  const today = new Date();
  const preview = (t: NumberedType) => (validateNumberTemplate(templates[t]) ? "—" : renderNumber(templates[t], { company: effective, customer: "NM", date: today }, 1));
  const changed = (Object.keys(templates) as NumberedType[]).some((t) => templates[t] !== DEFAULT_NUMBER_TEMPLATES[t]);

  return (
    <div className="grid grid-cols-1 gap-4 sm:col-span-6 sm:grid-cols-6">
      <Field className="sm:col-span-2" data-invalid={!!errors("companyShortCode") || undefined}>
        <FieldLabel htmlFor="f-companyShortCode">Firmenkürzel</FieldLabel>
        <div className="flex gap-2">
          <Input
            id="f-companyShortCode"
            name="companyShortCode"
            value={code}
            placeholder={companyName.trim() ? suggestCompanyCode(companyName) : "aus dem Namen"}
            maxLength={3}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""));
              onChange();
            }}
            className="num uppercase"
            aria-invalid={!!errors("companyShortCode") || undefined}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label="Kürzel aus dem Firmennamen vorschlagen"
            title="Aus dem Firmennamen vorschlagen"
            onClick={() => {
              setCode(suggestCompanyCode(companyName));
              onChange();
            }}
          >
            <Wand2 />
          </Button>
        </div>
        {errors("companyShortCode") ? <FieldError>{errors("companyShortCode")![0]}</FieldError> : <FieldDescription>2–3 Großbuchstaben</FieldDescription>}
      </Field>
      <div className="grid content-start gap-1.5 text-sm sm:col-span-4">
        <span className="font-medium">So sehen deine nächsten Nummern aus</span>
        <ul className="space-y-1 rounded-lg border bg-muted/30 px-3 py-2">
          {(Object.keys(LABELS) as NumberedType[]).map((t) => (
            <li key={t} className="flex justify-between gap-3">
              <span className="text-muted-foreground">{LABELS[t].label}</span>
              <span className="num font-medium">{preview(t)}</span>
            </li>
          ))}
        </ul>
      </div>

      <Disclosure
        variant="plain"
        title="Nummernvorlagen"
        summary={changed ? "angepasst" : "Standard: Kürzel – Art – Datum – Zähler"}
        forceOpen={(Object.values(LABELS) as { name: string }[]).some((l) => !!errors(l.name))}
        className="sm:col-span-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]">
          {(Object.keys(LABELS) as NumberedType[]).map((t) => {
            const problem = validateNumberTemplate(templates[t]);
            const err = errors(LABELS[t].name)?.[0] ?? (problem && templates[t] !== initial.templates[t] ? problem : null);
            return (
              <Field key={t} data-invalid={!!err || undefined} className="sm:col-span-2">
                <FieldLabel htmlFor={`f-${LABELS[t].name}`}>{LABELS[t].label}</FieldLabel>
                <Input
                  id={`f-${LABELS[t].name}`}
                  name={LABELS[t].name}
                  value={templates[t]}
                  onChange={(e) => {
                    setTemplates((s) => ({ ...s, [t]: e.target.value.toUpperCase().replace(/\{([A-Z0-9]*)\}/g, (_, x) => `{${x}}`) }));
                    onChange();
                  }}
                  className="num text-xs"
                  aria-invalid={!!err || undefined}
                />
                {err && <FieldError>{err}</FieldError>}
              </Field>
            );
          })}
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Platzhalter: <code>{"{COMPANY}"}</code> Firmenkürzel, <code>{"{CUSTOMER}"}</code> Kundenkürzel, <code>YYYY</code> <code>YY</code> <code>MM</code> <code>DD</code> Datum,{" "}
            <code>{"{SEQ4}"}</code> Zähler mit 4 Stellen ({"{SEQ3}"} bis {"{SEQ6}"}). Jede Dokumentart hat einen eigenen Zähler, der fortlaufend weiterzählt – unabhängig von Datum, Jahr und Kürzel. Änderungen gelten nur für Dokumente, die du danach festschreibst; vergebene Nummern bleiben.
          </p>
          {changed && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              onClick={() => {
                setTemplates(DEFAULT_NUMBER_TEMPLATES);
                onChange();
              }}
            >
              <RotateCcw /> Standardvorlagen wiederherstellen
            </Button>
          )}
        </div>
      </Disclosure>
    </div>
  );
}
