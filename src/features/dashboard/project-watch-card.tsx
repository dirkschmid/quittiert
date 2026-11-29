import Link from "next/link";
import { ArrowRightLeft, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconChip } from "@/components/ui/icon-chip";
import { Meter, type MeterTone } from "@/components/ui/meter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProjectWatch } from "@/features/documents/billing-watch";
import type { WatchTone } from "@/features/documents/billing-progress";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const BAR: Record<WatchTone, MeterTone> = { ok: "accent", near: "warn", over: "over" };
const TEXT: Record<WatchTone, string> = { ok: "text-muted-foreground", near: "text-status-open", over: "text-status-overdue" };
const NOTE: Record<WatchTone, string | null> = { ok: null, near: "fast ausgeschöpft", over: "überschritten" };

/**
 * Abrechnungs-Wächter: laufende Angebote mit Stunden- oder Tageskontingent. Balken je Abschnitt (Akzent, ab 80 %
 * Amber, über 100 % Rose, immer mit Text), offene Zeiten des Kunden mit Direktweg in „Monat abrechnen“.
 */
export function ProjectWatchCard({ projects }: { projects: ProjectWatch[] }) {
  if (!projects.length) return null;
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconChip icon={FolderKanban} />
          Laufende Projekte
        </CardTitle>
        <CardDescription>Kontingente aus deinen Angeboten: was schon abgerechnet ist und was noch offen liegt.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {projects.map((p) => (
          <div key={p.quoteId} className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <div className="min-w-0">
                <Link href={`/angebote/${p.quoteId}`} className="block truncate text-sm font-medium hover:underline">
                  {p.title}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {p.customer}
                  {p.number && <span className="num"> · {p.number}</span>}
                </p>
              </div>
              {p.openMinutes > 0 && (
                <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                  <Link href={`/angebote/${p.quoteId}?abrechnen=monat`}>
                    <ArrowRightLeft className="size-3.5" /> <span className="num">{num(p.openMinutes / 60)} h</span> offen abrechnen
                  </Link>
                </Button>
              )}
            </div>
            <ul className="space-y-2.5">
              {p.sections.map((s) => {
                const unit = s.unit === "DAY" ? "Tage" : "h";
                return (
                  <li key={s.key} className="space-y-1">
                    <div className="flex items-baseline gap-2 text-xs">
                      <span className="num text-muted-foreground">{s.key}</span>
                      <span className="min-w-0 flex-1 truncate">{s.title}</span>
                      <span className={cn("num shrink-0", TEXT[s.tone])}>
                        {num(s.billed)} von {num(s.planned)} {unit}
                        {NOTE[s.tone] && <span className="ml-1">· {NOTE[s.tone]}</span>}
                      </span>
                    </div>
                    <Meter value={s.billed} max={s.planned} tone={BAR[s.tone]} minVisible={3} label={`${s.key} ${s.title}: ${num(s.billed)} von ${num(s.planned)} ${unit} abgerechnet`} />
                  </li>
                );
              })}
            </ul>
            {p.tone === "over" && (
              <p className="rounded-lg bg-status-overdue-bg px-3 py-2 text-xs text-status-overdue">Mehr abgerechnet als angeboten: kurz mit dem Kunden sprechen?</p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
