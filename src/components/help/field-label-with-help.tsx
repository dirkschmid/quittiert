"use client";

import { FieldLabel, FieldTitle } from "@/components/ui/field";
import type { HelpId } from "@/lib/help";
import { HelpHint } from "./help-hint";

/**
 * Feldname mit ⓘ daneben. Das ⓘ steht neben dem <label>, nicht darin: Ein Button innerhalb eines Labels ist
 * ungültiges HTML und würde beim Klick das Feld fokussieren. `aside` (z. B. ein Badge) steht rechtsbündig.
 */
export function FieldLabelWithHelp({ help, htmlFor, aside, children }: { help?: HelpId; htmlFor?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1">
        {/* Ohne einzelnes Feld (Umschalter-Gruppe) nur ein Titel: Ein <label> ohne Ziel verspricht etwas, das es nicht hält */}
        {htmlFor ? <FieldLabel htmlFor={htmlFor}>{children}</FieldLabel> : <FieldTitle>{children}</FieldTitle>}
        {help && <HelpHint id={help} />}
      </span>
      {aside}
    </div>
  );
}
