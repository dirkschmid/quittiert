"use client";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { INTERVAL_LABELS, type RecurringInterval } from "@/lib/recurring";
import type { RecurringMeta } from "./actions";

/** Name, Rhythmus, Stichtag, Ende und Automatik – gemeinsam für „Als Abo speichern“ und „Abo bearbeiten“. */
export function RecurringMetaFields({ value, onChange, errors }: { value: RecurringMeta; onChange: (v: RecurringMeta) => void; errors: Record<string, string[] | undefined> }) {
  const set = <K extends keyof RecurringMeta>(k: K, v: RecurringMeta[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field className="sm:col-span-2" data-invalid={!!errors.name || undefined}>
        <FieldLabel htmlFor="abo-name">Name</FieldLabel>
        <Input id="abo-name" value={value.name} onChange={(e) => set("name", e.target.value)} placeholder="z. B. Hosting & Wartung" autoFocus />
        {errors.name && <FieldError>{errors.name[0]}</FieldError>}
      </Field>
      <Field>
        <FieldLabel htmlFor="abo-interval">Rhythmus</FieldLabel>
        <Select value={value.interval} onValueChange={(v) => set("interval", v as RecurringInterval)}>
          <SelectTrigger id="abo-interval" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(INTERVAL_LABELS) as RecurringInterval[]).map((k) => (
              <SelectItem key={k} value={k}>
                {INTERVAL_LABELS[k].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field data-invalid={!!errors.nextRunDate || undefined}>
        <FieldLabel htmlFor="abo-next">Nächster Stichtag</FieldLabel>
        <Input id="abo-next" type="date" className="num" value={value.nextRunDate} onChange={(e) => set("nextRunDate", e.target.value)} />
        {errors.nextRunDate && <FieldError>{errors.nextRunDate[0]}</FieldError>}
      </Field>
      <Field className="sm:col-span-2" data-invalid={!!errors.endDate || undefined}>
        <FieldLabel htmlFor="abo-end">Letzter Stichtag (optional)</FieldLabel>
        <Input id="abo-end" type="date" className="num" value={value.endDate ?? ""} onChange={(e) => set("endDate", e.target.value)} />
        {errors.endDate ? <FieldError>{errors.endDate[0]}</FieldError> : <FieldDescription>Leer lassen für unbefristet.</FieldDescription>}
      </Field>
      <label className="flex items-start gap-3 rounded-lg border p-3 sm:col-span-2">
        <Switch checked={value.autoFinalize} onCheckedChange={(v) => set("autoFinalize", v)} className="mt-0.5" />
        <span className="text-sm">
          <span className="block font-medium">Automatisch festschreiben</span>
          <span className="block text-xs text-muted-foreground">Die Rechnung bekommt sofort ihre Nummer und ist versandfertig. Aus: Sie landet als Entwurf zur Durchsicht.</span>
        </span>
      </label>
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Platzhalter in Betreff, Texten und Positionen: <code className="num">{"{monat}"}</code>, <code className="num">{"{quartal}"}</code>, <code className="num">{"{jahr}"}</code>, <code className="num">{"{zeitraum}"}</code>. Sie werden mit dem abgerechneten Zeitraum gefüllt.
      </p>
    </div>
  );
}
