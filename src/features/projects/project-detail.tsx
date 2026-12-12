"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Pencil, Receipt, Timer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BillTimeDialog } from "@/features/time/bill-time-dialog";
import { EntryForm, entryToForm } from "@/features/time/entry-form";
import type { TimeEntryRow, TrackerContext } from "@/features/time/queries";
import { formatHours } from "@/lib/duration";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProjectDetail } from "./detail";
import { BudgetProgress, ProjectDialog, type ProjectDialogState, projectToState, ProjectStatusBadge } from "./project-components";
import { groupByActivity, groupByMonth } from "./time-summary";

const MONTHS_SHORT = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

/**
 * Projektseite: Budget und was das Projekt einbringt, darunter alle Zeiten nach Monat und die Rechnungen, in die sie
 * geflossen sind. Bearbeitet wird im bekannten Projektdialog. Ein Klick auf eine Zeit verhält sich wie in der
 * Zeiterfassung: Abgerechnete öffnen ihre Rechnung, alle anderen den Dialog „Zeiteintrag bearbeiten“.
 * Abgerechnet wird direkt hier: oben alles Offene, an jedem Monat nur dieser Monat. Ganz abgerechnete Monate sind
 * eingeklappt, damit das Offene oben steht.
 */
export function ProjectDetailView({ data, rows, ctx, smallBusiness, openBilling }: { data: ProjectDetail; rows: TimeEntryRow[]; ctx: TrackerContext; smallBusiness: boolean; openBilling?: boolean }) {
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
  const months = useMemo(() => groupByMonth(data.entries), [data]);
  const activities = useMemo(() => groupByActivity(data.entries), [data]);
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const toggleMonth = (key: string) =>
    setToggled((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  const monthName = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
  // Archivierte Kunden fehlen in der Auswahl der Zeiterfassung; für den Dialog reicht dieser eine Kunde
  const billCtx = { customers: [ctx.customers.find((c) => c.id === p.customerId) ?? { id: p.customerId, name: p.customerName, shortCode: null }] };
  const billDialog = (trigger: React.ReactNode, month?: string, defaultOpen?: boolean) => (
    <BillTimeDialog ctx={billCtx} initialCustomerId={p.customerId} initialProjectId={p.id} initialMonth={month} defaultOpen={defaultOpen} smallBusiness={smallBusiness} trigger={trigger} />
  );

  const facts = [
    { label: "Erfasst", value: formatHours(p.minutes), hint: p.minutes ? `${Math.round((p.billableMinutes / p.minutes) * 100)} % abrechenbar` : null },
    { label: "Berechnet", value: formatCurrency(data.invoicedNet), hint: "netto, laut Rechnungen" },
    { label: "Noch nicht abgerechnet", value: formatCurrency(data.openValue), hint: data.openMinutes ? formatHours(data.openMinutes) : null, open: data.openValue > 0 },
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
            {data.openMinutes > 0 &&
              billDialog(
                <Button>
                  <Receipt /> Offene Zeiten abrechnen
                </Button>,
                undefined,
                openBilling,
              )}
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
                  <dd className={cn("num text-base font-semibold", "open" in f && f.open && "text-status-open")}>{f.value}</dd>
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
              (allMonths ? months : months.slice(0, 3)).map((m) => {
                // Monate mit Offenem sind aufgeklappt, ganz abgerechnete eingeklappt; ein Klick kehrt das um
                const expanded = (m.openMinutes > 0) !== toggled.has(m.key);
                const listId = `monat-${m.key}`;
                return (
                  <section key={m.key} aria-label={monthName(m.key)}>
                    <div className="flex items-center gap-3 bg-muted/40 px-4 py-1.5 text-sm">
                      <h3 className="min-w-0 flex-1 font-medium whitespace-nowrap">
                        <button type="button" onClick={() => toggleMonth(m.key)} aria-expanded={expanded} aria-controls={listId} className="tap-target flex items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <ChevronRight className={cn("size-4 text-muted-foreground transition-transform motion-reduce:transition-none", expanded && "rotate-90")} aria-hidden />
                          {/* Auf dem Handy kurz, damit Betrag und „Abrechnen“ in die Zeile passen */}
                          <span className="sm:hidden">
                            {MONTHS_SHORT[Number(m.key.slice(5, 7)) - 1]} {m.key.slice(0, 4)}
                          </span>
                          <span className="max-sm:hidden">{monthName(m.key)}</span>
                        </button>
                      </h3>
                      {/* Auf dem Handy reicht der offene Betrag; die Stunden stehen dann nur bei abgerechneten Monaten */}
                      <span className="num shrink-0 text-muted-foreground">
                        <span className={cn(m.openValue > 0 && "max-sm:hidden")}>{formatHours(m.minutes)}</span>
                        {m.openValue > 0 ? (
                          <span className="font-medium text-status-open">
                            <span className="max-sm:hidden"> · </span>offen {formatCurrency(m.openValue)}
                          </span>
                        ) : (
                          m.openMinutes === 0 && " · abgerechnet"
                        )}
                      </span>
                      {m.openMinutes > 0 &&
                        billDialog(
                          // Wiederholte Zeilenaktion: outline, damit sie sich als Knopf vom Betrag abhebt (DESIGN_PRINCIPLES 1)
                          <Button variant="outline" size="sm" className="bg-card" aria-label={`${monthName(m.key)} abrechnen`}>
                            <Receipt /> Abrechnen
                          </Button>,
                          m.key,
                        )}
                    </div>
                    {expanded && (
                      <ul id={listId} className="divide-y">
                        {m.entries.map((e) => {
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
                    )}
                  </section>
                );
              })
            )}
            {months.length > 3 && (
              <div className="border-t px-4 py-2">
                <Button variant="ghost" size="sm" onClick={() => setAllMonths(!allMonths)}>
                  {allMonths ? "Nur die letzten drei Monate" : `Alle ${months.length} Monate anzeigen`}
                </Button>
              </div>
            )}
          </Card>

          <div className="space-y-6">
          {activities.length > 1 && (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Stunden nach Tätigkeit</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {activities.map((a) => (
                    <li key={a.title} className="flex items-baseline gap-3">
                      <span className="min-w-0 flex-1 truncate" title={a.title}>
                        {a.title}
                      </span>
                      <span className="num shrink-0 text-right">
                        {formatHours(a.minutes)}
                        {a.openValue > 0 && <span className="block text-xs text-status-open">offen {formatCurrency(a.openValue)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Rechnungen</CardTitle>
            </CardHeader>
            <CardContent>
              {data.invoices.length === 0 ? (
                <p className="text-sm text-muted-foreground">Noch keine Zeiten aus diesem Projekt abgerechnet. {data.openMinutes > 0 ? "Oben mit „Offene Zeiten abrechnen“ oder je Monat mit „Abrechnen“." : "Sobald es offene Zeiten gibt, rechnest du sie hier ab."}</p>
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
