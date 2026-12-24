"use client";

import { useMemo, useState } from "react";
import { trackableSections } from "@/features/time/quote-sections";
import Link from "next/link";
import { ArrowRightLeft, CalendarDays, Pencil, Receipt, Timer, Building2, ListTree } from "lucide-react";
import { ListGroup } from "@/components/list/list-group";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConvertDialog } from "@/features/documents/convert-dialog";
import { BillTimeDialog } from "@/features/time/bill-time-dialog";
import { emptyEntry, EntryForm, entryToForm } from "@/features/time/entry-form";
import { TimeStatus } from "@/features/time/time-status";
import type { TimeEntryRow, TrackerContext } from "@/features/time/queries";
import { formatHours } from "@/lib/duration";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProjectDetail } from "./detail";
import { BudgetProgress, ProjectDialog, type ProjectDialogState, projectToState, ProjectStatusBadge } from "./project-components";
import { ProjectQuotesCard } from "./project-quotes-card";
import { groupByActivity, groupByMonth } from "./time-summary";

type BillingQuote = Pick<React.ComponentProps<typeof ConvertDialog>, "structure" | "items" | "invoices" | "acceptedOptions"> & { id: string };

const MONTHS_SHORT = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

/**
 * Projektseite: Budget und was das Projekt einbringt, darunter alle Zeiten nach Monat und die Rechnungen, in die sie
 * geflossen sind. Bearbeitet wird im bekannten Projektdialog. Ein Klick auf eine Zeit verhält sich wie in der
 * Zeiterfassung: Abgerechnete öffnen ihre Rechnung, alle anderen den Dialog „Zeiteintrag bearbeiten“.
 * Abgerechnet wird direkt hier: oben alles Offene, an jedem Monat nur dieser Monat. Ganz abgerechnete Monate sind
 * eingeklappt, damit das Offene oben steht. Hat das Projekt ein angenommenes Angebot mit Abschnitten, öffnen dieselben
 * Knöpfe dessen Teilabrechnung (wie auf der Angebotsseite), sonst die Abrechnung nach Zeiten. Beide heißen „Abrechnen“.
 */
export function ProjectDetailView({
  data,
  rows,
  ctx,
  smallBusiness,
  openBilling,
  billingQuote,
}: {
  data: ProjectDetail;
  rows: TimeEntryRow[];
  ctx: TrackerContext;
  smallBusiness: boolean;
  openBilling?: boolean;
  billingQuote?: BillingQuote | null;
}) {
  const p = data.project;
  const [dialog, setDialog] = useState<ProjectDialogState>(null);
  const [editing, setEditing] = useState<TimeEntryRow | null>(null);
  const [adding, setAdding] = useState(false);
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  // Auch abgeschlossene Projekte müssen im Dialog auswählbar bleiben, sonst wäre das Projektfeld leer
  const editCtx = useMemo(
    () => (ctx.projects.some((x) => x.id === p.id) ? ctx : { ...ctx, projects: [...ctx.projects, { id: p.id, name: p.name, color: p.color, customerId: p.customerId, hourlyRate: p.hourlyRate, status: p.status, lastSection: null, sections: trackableSections(data.quotes) }] }),
    [ctx, p, data.quotes],
  );
  const discount = data.invoicedEntryValue - data.invoicedNet;
  const [allMonths, setAllMonths] = useState(false);
  const months = useMemo(() => groupByMonth(data.entries), [data]);
  const activities = useMemo(() => groupByActivity(data.entries), [data]);
  const monthName = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
  // Archivierte Kunden fehlen in der Auswahl der Zeiterfassung; für den Dialog reicht dieser eine Kunde
  const billCtx = { customers: [ctx.customers.find((c) => c.id === p.customerId) ?? { id: p.customerId, name: p.customerName, shortCode: null }] };
  const billDialog = (trigger: React.ReactNode, month?: string, defaultOpen?: boolean) =>
    billingQuote ? (
      <ConvertDialog quoteId={billingQuote.id} structure={billingQuote.structure} items={billingQuote.items} invoices={billingQuote.invoices} acceptedOptions={billingQuote.acceptedOptions} month={month} defaultOpen={defaultOpen} trigger={trigger} />
    ) : (
      <BillTimeDialog ctx={billCtx} initialCustomerId={p.customerId} initialProjectId={p.id} initialMonth={month} defaultOpen={defaultOpen} smallBusiness={smallBusiness} trigger={trigger} />
    );
  // Eine Handlung, ein Name (DESIGN_PRINCIPLES §1a): mit Angebot heißt der Knopf wie auf der Angebotsseite
  // Ein Name für dieselbe Handlung (DESIGN_PRINCIPLES §1a); welcher Dialog kommt, ergibt sich aus dem Angebot
  const billLabel = "Abrechnen";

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
        back={{ href: "/projekte", label: "Zurück zu den Projekten" }}
        description={p.customerName}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/kunden/${p.customerId}`}><Building2 /> Zum Kunden</Link>
            </Button>
            <Button variant="outline" onClick={() => setDialog(projectToState(p))}>
              <Pencil /> Bearbeiten
            </Button>
            {(billingQuote || data.openMinutes > 0) &&
              billDialog(
                <Button>
                  {billingQuote ? <ArrowRightLeft /> : <Receipt />} {billLabel}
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

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
          <Card className="gap-0 overflow-hidden py-0 shadow-none xl:col-span-2">
            <CardHeader className="border-b pt-(--card-spacing)">
              <CardTitle>Zeiten</CardTitle>
              <CardAction>
                {/* Direkt hier mit diesem Projekt, statt Umweg über die Zeiterfassung (DESIGN_PRINCIPLES §3); Nebenaktion: outline */}
                <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
                  <Timer /> Zeit erfassen
                </Button>
              </CardAction>
            </CardHeader>
            {months.length === 0 ? (
              <CardContent className="py-6 text-sm text-muted-foreground">Noch keine Zeiten auf diesem Projekt. Wähle es beim Erfassen unter „Kunde / Projekt“.</CardContent>
            ) : (
              (allMonths ? months : months.slice(0, 3)).map((m) => {
                const open = m.openMinutes > 0;
                return (
                  // Wie die Tage in der Zeiterfassung eine ListGroup; Monate mit Offenem amber und offen, ganz abgerechnete eingeklappt (DESIGN_PRINCIPLES §5)
                  <ListGroup
                    key={m.key}
                    tone={open ? "open" : "paid"}
                    icon={CalendarDays}
                    count={m.entries.length}
                    defaultOpen={open}
                    title={
                      <>
                        {/* Auf dem Handy kurz, damit Betrag und „Abrechnen“ in die Zeile passen */}
                        <span className="sm:hidden">
                          {MONTHS_SHORT[Number(m.key.slice(5, 7)) - 1]} {m.key.slice(0, 4)}
                        </span>
                        <span className="max-sm:hidden">{monthName(m.key)}</span>
                      </>
                    }
                    sum={
                      open && m.openValue > 0 ? (
                        <>
                          <span className="max-sm:hidden">{formatHours(m.minutes)} · </span>
                          {formatCurrency(m.openValue)} offen
                        </>
                      ) : (
                        `${formatHours(m.minutes)}${open ? "" : " · abgerechnet"}`
                      )
                    }
                    action={
                      open &&
                      billDialog(
                        // Wiederholte Aktion je Gruppe: outline (DESIGN_PRINCIPLES §1); auf dem Handy nur das Symbol (§7a)
                        <Button variant="outline" size="sm" className="bg-card max-sm:px-2" aria-label={`${monthName(m.key)} abrechnen`}>
                          <Receipt /> <span className="max-sm:sr-only">Abrechnen</span>
                        </Button>,
                        m.key,
                      )
                    }
                  >
                        {m.entries.map((e) => {
                          const row = rowById.get(e.id);
                          const title = e.description || "Ohne Beschreibung";
                          // Wert der Zeit (Stunden × Satz); bei internen Zeiten durchgestrichen wie in der Zeiterfassung
                          const worth = row ? Math.round((row.durationMinutes / 60) * row.hourlyRate * 100) / 100 : e.amount;
                          const status = <TimeStatus billable={e.billable} invoice={e.invoice} />;
                          return (
                            // Aufbau wie die Zeilen der Zeiterfassung (DESIGN_PRINCIPLES §1a): Titel, Dauer, Wert, Stand
                            <li key={e.id} className="relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t px-4 py-3 first:border-t-0 hover:bg-accent/40 sm:px-6 md:grid-cols-[2.75rem_minmax(0,1fr)_3.5rem_5.5rem_7rem]">
                              <span className="num text-sm text-muted-foreground">{formatDate(e.date).slice(0, 6)}</span>
                              <div className="min-w-0">
                                {/* Ganze Zeile klickbar: offene Einträge bearbeiten, abgerechnete führen zur Rechnung */}
                                {e.invoice ? (
                                  <Link href={`/rechnungen/${e.invoice.id}`} className="block text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset md:truncate">
                                    {title}
                                  </Link>
                                ) : row ? (
                                  <button type="button" onClick={() => setEditing(row)} className="block w-full text-left text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset md:truncate">
                                    {title}
                                  </button>
                                ) : (
                                  <span className="block text-sm font-medium">{title}</span>
                                )}
                                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                  {row?.quoteSection && <span className="num font-medium text-foreground">{row.quoteSection}</span>}
                                  {row?.serviceTitle && <span>{row.serviceTitle}</span>}
                                  {/* Auf dem Handy fehlt die Spalte, der Stand steht dann hier */}
                                  <span className="md:hidden">{status}</span>
                                </p>
                              </div>
                              <span className="num text-right text-sm font-bold">{hm(e.minutes)}</span>
                              <span className={cn("num hidden text-right text-sm md:block", !e.billable && "text-muted-foreground line-through")}>{formatCurrency(worth)}</span>
                              <span className="hidden md:block">{status}</span>
                            </li>
                          );
                        })}
                  </ListGroup>
                );
              })
            )}
            {months.length > 3 && (
              <div className="border-t px-4 py-2">
                <Button variant="outline" size="sm" onClick={() => setAllMonths(!allMonths)}>
                  <ListTree /> {allMonths ? "Nur die letzten drei Monate" : `Alle ${months.length} Monate anzeigen`}
                </Button>
              </div>
            )}
          </Card>

          {/* Auf Handy und Tablet die Übersicht (Angebot, Tätigkeiten, Rechnungen) vor der langen Zeitenliste */}
          <div className="space-y-6 max-xl:order-first">
          <ProjectQuotesCard projectId={p.id} projectName={p.name} customerName={p.customerName} quotes={data.quotes} linkable={data.linkable} />
          {activities.length > 1 && (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Stunden nach Tätigkeit</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {activities.map((a) => (
                    <li key={a.title} className="flex items-baseline gap-3">
                      <span className="min-w-0 flex-1 break-words">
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
                <p className="text-sm text-muted-foreground">Noch keine Zeiten aus diesem Projekt abgerechnet. {data.openMinutes > 0 ? "Oben oder je Monat mit „Abrechnen“." : "Sobald es offene Zeiten gibt, rechnest du sie hier ab."}</p>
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

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Zeit erfassen</DialogTitle>
            <DialogDescription>Für {p.name}. Kunde und Projekt sind schon gewählt.</DialogDescription>
          </DialogHeader>
          {adding && <EntryForm ctx={editCtx} initial={{ ...emptyEntry(), customerId: p.customerId, projectId: p.id, section: ctx.projects.find((x) => x.id === p.id)?.lastSection ?? "" }} onDone={() => setAdding(false)} layout="stack" />}
        </DialogContent>
      </Dialog>

      <ProjectDialog state={dialog} customers={[{ id: p.customerId, name: p.customerName }]} onClose={() => setDialog(null)} />
    </>
  );
}
