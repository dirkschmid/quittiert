"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Collapsible } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Progressive Disclosure (DESIGN_PRINCIPLES §2): seltene Felder liegen eingeklappt,
 * die Kopfzeile verrät über `summary`, was drin steht. `forceOpen` (z. B. bei Fehlern) klappt auf.
 */
export function Disclosure({
  title,
  summary,
  icon: Icon,
  defaultOpen = false,
  forceOpen = false,
  variant = "card",
  className,
  children,
}: {
  title: React.ReactNode;
  summary?: React.ReactNode;
  icon?: React.ElementType;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  /** card: eigener Rahmen · plain: nur Trennlinie (innerhalb einer Karte) */
  variant?: "card" | "plain";
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const isOpen = open || forceOpen;
  return (
    <Collapsible.Root open={isOpen} onOpenChange={setOpen} className={cn(variant === "card" ? "rounded-xl border bg-card" : "border-t", className)}>
      <Collapsible.Trigger
        className={cn(
          "group flex w-full items-center gap-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
          variant === "card" ? "rounded-xl px-4 py-3" : "rounded-md py-3",
        )}
      >
        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-90" aria-hidden />
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
        <span className="min-w-0 truncate font-medium">{title}</span>
        {summary && !isOpen && <span className="ml-auto max-w-[60%] shrink-0 truncate pl-2 text-xs text-muted-foreground">{summary}</span>}
      </Collapsible.Trigger>
      {/* forceMount: eingeklappte (unkontrollierte) Felder bleiben im Formular und gehen beim Speichern nicht verloren */}
      <Collapsible.Content forceMount className={cn("overflow-hidden data-[state=closed]:hidden data-[state=open]:animate-collapsible-down", variant === "card" ? "px-4 pt-1 pb-4" : "pt-1 pb-4")}>
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
