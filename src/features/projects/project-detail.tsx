"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Timer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EntryForm, entryToForm } from "@/features/time/entry-form";
import type { TimeEntryRow, TrackerContext } from "@/features/time/queries";
import { formatHours } from "@/lib/duration";
import { formatCurrency, formatDate } from "@/lib/format";
import type { ProjectDetail } from "./detail";
import { BudgetProgress, ProjectDialog, type ProjectDialogState, projectToState, ProjectStatusBadge } from "./project-components";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

/**
 * Projektseite: Budget und was das Projekt einbringt, darunter alle Zeiten nach Monat und die Rechnungen, in die sie
 * geflossen sind. Bearbeitet wird im bekannten Projektdialog. Ein Klick auf eine Zeit verhält sich wie in der
 * Zeiterfassung: Abgerechnete öffnen ihre Rechnung, alle anderen den Dialog „Zeiteintrag bearbeiten“.
 */
export function ProjectDetailView({ data, rows, ctx }: { data: ProjectDetail; rows: TimeEntryRow[]; ctx: TrackerContext }) {
  const p = data.project;
  const [dialog, setDialog] = useState<ProjectDialogState>(null);
  const [editing, setEditing] = useState<TimeEntryRow | null>(null);
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  // Auch abgeschlossene Projekte müssen im Dialog auswählbar bleiben, sonst wäre das Projektfeld leer
  const editCtx = useMemo(
    () => (ctx.projects.some((x) => x.id === p.id) ? ctx : { ...ctx, projects: [...ctx.projects, { id: p.id, name: p.name, color: p.color, customerId: p.customerId, hourlyRate: p.hourlyRate, status: p.status }] }),
    [ctx, p],
  );
  const discount = data.invoicedEntryValue - data.invoicedNet;
  const [allMonths, setAllMonths] = useState(false);
  const months = useMemo(() => {
    const m = new Map<string, typeof data.entries>();
    for (const e of data.entries) m.set(e.date.slice(0, 7), [...(m.get(e.date.slice(0, 7)) ?? []), e]);
    return [...m.entries()];
  }, [data]);

  const facts = [
    { label: "Erfasst", value: formatHours(p.minutes), hint: p.minutes ? `${Math.round((p.billableMinutes / p.minutes) * 100)} % abrechenbar` : null },
    { label: "Berechnet", value: formatCurrency(data.invoicedNet), hint: "netto, laut Rechnungen" },
    { label: "Noch nicht abgerechnet", value: formatCurrency(data.openValue), hint: data.openMinutes ? formatHours(data.openMinutes) : null },
    {
      label: "Effektiver Stundensatz",
      value: data.effectiveRate != null ? `${formatCurrency(data.effectiveRate)}/h` : "–",
      // Neben den vereinbarten Satz gestellt, damit „lohnt sich das?“ ohne Rechnen beantwortet ist
      hint: data.effectiveRate == null ? "noch nichts abgerechnet" : p.hourlyRate ? `vereinbart ${formatCurrency(p.hourlyRate)}/h` : "über alle erfassten Stunden",
    },
  ];

  return (
    <>
      <PageHeader
        title={p.name}
        crumb={p.name}
        description={p.customerName}
        actions={
          <>
            <Button variant="ghost" asChild>
              <Link href={`/kunden/${p.customerId}`}>Zum Kunden</Link>
            </Button>
            <Button variant="outline" onClick={() => setDialog(projectToState(p))}>
              <Pencil /> Bearbeiten
            </Button>
          </>
        }
      />

      <div className="space-y-6">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="size-3 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden /> Budget
            </CardTitle>
            <CardAction>
              <ProjectStatusBadge status={p.status} />
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-5">
            <BudgetProgress project={p} />
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {facts.map((f) => (
                <div key={f.label} className="min-w-0 rounded-lg border px-3 py-2.5">
                  <dt className="text-xs text-muted-foreground">{f.label}</dt>
                  <dd className="num text-base font-semibold">{f.value}</dd>
                  {f.hint && <dd className="num text-xs text-muted-foreground">{f.hint}</dd>}
                </div>
              ))}
            </dl>
            {/* Ohne diesen Satz widersprechen sich „Wert“ der Zeiten und das Berechnete scheinbar */}
            {Math.abs(discount) >= 1 && (
              <p className="num rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
                Die abgerechneten Zeiten sind {formatCurrency(data.invoicedEntryValue)} wert (Stunden × Satz), berechnet hast du {formatCurrency(data.invoicedNet)} netto.{" "}
                {discount > 0
                  ? `${formatCurrency(discount)} sind nicht in Rechnung gestellt, etwa als Nachlass oder weil eine Pauschale vereinbart war.`
                  : `Das sind ${formatCurrency(-discount)} mehr, etwa durch eine Pauschale oder weitere Positionen auf der Rechnung.`}
              </p>
            )}
            {p.description && <p className="text-sm whitespace-pre-line text-muted-foreground">{p.description}</p>}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          <Card className="gap-0 overflow-hidden py-0 shadow-none lg:col-span-2">
            <CardHeader className="border-b pt-(--card-spacing)">
              <CardTitle>Zeiten</CardTitle>
              <CardAction>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/zeiterfassung">
                    <Timer /> Zeit erfassen
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            {months.length === 0 ? (
              <CardContent className="py-6 text-sm text-muted-foreground">Noch keine Zeiten auf diesem Projekt. Wähle es beim Erfassen unter „Kunde / Projekt“.</CardContent>
            ) : (
              (allMonths ? months : months.slice(0, 3)).map(([key, list]) => (
                <section key={key} aria-label={`${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`}>
                  <h3 className="flex items-center justify-between bg-muted/40 px-4 py-2 text-sm font-medium">
                    <span>
                      {MONTHS[Number(key.slice(5, 7)) - 1]} {key.slice(0, 4)}
                    </span>
                    <span className="num text-muted-foreground">{formatHours(list.reduce((s, e) => s + e.minutes, 0))}</span>
                  </h3>
                  <ul className="divide-y">
                    {list.map((e) => {
                      const row = rowById.get(e.id);
                      const title = e.description || "Ohne Beschreibung";
                      return (
                        <li key={e.id} className="relative flex items-start gap-3 px-4 py-2.5 text-sm hover:bg-accent/40">
                          <span className="num w-12 shrink-0 text-muted-foreground">{formatDate(e.date).slice(0, 6)}</span>
                          <span className="min-w-0 flex-1">
                            {/* Ganze Zeile klickbar, wie in der Zeiterfassung */}
                            {e.invoice ? (
                              <Link href={`/rechnungen/${e.invoice.id}`} className="block outline-none after:absolute after:inset-0 focus-visible:underline">
                                {title}
                              </Link>
                            ) : row ? (
                              <button type="button" onClick={() => setEditing(row)} className="block w-full text-left outline-none after:absolute after:inset-0 focus-visible:underline">
                                {title}
                              </button>
                            ) : (
                              <span className="block">{title}</span>
                            )}
                            <span className="block text-xs text-muted-foreground">
                              {!e.billable ? "nicht abrechenbar" : e.invoice ? (e.invoice.draft ? "im Rechnungsentwurf" : `abgerechnet mit ${e.invoice.number}`) : "noch nicht abgerechnet"}
                            </span>
                          </span>
                          <span className="num shrink-0 text-right">
                            <span className="block font-medium">{hm(e.minutes)}</span>
                            {e.amount > 0 && (
                              <span className="block text-xs text-muted-foreground" title="Wert: Stunden × Satz">
                                {formatCurrency(e.amount)}
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            )}
            {months.length > 3 && (
              <div className="border-t px-4 py-2">
                <Button variant="ghost" size="sm" onClick={() => setAllMonths(!allMonths)}>
                  {allMonths ? "Nur die letzten drei Monate" : `Alle ${months.length} Monate anzeigen`}
                </Button>
              </div>
            )}
          </Card>

          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Rechnungen</CardTitle>
            </CardHeader>
            <CardContent>
              {data.invoices.length === 0 ? (
                <p className="text-sm text-muted-foreground">Noch keine Zeiten aus diesem Projekt abgerechnet. Das geht in der Zeiterfassung mit „Offene Zeiten abrechnen“.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {data.invoices.map((i) => (
                    <li key={i.id}>
                      <Link href={`/rechnungen/${i.id}`} className="flex items-center gap-3 px-3 py-2 text-sm outline-none hover:bg-accent/40 focus-visible:bg-accent/60">
                        <span className="min-w-0 flex-1">
                          <span className="num block font-medium">{i.number ?? "Entwurf"}</span>
                          <span className="num block text-xs text-muted-foreground">
                            {formatDate(i.issueDate)}
                            {i.share < 0.999 && ` · ${Math.round(i.share * 100)} % aus diesem Projekt`}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <span className="num font-medium">{formatCurrency(i.gross)}</span>
                          <StatusBadge status={i.status} kind="INVOICE" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Zeiteintrag bearbeiten</DialogTitle>
            <DialogDescription>Änderungen gelten sofort. Bereits abgerechnete Einträge bleiben gesperrt.</DialogDescription>
          </DialogHeader>
          {editing && <EntryForm key={editing.id} ctx={editCtx} entryId={editing.id} initial={entryToForm(editing)} onDone={() => setEditing(null)} layout="stack" />}
        </DialogContent>
      </Dialog>

      <ProjectDialog state={dialog} customers={[{ id: p.customerId, name: p.customerName }]} onClose={() => setDialog(null)} />
    </>
  );
}
