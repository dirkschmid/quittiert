"use client";

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

/** Eine Zeile je Eintrag ↔ Liste (leere Zeilen fallen beim Verlassen weg) */
export const toLines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
export const fromLines = (v: string[]) => v.join("\n");

/** Liste als Textfeld: ein Punkt pro Zeile */
export function LinesField({
  id,
  label,
  value,
  onChange,
  hint,
  placeholder,
  rows = 3,
  action,
}: {
  id: string;
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  hint?: string;
  placeholder?: string;
  rows?: number;
  /** z. B. Bausteine einfügen; steht neben (nicht im) Label */
  action?: React.ReactNode;
}) {
  return (
    <Field>
      {action ? (
        <div className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          {action}
        </div>
      ) : (
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
      )}
      <Textarea id={id} rows={rows} value={fromLines(value)} onChange={(e) => onChange(e.target.value.split("\n"))} onBlur={(e) => onChange(toLines(e.target.value))} placeholder={placeholder} className="text-sm" />
      <FieldDescription className="text-xs">{hint ?? "Ein Punkt pro Zeile"}</FieldDescription>
    </Field>
  );
}
