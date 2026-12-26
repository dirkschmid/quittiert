"use client";

import Link from "next/link";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCurrency, formatDate } from "@/lib/format";
import type { ReportEntry } from "@/lib/reports";
import { cn } from "@/lib/utils";

export type Drill = { title: string; ref?: string; total: number; entries: ReportEntry[]; note?: string };

/** Die Buchungen hinter einer Berichtszeile, im Fenster rechts */
export function DrillDown({ drill, onClose }: { drill: Drill | null; onClose: () => void }) {
  return (
    <Sheet open={!!drill} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        {drill && (
          <>
            <SheetHeader className="border-b p-6">
              <SheetTitle>{drill.title}</SheetTitle>
              <SheetDescription>
                {drill.ref && <span className="num">{drill.ref} · </span>}
                <span className="num">{drill.entries.length}</span> {drill.entries.length === 1 ? "Eintrag" : "Einträge"} · <span className="num font-medium text-foreground">{formatCurrency(drill.total)}</span>
              </SheetDescription>
              {drill.note && <p className="text-xs text-muted-foreground">{drill.note}</p>}
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {drill.entries.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">Nichts in diesem Zeitraum.</p>
              ) : (
                <ul className="divide-y">
                  {[...drill.entries]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((e) => (
                      <li key={e.id}>
                        <Link href={e.href} className="flex items-center gap-3 px-6 py-3 text-sm transition-colors hover:bg-muted/40">
                          <span className="num w-20 shrink-0 text-xs text-muted-foreground">{formatDate(e.date)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="num block md:truncate font-medium">{e.title}</span>
                            <span className="block md:truncate text-xs text-muted-foreground">{e.detail}</span>
                          </span>
                          <span className={cn("amount", e.amount < 0 && "text-status-overdue")}>{formatCurrency(e.amount)}</span>
                        </Link>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
