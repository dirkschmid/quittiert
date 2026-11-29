"use client";

import { TriangleAlert } from "lucide-react";
import { HelpHint } from "@/components/help/help-hint";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatCurrency } from "@/lib/format";
import type { SmallBusinessForecast } from "@/lib/small-business-guard";
import { cn } from "@/lib/utils";

/**
 * Kleinunternehmer-Grenze im Festschreiben-Dialog: ab 80 % ruhig, darüber klar mit Schnellweg zur Regelbesteuerung.
 * Blockiert nichts; die Entscheidung bleibt bei dir.
 */
export function SmallBusinessNotice({ forecast, onSwitch, switching }: { forecast: SmallBusinessForecast; onSwitch: () => void; switching: boolean }) {
  if (forecast.state === "ok") return null;
  const parts = (
    <span className="num block text-xs">
      Eingegangen {formatCurrency(forecast.received)} · offen {formatCurrency(forecast.open)} · diese Rechnung {formatCurrency(forecast.invoice)}
    </span>
  );
  if (forecast.state === "near")
    return (
      <div className="rounded-md bg-muted p-2.5 text-foreground">
        <p>
          Kleinunternehmer-Grenze: mit dieser Rechnung <span className="num font-medium">{formatCurrency(forecast.total)}</span> von <span className="num">{formatCurrency(forecast.limit)}</span> in {forecast.year}.{" "}
          <HelpHint id="kleinunternehmer-grenzen" className="-my-1" />
        </p>
        {parts}
      </div>
    );
  return (
    <div className={cn("space-y-2 rounded-md border border-status-overdue/30 bg-status-overdue-bg p-2.5 text-status-overdue")} role="alert">
      <p className="flex items-start gap-1.5 font-medium">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        {forecast.reason === "prior"
          ? `Dein Umsatz ${forecast.year - 1} lag über 25.000 € (${formatCurrency(forecast.priorYear)}). In ${forecast.year} giltst du nicht mehr als Kleinunternehmer.`
          : `Mit dieser Rechnung überschreitest du 100.000 € (${formatCurrency(forecast.total)}). Ab diesem Umsatz gilt die Regelbesteuerung.`}
      </p>
      <p className="text-foreground/80">Diese Rechnung muss deshalb Umsatzsteuer ausweisen. Stell auf Regelbesteuerung um, die App rechnet die Positionen mit Umsatzsteuer neu.</p>
      {forecast.reason === "current" && <span className="text-foreground/70">{parts}</span>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="outline" onClick={onSwitch} disabled={switching} className="bg-background">
          {switching && <Spinner />} Auf Regelbesteuerung umstellen
        </Button>
        <span className="inline-flex items-center gap-1 text-xs text-foreground/70">
          Was heißt das? <HelpHint id="kleinunternehmer-grenzen" />
        </span>
      </div>
    </div>
  );
}
