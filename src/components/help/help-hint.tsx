"use client";

import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { helpEntry, type HelpId } from "@/lib/help";
import { cn } from "@/lib/utils";
import { useHelp } from "./help-provider";

/**
 * Das eine dezente ⓘ neben Feldnamen: Hover oder Fokus zeigt einen Satz, Klick öffnet das Hilfe-Panel.
 * Bewusst klein und grau, damit die Seite ruhig bleibt (DESIGN_PRINCIPLES §2).
 */
export function HelpHint({ id, className, label }: { id: HelpId; className?: string; label?: string }) {
  const help = useHelp();
  const entry = helpEntry(id);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-slot="help-hint"
          onClick={(e) => {
            // In Labels und Buttons nichts anderes auslösen
            e.preventDefault();
            e.stopPropagation();
            help?.open(id);
          }}
          aria-label={label ?? `Erklärung: ${entry.title}`}
          className={cn(
            "inline-flex size-5 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground/70 transition-colors outline-none hover:text-info focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <Info className="size-3.5" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 text-balance">{entry.short}</TooltipContent>
    </Tooltip>
  );
}
