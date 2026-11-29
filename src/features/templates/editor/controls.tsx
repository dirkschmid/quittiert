"use client";

import { useId } from "react";
import { TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { contrastRatio } from "@/lib/color";
import { isHexColor } from "@/lib/validation";
import { cn } from "@/lib/utils";

export function PanelSection({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3 border-b px-5 py-5 last:border-b-0", className)}>
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function SwitchRow({
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange?: (v: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-center justify-between gap-4 py-1.5", disabled && "opacity-60")}>
      <Label htmlFor={id} className="flex flex-col items-start gap-0.5 font-normal">
        <span className="text-sm font-medium">{label}</span>
        {description && <span className="text-xs text-muted-foreground">{description}</span>}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  );
}

/**
 * Farbfeld mit Kontrastprüfung: Unter 4,5 : 1 auf Weiß ist die Farbe als Text (`usage`) schwer lesbar.
 * `darkened`: das Dokument dunkelt sie dort selbst ab, der Hinweis sagt das.
 */
export function ColorInput({ label, value, onChange, usage, darkened }: { label: string; value: string; onChange: (v: string) => void; usage?: string; darkened?: boolean }) {
  const id = useId();
  const valid = isHexColor(value);
  const lowContrast = valid && contrastRatio(value, "#FFFFFF") < 4.5;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border shadow-xs" style={{ background: valid ? value : "#fff" }}>
          <input
            type="color"
            value={valid ? value.toLowerCase() : "#000000"}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={`${label} wählen`}
          />
        </label>
        <Input
          id={id}
          value={value}
          onChange={(e) => {
            const v = e.target.value.trim();
            onChange(v.startsWith("#") ? v.toUpperCase() : `#${v.toUpperCase()}`);
          }}
          maxLength={7}
          className="num h-9 font-mono text-xs uppercase"
          aria-invalid={!valid || undefined}
        />
      </div>
      {lowContrast && (
        <p className="flex items-center gap-1 text-xs text-status-open">
          <TriangleAlert className="size-3 shrink-0" />
          {darkened ? `Zu hell für den ${usage ?? "Text"}, wird dort etwas dunkler gedruckt` : `${usage ?? "Text"} auf Weiß schwer lesbar`}
        </p>
      )}
    </div>
  );
}
