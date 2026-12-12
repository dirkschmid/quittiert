"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type GroupTone = "overdue" | "open" | "draft" | "paid";

const ICON_TONES: Record<GroupTone, string> = {
  overdue: "bg-status-overdue-bg text-status-overdue",
  open: "bg-status-open-bg text-status-open",
  draft: "bg-status-draft-bg text-status-draft",
  paid: "bg-status-paid-bg text-status-paid",
};
/** Kopfzeile leicht in der Statusfarbe getönt, Titel in der Statusfarbe (wie im Design-Entwurf). */
const HEAD_TONES: Record<GroupTone, string> = {
  overdue: "bg-status-overdue-bg/50",
  open: "bg-status-open-bg/50",
  draft: "bg-muted/50",
  paid: "bg-status-paid-bg/50",
};
const TITLE_TONES: Record<GroupTone, string> = {
  overdue: "text-status-overdue",
  open: "text-status-open",
  draft: "text-foreground",
  paid: "text-status-paid",
};
const SUM_TONES: Record<GroupTone, string> = {
  overdue: "text-status-overdue",
  open: "text-foreground",
  draft: "text-muted-foreground",
  paid: "text-muted-foreground",
};

/**
 * Gruppe einer Liste (z. B. „Überfällig · 3 · 6.489,68 €“). Titel und Summe in Space Grotesk wie die
 * Kartentitel und Kennzahlen im Dashboard. Gruppen lassen sich einklappen; Erledigtes startet zu.
 * Muss in einer Karte mit `p-0` liegen (DESIGN_PRINCIPLES §5).
 */
export function ListGroup({
  title,
  count,
  sum,
  tone,
  icon: Icon,
  defaultOpen = true,
  action,
  children,
}: {
  title: React.ReactNode;
  count: number;
  sum?: React.ReactNode;
  /** Knopf rechts neben der Kopfzeile (outline), etwa „Abrechnen“ für genau diese Gruppe; liegt außerhalb des Aufklapp-Knopfs */
  action?: React.ReactNode;
  tone: GroupTone;
  icon: React.ElementType;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <section className="border-t first:border-t-0">
      <div className={cn("flex items-center", HEAD_TONES[tone])}>
      <h3 className="min-w-0 flex-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className={cn("flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-6", action && "pr-2 sm:pr-3")}
        >
          <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", ICON_TONES[tone])}>
            <Icon className="size-3.5" aria-hidden />
          </span>
          <span className={cn("font-heading text-[0.9375rem] font-semibold tracking-tight whitespace-nowrap", TITLE_TONES[tone])}>{title}</span>
          <span className="num text-xs font-medium text-muted-foreground">{count}</span>
          {sum && <span className={cn("num font-heading ml-auto text-[0.9375rem] font-semibold tracking-tight whitespace-nowrap", SUM_TONES[tone])}>{sum}</span>}
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !sum && "ml-auto", !open && "-rotate-90")} aria-hidden />
        </button>
      </h3>
      {action && <div className="shrink-0 pr-4 sm:pr-6">{action}</div>}
      </div>
      <ul id={panelId} hidden={!open}>
        {children}
      </ul>
    </section>
  );
}
