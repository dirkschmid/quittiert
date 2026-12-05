import { Gauge } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Meter, type MeterTone } from "@/components/ui/meter";
import { cn } from "@/lib/utils";
import { formatLimitHours, isoWeek, minWeeksFor, type LimitLevel } from "./weekly-hours";
import type { WeeklyLimitOverview } from "./queries";

const BAR: Record<LimitLevel, string> = { ok: "bg-primary", near: "bg-status-open", over: "bg-status-overdue" };
const METER: Record<LimitLevel, MeterTone> = { ok: "accent", near: "warn", over: "over" };
const TEXT: Record<LimitLevel, string> = { ok: "text-foreground", near: "text-status-open", over: "text-status-overdue" };

/** Wochenlimit für abgerechnete Stunden: diese Woche als Balken, davor ein kleiner Verlauf. */
export function WeeklyLimitCard({ overview }: { overview: WeeklyLimitOverview }) {
  const { limit, current, weeks, unbilledHours, currentWeek } = overview;
  const scale = Math.max(limit * 1.25, ...weeks.map((w) => w.hours));
  const unbilledTooMuch = unbilledHours > Math.max(0, current.remaining) + 0.005;

  return (
    <Card className="mb-6 shadow-none">
      <CardContent className="flex flex-wrap items-stretch gap-x-10 gap-y-5">
        <div className="min-w-56 flex-1 basis-64">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
            <Gauge className="size-3.5" aria-hidden /> Wochenlimit · KW {isoWeek(currentWeek)}
          </div>
          <p className={cn("num mt-1 font-heading text-3xl font-medium tracking-[-0.04em]", TEXT[current.level])}>
            {formatLimitHours(current.used)} <span className="text-lg font-semibold text-muted-foreground">von {formatLimitHours(limit)} h abgerechnet</span>
          </p>
          <Meter value={current.used} max={limit} size="md" tone={METER[current.level]} label="Abgerechnete Stunden diese Woche" className="mt-3" />
          <p className="mt-2 text-sm text-muted-foreground">
            {current.level === "over"
              ? `${formatLimitHours(-current.remaining)} h über dem Limit.`
              : current.remaining === 0
                ? "Limit genau erreicht."
                : `Noch ${formatLimitHours(current.remaining)} h frei.`}{" "}
            Gezählt werden Stunden aus Rechnungen, verteilt über den Leistungszeitraum.
          </p>
          {unbilledHours > 0 && (
            <p className="mt-2 text-sm">
              Noch nicht abgerechnet: <span className="num font-medium">{formatLimitHours(unbilledHours)} h</span> abrechenbar.{" "}
              {unbilledTooMuch && (
                <span className="text-status-open">
                  Das passt nicht mehr in diese Woche. Rechne es über einen Leistungszeitraum von mindestens {minWeeksFor(unbilledHours, limit)} Wochen ab.
                </span>
              )}
            </p>
          )}
        </div>

        <figure className="shrink-0 max-sm:w-full">
          <figcaption className="mb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">Letzte Wochen</figcaption>
          <div className="relative flex h-24 items-end gap-1.5" role="img" aria-label={`Abgerechnete Stunden pro Woche, Limit ${formatLimitHours(limit)} h`}>
            <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-foreground/30" style={{ bottom: `${(limit / scale) * 100}%` }} aria-hidden />
            {weeks.map((w) => (
              <div key={w.week} className="flex h-full w-7 flex-col items-center justify-end gap-1" title={`KW ${isoWeek(w.week)}: ${formatLimitHours(w.hours)} h`}>
                <div className={cn("w-full rounded-sm", w.hours > 0 ? BAR[w.level] : "bg-muted", w.week === currentWeek ? "" : "opacity-60")} style={{ height: `${Math.max(2, (w.hours / scale) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5">
            {weeks.map((w) => (
              <span key={w.week} className={cn("num w-7 text-center text-[10px] text-muted-foreground", w.week === currentWeek && "font-bold text-foreground")}>
                {isoWeek(w.week)}
              </span>
            ))}
          </div>
        </figure>
      </CardContent>
    </Card>
  );
}
