"use client";

import { useState } from "react";
import { FieldLabelWithHelp } from "@/components/help/field-label-with-help";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";

const PRESETS = [
  { value: "25", label: "25 %" },
  { value: "35", label: "35 %" },
  { value: "custom", label: "Eigener Wert" },
  { value: "0", label: "Aus" },
] as const;
const PREVIEW_NET = 1000;

/**
 * Steuer-Rücklage mit Voreinstellungen und Vorschau. Schreibt das Formularfeld `taxReservePercent`.
 * 35 % ist ein vorsichtiger Standard, 25 % reichen oft bei kleinerem Gewinn; die Details stehen im Hilfe-Panel.
 */
export function TaxReserveField({ initial, errors, onChange }: { initial: number; errors?: string[]; onChange: () => void }) {
  const preset = initial === 25 || initial === 35 || initial === 0 ? String(initial) : "custom";
  const [mode, setMode] = useState<string>(preset);
  const [custom, setCustom] = useState(preset === "custom" ? String(initial).replace(".", ",") : "30");
  const percent = mode === "custom" ? parseDecimal(custom) : Number(mode);
  const valid = Number.isFinite(percent) && percent >= 0 && percent <= 70;

  return (
    <Field data-invalid={!!errors?.length || undefined} className="sm:col-span-6">
      <input type="hidden" name="taxReservePercent" value={mode === "custom" ? custom : mode} />
      <FieldLabelWithHelp help="steuer-ruecklage">Steuer-Rücklage (vom bezahlten Netto)</FieldLabelWithHelp>
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup
          type="single"
          variant="outline"
          value={mode}
          onValueChange={(v) => {
            if (!v) return;
            setMode(v);
            onChange();
          }}
          aria-label="Steuer-Rücklage"
        >
          {PRESETS.map((p) => (
            <ToggleGroupItem key={p.value} value={p.value} className="num px-3">
              {p.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {mode === "custom" && (
          <div className="flex items-center gap-1.5">
            <Input
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value);
                onChange();
              }}
              inputMode="decimal"
              className="num w-20 text-right"
              aria-label="Eigener Prozentsatz"
            />
            <span className="text-sm text-muted-foreground">%</span>
          </div>
        )}
      </div>
      <p className="num text-sm text-muted-foreground" aria-live="polite">
        {!valid
          ? "Bitte einen Wert zwischen 0 und 70 % eingeben."
          : percent === 0
            ? "Kein Hinweis auf Rücklagen."
            : `Von ${formatCurrency(PREVIEW_NET)} bezahltem Netto legst du ${formatCurrency((PREVIEW_NET * percent) / 100)} zurück.`}{" "}
        Grober Puffer für Einkommensteuer und Vorauszahlungen, keine Steuerberechnung.
      </p>
      {errors?.length ? <FieldError>{errors[0]}</FieldError> : null}
    </Field>
  );
}
