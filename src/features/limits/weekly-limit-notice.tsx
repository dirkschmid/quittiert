"use client";

import { useMemo } from "react";
import { TriangleAlert } from "lucide-react";
import { parseDecimal } from "@/lib/calc";
import { cn } from "@/lib/utils";
import { allocateHours, exceededWeeks, formatLimitHours, isoWeek, itemHours, minWeeksFor } from "./weekly-hours";

type DraftLike = {
  issueDate: string;
  serviceDateStart: string;
  serviceDateEnd: string;
  items: { unitCode: string; quantity: string }[];
};

/** Wochen, die der Entwurf über das Limit bringt, samt Stunden dieser Woche inklusive Entwurf. */
export function useLimitExceedance(draft: DraftLike, weeklyLimit: { limit: number; loads: Record<string, number> } | null) {
  return useMemo(() => {
    if (!weeklyLimit) return null;
    const hours = draft.items.reduce((s, it) => s + itemHours(it.unitCode, parseDecimal(it.quantity) || 0), 0);
    if (hours <= 0) return null;
    const end = draft.serviceDateEnd || draft.serviceDateStart || draft.issueDate;
    const start = draft.serviceDateStart || draft.serviceDateEnd || draft.issueDate;
    if (!start) return null;
    const over = exceededWeeks(weeklyLimit.loads, allocateHours(hours, start, end), weeklyLimit.limit);
    return over.length ? { over, hours, limit: weeklyLimit.limit, minWeeks: minWeeksFor(hours, weeklyLimit.limit) } : null;
  }, [draft.items, draft.issueDate, draft.serviceDateStart, draft.serviceDateEnd, weeklyLimit]);
}

export type LimitExceedance = NonNullable<ReturnType<typeof useLimitExceedance>>;

/** Hinweis (keine Sperre): Diese Rechnung bringt eine Woche über das hinterlegte Stundenlimit. */
export function WeeklyLimitNotice({ exceedance, className }: { exceedance: LimitExceedance; className?: string }) {
  const { over, limit, hours, minWeeks } = exceedance;
  return (
    <div role="status" className={cn("flex gap-3 rounded-lg border border-status-open/30 bg-status-open-bg p-3 text-sm", className)}>
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-open" aria-hidden />
      <div className="space-y-1">
        <p className="font-medium text-status-open">Wochenlimit von {formatLimitHours(limit)} h überschritten</p>
        <ul className="text-foreground">
          {over.map((w) => (
            <li key={w.week}>
              KW {isoWeek(w.week)}: <span className="num font-medium">{formatLimitHours(w.hours)} h</span> abgerechnet, <span className="num">{formatLimitHours(w.over)} h</span> über dem Limit
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground">
          Die Stunden verteilen sich über den Leistungszeitraum. Mit einem längeren Zeitraum (bei {formatLimitHours(hours)} h mindestens {minWeeks} {minWeeks === 1 ? "Woche" : "Wochen"}) belastet jede Woche
          weniger. Das ist nur ein Hinweis, du kannst trotzdem speichern.
        </p>
      </div>
    </div>
  );
}
