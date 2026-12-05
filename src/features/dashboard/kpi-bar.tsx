import { Hourglass, TrendingUp, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { IconChip } from "@/components/ui/icon-chip";
import { AnimatedCurrency } from "@/components/animated-currency";
import { formatCurrency, formatPercentChange } from "@/lib/format";
import { COMPARE_FROM_DAY } from "./constants";
import { cn } from "@/lib/utils";
import { ReserveSheet } from "./reserve-sheet";
import { HelpHint } from "@/components/help/help-hint";
import type { DashboardData } from "./types";

function Label({ children, icon, className, chipClassName }: { children: React.ReactNode; icon?: React.ElementType; className?: string; chipClassName?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-sm text-muted-foreground", className)}>
      {icon && <IconChip icon={icon} className={chipClassName} />}
      {children}
    </p>
  );
}

function Value({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("num font-heading text-[2.25rem] leading-none font-medium tracking-[-0.045em]", className)}>{children}</p>;
}

const signed = (v: number) => `${v < 0 ? "+" : "−"} ${formatCurrency(Math.abs(v))}`;

/**
 * Drei Karten: Umsatz, was dir wirklich bleibt, was noch offen ist. Der Monatsumsatz ist die eine Markenfläche (Limette)
 * der App; sonst Farbe nur bei Überfälligem. Auf Limette steht Schwarz, nie Grau (Grau erreicht dort keine 4,5:1).
 */
export function KpiBar({ data }: { data: DashboardData }) {
  const { revenue, available, receivables, taxReserve } = data;
  const { prevNetToDate } = revenue;
  const comparison =
    prevNetToDate === null
      ? `Vergleich zum Vormonat ab dem ${COMPARE_FROM_DAY}.`
      : prevNetToDate > 0
        ? `${formatPercentChange((revenue.net - prevNetToDate) / prevNetToDate)} zum Vormonat bis heute`
        : "Vormonat bis heute ohne Umsatz";
  // Abzüge nur zeigen, wenn es welche gibt: sonst wiederholt die Liste nur den großen Betrag
  const showVat = !available.smallBusiness || available.vat !== 0;
  const showBreakdown = available.reservePercent > 0 || showVat;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <Card className="gap-0 bg-lime py-0 text-lime-foreground shadow-none ring-0">
        <CardContent className="flex flex-col gap-3 p-6">
          <Label icon={TrendingUp} className="text-lime-foreground/80" chipClassName="bg-lime-foreground/10 text-lime-foreground">
            Netto-Umsatz {revenue.label}
          </Label>
          <Value>
            <AnimatedCurrency value={revenue.net} />
          </Value>
          <p className="num text-sm text-lime-foreground/80">
            {comparison}
            <span className="block">
              {revenue.prevMonthLabel} gesamt {formatCurrency(revenue.prevNet)}
            </span>
          </p>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 p-6">
          <div className="flex items-center gap-1">
            <Label icon={Wallet}>Verfügbares Netto {available.year}</Label>
            <HelpHint id="verfuegbares-netto" />
          </div>
          <Value className={cn(available.amount < 0 && "text-status-overdue")}>
            <AnimatedCurrency value={available.amount} />
          </Value>
          {showBreakdown ? (
            <dl className="num space-y-0.5 text-sm text-muted-foreground [&_dd]:whitespace-nowrap">
              <div className="flex justify-between gap-4">
                <dt>Überschuss (EÜR)</dt>
                <dd>{formatCurrency(available.profit)}</dd>
              </div>
              {available.reservePercent > 0 && (
                <div className="flex justify-between gap-4">
                  <dt>
                    Steuer-Rücklage <span className="whitespace-nowrap">{available.reservePercent} %</span>
                  </dt>
                  <dd>{signed(available.reserve)}</dd>
                </div>
              )}
              {showVat && (
                <div className="flex justify-between gap-4">
                  <dt>{available.vat < 0 ? "Vorsteuer-Überhang" : "Darin enthaltene USt"}</dt>
                  <dd>{signed(available.vat)}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Überschuss (EÜR) im laufenden Jahr</p>
          )}
          {taxReserve && <ReserveSheet taxReserve={taxReserve} />}
        </CardContent>
      </Card>

      <Card className="gap-0 py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 p-6">
          <Label icon={Hourglass}>Offene Forderungen</Label>
          <Value>
            <AnimatedCurrency value={receivables.total} />
          </Value>
          <p className="num text-sm text-muted-foreground">
            {receivables.count === 0 ? "Alles bezahlt" : `${receivables.count} ${receivables.count === 1 ? "Rechnung" : "Rechnungen"}`}
            {receivables.partialCount > 0 && `, ${receivables.partialCount} teilbezahlt`}
            {receivables.overdueCount > 0 && (
              <span className="mt-0.5 flex items-center gap-1.5 font-medium text-status-overdue">
                <span className="size-1.5 rounded-full bg-status-overdue" aria-hidden />
                {formatCurrency(receivables.overdueTotal)} überfällig
              </span>
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
