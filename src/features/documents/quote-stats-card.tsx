import { Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { IconChip } from "@/components/ui/icon-chip";
import { Meter } from "@/components/ui/meter";
import { formatCurrency } from "@/lib/format";
import type { QuoteStats } from "./follow-up";

/** Annahmequote des Jahres über der Angebotsliste: Quote, Volumen und die häufigsten Absagegründe. */
export function QuoteStatsCard({ stats }: { stats: QuoteStats }) {
  if (stats.decided === 0 && stats.open === 0) return null;
  const pct = stats.rate === null ? null : Math.round(stats.rate * 100);
  return (
    <Card className="mb-6 gap-0 py-0 shadow-none">
      <CardContent className="flex flex-col gap-4 p-5 sm:p-6 md:flex-row md:items-center md:gap-8">
        <div className="flex shrink-0 items-center gap-3 md:w-60">
          <IconChip icon={Target} />
          <div>
            <p className="text-sm text-muted-foreground">Annahmequote {stats.year}</p>
            <p className="num font-heading text-2xl font-medium tracking-[-0.04em]">{pct === null ? "–" : `${pct} %`}</p>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {pct !== null && <Meter value={stats.accepted} max={stats.decided} tone="accent" label={`Annahmequote ${pct} %`} />}
          <p className="num text-sm text-muted-foreground">
            {stats.decided === 0
              ? "Noch keine Antwort auf deine Angebote dieses Jahres."
              : `${stats.accepted} von ${stats.decided} entschiedenen Angeboten angenommen${stats.acceptedVolume > 0 ? `, ${formatCurrency(stats.acceptedVolume)}` : ""}.`}
            {stats.open > 0 && ` ${stats.open} noch offen (${formatCurrency(stats.openVolume)}).`}
            {stats.superseded > 0 && ` ${stats.superseded} ${stats.superseded === 1 ? "ersetzte Fassung zählt" : "ersetzte Fassungen zählen"} nicht mit.`}
          </p>
          {stats.reasons.length > 0 && (
            <ul className="flex flex-wrap items-center gap-1.5" aria-label="Absagegründe">
              {/* Ohne Überschrift war „Kein Grund angegeben 1“ rätselhaft */}
              <li className="text-xs text-muted-foreground" aria-hidden>
                Absagegründe:
              </li>
              {stats.reasons.map((r) => (
                <li key={r.key ?? "none"}>
                  <Badge variant="neutral" className="font-normal">
                    {r.label} <span className="num font-semibold">{r.count}</span>
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
