"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BudgetProgress, newProjectState, ProjectDialog, type ProjectDialogState, ProjectStatusBadge } from "@/features/projects/project-components";
import type { ProjectRow } from "@/features/projects/queries";
import { CustomerFacts, CustomerHistoryView } from "./customer-history";
import { CustomerDialog } from "./customer-dialog";
import type { CustomerHistory } from "./history";
import type { CustomerRow } from "./queries";

/**
 * Kundenseite: was mit dem Kunden läuft (Verlauf, Projekte) und wie er zu erreichen ist. Bearbeitet wird im bekannten
 * Seitenfenster; so bleibt ein Klick in der Kundenliste ein Blick und kein versehentliches Bearbeiten.
 */
export function CustomerDetail({ customer: c, projects, history, showProjects = true }: { customer: CustomerRow; projects: ProjectRow[]; history: CustomerHistory | null; showProjects?: boolean }) {
  const [editOpen, setEditOpen] = useState(false);
  const [projectDialog, setProjectDialog] = useState<ProjectDialogState>(null);
  const name = c.companyName ?? c.contactName ?? c.customerNumber;
  const address = [c.street, [c.zip, c.city].filter(Boolean).join(" "), c.countryCode !== "DE" ? c.countryCode : null].filter(Boolean);
  const facts: [string, React.ReactNode][] = [
    ...(c.companyName && c.contactName ? ([["Ansprechpartner", c.contactName]] as [string, React.ReactNode][]) : []),
    ...(c.addressForm === "DU" || c.salutation ? ([["Ansprache", [c.addressForm === "DU" ? "Per Du" : "Per Sie", c.salutation && `„${c.salutation}“`].filter(Boolean).join(" · ")]] as [string, React.ReactNode][]) : []),
    ...(address.length ? ([["Anschrift", address.map((l) => <span key={l} className="block">{l}</span>)]] as [string, React.ReactNode][]) : []),
    ...(c.email ? ([["E-Mail", <a key="m" href={`mailto:${c.email}`} className="underline-offset-4 hover:underline">{c.email}</a>]] as [string, React.ReactNode][]) : []),
    ...(c.phone ? ([["Telefon", <a key="t" href={`tel:${c.phone.replace(/\s/g, "")}`} className="num underline-offset-4 hover:underline">{c.phone}</a>]] as [string, React.ReactNode][]) : []),
    ...(c.vatId ? ([["USt-IdNr.", <span key="v" className="num">{c.vatId}</span>]] as [string, React.ReactNode][]) : []),
    ...(c.leitwegId ? ([["Leitweg-ID", <span key="l" className="num">{c.leitwegId}</span>]] as [string, React.ReactNode][]) : []),
    ...(c.paymentTermDays != null ? ([["Zahlungsziel", <span key="z" className="num">{c.paymentTermDays} Tage</span>]] as [string, React.ReactNode][]) : []),
  ];

  return (
    <>
      <PageHeader
        title={name}
        crumb={name}
        back={{ href: "/kunden", label: "Zurück zu den Kunden" }}
        description={[c.customerNumber, c.city].filter(Boolean).join(" · ")}
        actions={
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil /> Bearbeiten
          </Button>
        }
        // Dafür kommt man her: gleich mit diesem Kunden weiterarbeiten
        bar={
          !c.archivedAt && (
            <>
              <Button variant="outline" asChild>
                <Link href={`/angebote/neu?kunde=${c.id}`}>
                  <Plus /> Angebot erstellen
                </Link>
              </Button>
              <Button asChild>
                <Link href={`/rechnungen/neu?kunde=${c.id}`}>
                  <Plus /> Rechnung schreiben
                </Link>
              </Button>
            </>
          )
        }
      />
      {c.archivedAt && (
        <p className="mb-6 text-sm text-muted-foreground">
          <Badge variant="outline">Archiviert</Badge> Der Kunde erscheint nicht mehr in Auswahllisten. Rechnungen und Zahlen bleiben erhalten.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        {/* Listen in der Karte ohne Innenabstand (DESIGN_PRINCIPLES §5), Kennzahlen darüber mit */}
        <Card className="gap-0 overflow-hidden py-0 shadow-none xl:col-span-2">
          <CardHeader className="pt-(--card-spacing)">
            <CardTitle>Verlauf</CardTitle>
          </CardHeader>
          {history && (
            <>
              <CardContent className="pt-4 pb-(--card-spacing)">
                <CustomerFacts data={history} />
              </CardContent>
              <CustomerHistoryView data={history} />
            </>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Kontakt</CardTitle>
            </CardHeader>
            <CardContent>
              {facts.length === 0 ? (
                <p className="text-sm text-muted-foreground">Noch keine Kontaktdaten. Unter „Bearbeiten“ trägst du sie ein.</p>
              ) : (
                <dl className="space-y-3 text-sm">
                  {facts.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {c.notes && (
                <div className="mt-4 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                  <p className="text-xs text-muted-foreground">Interne Notiz</p>
                  <p className="whitespace-pre-line">{c.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {showProjects && (
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>
                Projekte <span className="num font-normal text-muted-foreground">({projects.length})</span>
              </CardTitle>
              <CardAction>
                <Button variant="outline" size="sm" onClick={() => setProjectDialog(newProjectState(c.id))}>
                  <Plus /> Neues Projekt
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">Noch kein Projekt. Mit einem Projekt behältst du Stunden und Budget im Blick.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {projects.map((p) => (
                    <li key={p.id}>
                      <Link href={`/projekte/${p.id}`} className="block space-y-2 px-3 py-2.5 outline-none hover:bg-accent/40 focus-visible:bg-accent/60">
                        <span className="flex items-center gap-2">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden />
                          <span className="min-w-0 flex-1 text-sm md:truncate font-medium">{p.name}</span>
                          <ProjectStatusBadge status={p.status} />
                        </span>
                        <BudgetProgress project={p} compact />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          )}
        </div>
      </div>

      {/* Platz für die feste Leiste am Handy */}
      {!c.archivedAt && <div className="h-14 md:hidden" aria-hidden />}

      <CustomerDialog open={editOpen} onOpenChange={setEditOpen} customer={c} />
      <ProjectDialog state={projectDialog} customers={[{ id: c.id, name }]} onClose={() => setProjectDialog(null)} />
    </>
  );
}
