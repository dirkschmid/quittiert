import Link from "next/link";
import { ArrowRightLeft, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconChip } from "@/components/ui/icon-chip";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProjectWatch } from "@/features/documents/billing-watch";
import { QuoteSectionMeters } from "@/features/documents/quote-section-meters";

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

/**
 * Abrechnungs-Wächter: laufende Angebote mit Stunden- oder Tageskontingent. Balken je Abschnitt (Akzent, ab 80 %
 * Amber, über 100 % Rose, immer mit Text), erfasst je Abschnitt wie auf der Projektseite, „Abrechnen“ führt ins Projekt (sonst ins Angebot).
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
        <CardDescription>Kontingente aus deinen Angeboten: was erfasst ist und was davon schon abgerechnet.</CardDescription>
      </CardHeader>
      {/* Projekte nebeneinander, wo die Karte breit genug ist, sonst untereinander */}
      <CardContent className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-[repeat(auto-fit,minmax(min(20rem,100%),1fr))]">
        {projects.map((p) => (
          <div key={p.quoteId} className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <div className="min-w-0">
                <Link href={p.project ? `/projekte/${p.project.id}` : `/angebote/${p.quoteId}`} className="block md:truncate text-sm font-medium hover:underline">
                  {p.project?.name ?? p.title}
                </Link>
                <p className="md:truncate text-xs text-muted-foreground">
                  {p.customer}
                  {p.number && <span className="num"> · {p.number}</span>}
                </p>
              </div>
              {p.openMinutes > 0 && (
                // Hauptort fürs Abrechnen ist das Projekt (E2); ohne Projekt das Angebot
                <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                  <Link href={p.project ? `/projekte/${p.project.id}?abrechnen` : `/angebote/${p.quoteId}?abrechnen=monat`}>
                    <ArrowRightLeft className="size-3.5" /> Abrechnen <span className="num text-muted-foreground">{num(p.openMinutes / 60)} h offen</span>
                  </Link>
                </Button>
              )}
            </div>
            <QuoteSectionMeters sections={p.sections} tracked />
            {p.tone === "over" && (
              <p className="rounded-lg bg-status-overdue-bg px-3 py-2 text-xs text-status-overdue">Mehr erfasst oder abgerechnet als angeboten: kurz mit dem Kunden sprechen?</p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
