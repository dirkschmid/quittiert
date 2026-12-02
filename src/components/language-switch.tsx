"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { DocLang } from "@/lib/doc-i18n";
import { cn } from "@/lib/utils";
import { trackDemo } from "@/lib/demo-track";

/**
 * Umschalter DE | EN für Texte, die es in beiden Sprachen gibt (Textbausteine, Leistungen, Vorlagen-Texte).
 * `missingEn` setzt einen Punkt an „EN“, solange die englische Fassung fehlt.
 */
export function LanguageSwitch({ value, onChange, missingEn, className }: { value: DocLang; onChange: (v: DocLang) => void; missingEn?: boolean; className?: string }) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={value}
      onValueChange={(v) => {
        if (!v) return;
        if (v === "EN") trackDemo("texte-sprache-en");
        onChange(v as DocLang);
      }}
      aria-label="Sprache der Texte"
      className={className}
    >
      <ToggleGroupItem value="DE" className="px-3">
        DE
      </ToggleGroupItem>
      <ToggleGroupItem value="EN" className="relative px-3" aria-label={missingEn ? "EN, englische Fassung fehlt noch" : "EN"}>
        EN
        {missingEn && <span aria-hidden className={cn("absolute top-1 right-1 size-1.5 rounded-full bg-status-open")} />}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

/** Der deutsche Text als Vorlage über den englischen Feldern */
export function GermanReference({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <div className="rounded-lg border border-dashed bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
      <span className="mb-0.5 block text-xs font-medium text-foreground/70">Deutsch</span>
      <span className="block whitespace-pre-line">{children}</span>
    </div>
  );
}
