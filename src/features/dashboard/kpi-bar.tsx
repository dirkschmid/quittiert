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
  return <p className={cn("num font-heading text-[2.25rem] leading-none lg:text-[1.625rem] xl:text-[2.25rem] font-medium tracking-[-0.045em]", className)}>{children}</p>;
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

  const breakdown = showBreakdown ? (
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
  ) : null;
  // Unter lg: Umsatz über die ganze Breite, die zwei anderen nebeneinander, damit der Handlungsbedarf nicht weit nach unten rutscht
  const small = "max-lg:text-[clamp(1.0625rem,5.4vw,1.75rem)]";
  const pad = "p-6 max-sm:p-4 lg:max-xl:p-5";

  return (
    <div className="grid grid-cols-2 gap-4 max-sm:gap-3 lg:grid-cols-3">
      <Card className="col-span-2 gap-0 bg-lime py-0 text-lime-foreground shadow-none ring-0 lg:col-span-1">
        <CardContent className={cn("flex flex-col gap-3", pad)}>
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
        <CardContent className={cn("flex flex-col gap-3", pad)}>
          <div className="flex items-center gap-1">
            <Label icon={Wallet} className="max-sm:[&>span:first-child]:hidden">Verfügbares Netto {available.year}</Label>
            <HelpHint id="verfuegbares-netto" />
          </div>
          <Value className={cn(small, available.amount < 0 && "text-status-overdue")}>
            <AnimatedCurrency value={available.amount} />
          </Value>
          {showBreakdown ? (
            // Handy und mittlere Bildschirme: Der Rechenweg passt nicht in die schmale Karte und steht im Fenster hinter dem Knopf
            <>
              <p className="text-sm text-muted-foreground sm:max-lg:hidden xl:hidden">{available.reservePercent > 0 ? (showVat ? "nach Rücklage und USt" : "nach Rücklage") : "nach USt"}</p>
              <div className="max-sm:hidden lg:max-xl:hidden">{breakdown}</div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Überschuss (EÜR) im laufenden Jahr</p>
          )}
          {taxReserve ? (
            <ReserveSheet taxReserve={taxReserve} breakdown={breakdown} />
          ) : (
            breakdown && <ReserveSheet taxReserve={null} breakdown={breakdown} className="self-start sm:max-lg:hidden xl:hidden" />
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 py-0 shadow-none">
        <CardContent className={cn("flex flex-col gap-3", pad)}>
          <Label icon={Hourglass} className="max-sm:[&>span:first-child]:hidden">Offene Forderungen</Label>
          <Value className={small}>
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
