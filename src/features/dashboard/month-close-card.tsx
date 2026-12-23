import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import { ConfirmReceiptsButton } from "./confirm-receipts-button";
import { ReserveSheet } from "./reserve-sheet";
import type { DashboardData } from "./types";

/**
 * Monatsabschluss: eine schlanke Karte vom 1. bis 10. Offene Punkte führen direkt hin; „Alle Belege da“ bestätigst du
 * mit einem Knopf. Ist alles erledigt, bleibt nur eine ruhige Zeile mit den Kennzahlen des Monats und einem dezenten Häkchen.
 */
export function MonthCloseCard({ close }: { close: NonNullable<DashboardData["monthClose"]> }) {
  if (close.allDone)
    return (
      <p className="flex items-center gap-2 px-1 text-sm text-muted-foreground" role="status">
        <CheckCircle2 className="size-4 shrink-0 text-status-paid" aria-hidden />
        <span className="num">{close.summary}</span>
      </p>
    );
  return (
    <Card className="@container gap-0 py-0 shadow-none">
      <CardContent className="flex flex-col gap-4 p-6 @2xl:flex-row @2xl:items-start @2xl:gap-8">
        <div className="flex shrink-0 items-center gap-3 @2xl:w-56">
          <ProgressRing value={close.done} max={close.checks.length} label={`${close.monthLabel}: ${close.done} von ${close.checks.length} erledigt`} />
          <div>
            <p className="font-heading text-base font-semibold">{close.monthLabel} abschließen</p>
            <p className="num text-sm text-muted-foreground">
              {close.done} von {close.checks.length} erledigt
            </p>
          </div>
        </div>
        <ul className="grid grid-cols-1 flex-1 gap-x-8 gap-y-2 @lg:grid-cols-2">
          {close.checks.map((c) => {
            const body = (
              <>
                {c.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-paid" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm", c.done && "text-muted-foreground")}>{c.label}</span>
                  {c.detail && <span className="num block text-xs text-muted-foreground">{c.detail}</span>}
                </span>
                {!c.done && c.href && <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-hidden />}
              </>
            );
            return (
              <li key={c.id}>
                {!c.done && c.href ? (
                  <Link href={c.href} className="-mx-2 flex items-start gap-2.5 rounded-md px-2 py-1 outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
                    {body}
                  </Link>
                ) : (
                  <div className="-mx-2 flex items-start gap-2.5 px-2 py-1">
                    {body}
                    {!c.done && c.id === "reserve" && close.reserveSheet && <ReserveSheet taxReserve={close.reserveSheet} label="Zurücklegen" className="tap-target -my-1 h-7 px-2 text-xs" />}
                    {/* Was nie hochgeladen wurde, sieht quittiert nicht: Diesen Punkt bestätigst du selbst */}
                    {!c.done && c.id === "complete" && <ConfirmReceiptsButton month={close.month} monthLabel={close.monthLabel} />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
