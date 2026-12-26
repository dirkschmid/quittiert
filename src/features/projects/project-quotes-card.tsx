"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ChevronDown, Link2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { QuoteSectionMeters } from "@/features/documents/quote-section-meters";
import type { DocumentStatusValue } from "@/features/documents/types";
import { setDocumentProject } from "./document-link-actions";
import { StatusDialog } from "./status-dialog";
import type { ProjectDetail } from "./detail";

/**
 * Angebot des Projekts: Nummer, Stand und Kontingente je Abschnitt wie im Dashboard. Ohne Angebot, aber mit passenden
 * Angeboten des Kunden: ein Satz und genau eine Aktion „Angebot zuordnen“ (DESIGN_PRINCIPLES §6). Gibt es nichts
 * zuzuordnen, erscheint die Karte nicht.
 */
export function ProjectQuotesCard({
  projectId,
  projectName,
  customerName,
  quotes,
  linkable,
}: {
  projectId: string;
  projectName: string;
  customerName: string;
  quotes: ProjectDetail["quotes"];
  linkable: ProjectDetail["linkable"];
}) {
  const [pending, start] = useTransition();
  if (quotes.length === 0 && linkable.length === 0) return null;

  const link = (quoteId: string) =>
    start(async () => {
      const r = await setDocumentProject(quoteId, projectId);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  if (quotes.length === 0)
    return (
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Angebot</CardTitle>
          <CardDescription>Ordnest du das Angebot zu, kommt das Budget von dort, und du rechnest nach Abschnitten ab wie im Angebot.</CardDescription>
        </CardHeader>
        <CardContent>
          {linkable.length === 1 ? (
            <Button variant="outline" size="sm" disabled={pending} onClick={() => link(linkable[0].id)}>
              {pending ? <Spinner /> : <Link2 />} <span className="num">{linkable[0].number}</span> zuordnen
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={pending}>
                  {pending ? <Spinner /> : <Link2 />} Angebot zuordnen <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {linkable.map((q) => (
                  <DropdownMenuItem key={q.id} onSelect={() => link(q.id)}>
                    <span className="num">{q.number}</span> {q.title !== q.number && <span className="md:truncate text-muted-foreground">{q.title}</span>}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </CardContent>
      </Card>
    );

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>{quotes.length === 1 ? "Angebot" : "Angebote"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {quotes.map((q) => (
          <div key={q.id} className="space-y-3">
            <div className="flex items-start gap-3">
              <Link href={`/angebote/${q.id}`} className="min-w-0 flex-1 text-sm hover:underline">
                <span className="num block font-medium">{q.number}</span>
                {q.title !== q.number && <span className="block text-muted-foreground">{q.title}</span>}
              </Link>
              <StatusBadge status={q.status as DocumentStatusValue} kind="QUOTE" />
            </div>
            {q.plan && (
              <Link href={`/angebote/${q.id}#${q.plan.planned ? "zahlungsplan" : "abschlaege"}`} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm hover:bg-muted/50">
                <span className="min-w-0">
                  <span className="font-medium">Abschläge</span> <span className="text-muted-foreground">{q.plan.text}</span>
                </span>
                {q.plan.due > 0 && (
                  <span className="shrink-0 text-status-overdue">
                    {q.plan.due === 1 ? "1 Abschlag fällig" : `${q.plan.due} Abschläge fällig`}
                  </span>
                )}
              </Link>
            )}
            {q.sections.length > 0 ? (
              <QuoteSectionMeters sections={q.sections} tracked />
            ) : (
              !q.binding && <p className="text-sm text-muted-foreground">Noch nicht angenommen. Sobald es angenommen ist, kommt das Budget des Projekts von hier.</p>
            )}
          </div>
        ))}
        {/* Zwischenstand für den Kunden, sobald es Stunden- oder Tagesabschnitte gibt */}
        {quotes.some((q) => q.binding && q.sections.length > 0) && <StatusDialog projectId={projectId} project={projectName} customer={customerName} quotes={quotes} />}
      </CardContent>
    </Card>
  );
}
