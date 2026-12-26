"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, CircleDollarSign, Clock, ListFilter, MoreHorizontal, Pencil, Play, Plus, Receipt, Timer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Meter } from "@/components/ui/meter";
import { ListGroup } from "@/components/list/list-group";
import { TimeStatus } from "./time-status";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BudgetProgress } from "@/features/projects/project-components";
import type { ProjectRow } from "@/features/projects/queries";
import { addDays, fromDateInput, toDateInput, todayInput } from "@/lib/dates";
import { formatDuration, formatHours } from "@/lib/duration";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteTimeEntry } from "./actions";
import { BillTimeDialog } from "./bill-time-dialog";
import { EntryForm, entryToForm, type EntryFormValue } from "./entry-form";
import type { TimeEntryRow, TrackerContext } from "./queries";
import { useTimer } from "./top-bar-timer";

type Range = "week" | "month" | "all";
type Status = "all" | "open" | "invoiced" | "nonbillable";
const ALL = "__all__";
const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

const mondayOf = (iso: string) => {
  const d = fromDateInput(iso)!;
  return addDays(iso, -((d.getDay() + 6) % 7));
};
const dayLabel = (iso: string) => {
  const d = fromDateInput(iso)!;
  return `${WEEKDAYS[(d.getDay() + 6) % 7]}, ${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
};
const timeOf = (iso: string | null) => (iso ? new Date(iso).toTimeString().slice(0, 5) : null);
const value = (e: TimeEntryRow) => Math.round((e.durationMinutes / 60) * e.hourlyRate * 100) / 100;

export function TimeTrackingView({ entries, ctx, smallBusiness, projects = [] }: { entries: TimeEntryRow[]; ctx: TrackerContext; smallBusiness: boolean; projects?: ProjectRow[] }) {
  const [range, setRange] = useState<Range>("week");
  const [anchor, setAnchor] = useState(() => todayInput());
  const [day, setDay] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState(ALL);
  const [projectId, setProjectId] = useState(ALL);
  const [status, setStatus] = useState<Status>("all");
  const [editing, setEditing] = useState<TimeEntryRow | null>(null);
  // Handy: neuer Eintrag im Dialog; Kunde, Projekt und Datum bleiben für den nächsten stehen
  const [creating, setCreating] = useState(false);
  const [seed, setSeed] = useState<EntryFormValue | undefined>();
  const [, startTransition] = useTransition();
  const [, updateTimer] = useTimer();

  // Zeitraum
  const period = useMemo(() => {
    if (range === "week") {
      const from = mondayOf(anchor);
      const to = addDays(from, 6);
      return { from, to, label: `KW ${isoWeek(from)} · ${from.slice(8, 10)}.${from.slice(5, 7)}. – ${to.slice(8, 10)}.${to.slice(5, 7)}.${to.slice(0, 4)}` };
    }
    if (range === "month") {
      const d = fromDateInput(anchor)!;
      const from = toDateInput(new Date(d.getFullYear(), d.getMonth(), 1, 12));
      const to = toDateInput(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
      return { from, to, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` };
    }
    return { from: "0000-01-01", to: "9999-12-31", label: "Alle Einträge" };
  }, [range, anchor]);

  const shift = (dir: 1 | -1) => {
    setDay(null);
    if (range === "week") setAnchor((a) => addDays(a, dir * 7));
    if (range === "month") {
      const d = fromDateInput(anchor)!;
      setAnchor(toDateInput(new Date(d.getFullYear(), d.getMonth() + dir, 1, 12)));
    }
  };

  const base = entries.filter((e) => {
    if (e.date < period.from || e.date > period.to) return false;
    if (customerId !== ALL && e.customerId !== customerId) return false;
    if (projectId !== ALL && e.projectId !== projectId) return false;
    if (status === "open" && (e.invoiced || !e.billable)) return false;
    if (status === "invoiced" && !e.invoiced) return false;
    if (status === "nonbillable" && e.billable) return false;
    return true;
  });
  const filtered = day ? base.filter((e) => e.date === day) : base;

  const sumMin = (list: TimeEntryRow[]) => list.reduce((s, e) => s + e.durationMinutes, 0);
  const billable = filtered.filter((e) => e.billable);
  const stats = {
    total: sumMin(filtered),
    billable: sumMin(billable),
    revenue: billable.reduce((s, e) => s + value(e), 0),
    open: billable.filter((e) => !e.invoiced).reduce((s, e) => s + value(e), 0),
  };

  // Wochenleiste
  const weekDays = range === "week" ? Array.from({ length: 7 }, (_, i) => addDays(period.from, i)) : [];
  const perDay = new Map<string, number>();
  for (const e of base) perDay.set(e.date, (perDay.get(e.date) ?? 0) + e.durationMinutes);
  const maxDay = Math.max(480, ...perDay.values());

  // Gruppierung nach Tag
  const byDay = new Map<string, TimeEntryRow[]>();
  for (const e of filtered) {
    if (!byDay.has(e.date)) byDay.set(e.date, []);
    byDay.get(e.date)!.push(e);
  }

  const projectOptions = ctx.projects.filter((p) => customerId === ALL || p.customerId === customerId);
  const openCustomers = new Set(entries.filter((e) => e.billable && !e.invoiced).map((e) => e.customerId));

  const remove = (e: TimeEntryRow) =>
    startTransition(async () => {
      const r = await deleteTimeEntry(e.id);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const resume = (e: TimeEntryRow) => {
    updateTimer({ startedAt: new Date().toISOString(), description: e.description, customerId: e.customerId, projectId: e.projectId });
    toast.success("Stoppuhr gestartet", { description: e.description });
  };

  const focusProject = projectId !== ALL ? projects.find((p) => p.id === projectId) : undefined;
  const activeFilters = [customerId !== ALL, projectId !== ALL, status !== "all"].filter(Boolean).length;
  const resetFilters = () => {
    setCustomerId(ALL);
    setProjectId(ALL);
    setStatus("all");
  };

  const billDialog = (
    <BillTimeDialog
      ctx={{ customers: ctx.customers.filter((c) => openCustomers.has(c.id)) }}
      initialCustomerId={customerId !== ALL ? customerId : null}
      smallBusiness={smallBusiness}
      quoteProjects={ctx.projects.filter((p) => p.sections.length > 0).map((p) => ({ projectId: p.id, name: p.name, quoteNumber: p.sections[0].quoteNumber }))}
      trigger={
        <Button variant="outline" className="h-9 bg-card max-md:h-11" disabled={openCustomers.size === 0}>
          <Receipt /> Abrechnen
        </Button>
      }
    />
  );

  return (
    <div className="space-y-6">
      {/* Schnellerfassung, die eine Hauptaktion der Seite. Handy: ein Knopf öffnet dieselben Felder groß im Dialog,
          damit die Einträge schon auf dem ersten Bildschirm beginnen */}
      <div className="flex gap-2 md:hidden">
        <Button className="h-11 flex-1" onClick={() => setCreating(true)}>
          <Plus /> Zeit erfassen
        </Button>
        {billDialog}
      </div>
      <Card className="py-0 shadow-none max-md:hidden">
        <CardContent className="p-4">
          <EntryForm ctx={ctx} />
        </CardContent>
      </Card>

      {/* Zeitraum links, Filter + Abrechnung rechts */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Tabs filter value={range} onValueChange={(r) => { setRange(r as Range); setDay(null); setAnchor(todayInput()); }}>
          <TabsList className="h-9">
            <TabsTrigger value="week" className="px-3 text-xs">Woche</TabsTrigger>
            <TabsTrigger value="month" className="px-3 text-xs">Monat</TabsTrigger>
            <TabsTrigger value="all" className="px-3 text-xs">Alle</TabsTrigger>
          </TabsList>
        </Tabs>
        {range !== "all" && (
          <div className="flex items-center max-sm:order-last max-sm:w-full max-sm:justify-between">
            <Button variant="ghost" size="icon" onClick={() => shift(-1)} aria-label="Zurück">
              <ChevronLeft />
            </Button>
            <button type="button" className="num min-w-48 rounded-md px-1 text-center text-sm font-medium hover:underline" onClick={() => { setAnchor(todayInput()); setDay(null); }} title="Zu heute springen">
              {period.label}
            </button>
            <Button variant="ghost" size="icon" onClick={() => shift(1)} aria-label="Weiter">
              <ChevronRight />
            </Button>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-9 bg-card">
                <ListFilter /> Filter
                {activeFilters > 0 && <span className="num flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground">{activeFilters}</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-3">
              <FilterField label="Kunde">
                <Select value={customerId} onValueChange={(v) => { setCustomerId(v); setProjectId(ALL); }}>
                  <SelectTrigger className="h-9 w-full" aria-label="Kunde">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Alle Kunden</SelectItem>
                    {ctx.customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FilterField>
              <FilterField label="Projekt">
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger className="h-9 w-full" aria-label="Projekt">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Alle Projekte</SelectItem>
                    {projectOptions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <span className="size-2 rounded-full" style={{ background: p.color }} /> {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FilterField>
              <FilterField label="Status">
                <Select value={status} onValueChange={(v) => setStatus(v as Status)}>
                  <SelectTrigger className="h-9 w-full" aria-label="Status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Status</SelectItem>
                    <SelectItem value="open">Offen</SelectItem>
                    <SelectItem value="invoiced">Abgerechnet</SelectItem>
                    <SelectItem value="nonbillable">Nicht abrechenbar</SelectItem>
                  </SelectContent>
                </Select>
              </FilterField>
              {activeFilters > 0 && (
                <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={resetFilters}>
                  Filter zurücksetzen
                </Button>
              )}
            </PopoverContent>
          </Popover>
          <div className="max-md:hidden">{billDialog}</div>
        </div>
      </div>

      {/* Gefiltert auf ein Projekt: dessen Budget über alle Zeiten, damit du früh siehst, wann es mehr wird als gedacht */}
      {focusProject && (
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-medium">
              <span className="size-2.5 rounded-full" style={{ background: focusProject.color }} aria-hidden />
              {focusProject.name} <span className="font-normal text-muted-foreground">· Budget über alle Zeiten</span>
            </p>
            <Link href={`/projekte/${focusProject.id}`} className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {focusProject.budget ? "Zum Projekt" : "Budget festlegen"}
            </Link>
          </div>
          <BudgetProgress project={focusProject} />
        </div>
      )}

      {/* Summen: reine Kennzahlen ohne Rahmen, damit sie nicht wie Filterknöpfe wirken */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <dl className="grid w-full grid-cols-2 gap-x-4 gap-y-3 sm:contents">
          <Stat icon={Clock} label="Gesamt" value={formatHours(stats.total)} />
          <Stat icon={CircleDollarSign} label="Abrechenbar" value={`${formatHours(stats.billable)}${stats.total ? ` · ${Math.round((stats.billable / stats.total) * 100)} %` : ""}`} />
          <Stat icon={Receipt} label="Wert der Zeiten" value={formatCurrency(stats.revenue)} />
          <Stat icon={Timer} label="Noch nicht abgerechnet" value={formatCurrency(stats.open)} tone={stats.open ? "open" : undefined} />
        </dl>
        {day && (
          <button type="button" onClick={() => setDay(null)} className="rounded-full border px-3 py-1 text-xs text-muted-foreground hover:bg-accent">
            Nur {dayLabel(day)} ✕
          </button>
        )}
      </div>

      {/* Wochenübersicht */}
      {range === "week" && (
        <div className="grid grid-cols-7 gap-1 sm:gap-3">
          {weekDays.map((d) => {
            const min = perDay.get(d) ?? 0;
            const isToday = d === todayInput();
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDay(day === d ? null : d)}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border bg-card px-1 py-2.5 text-center sm:text-left transition-colors hover:bg-accent/50 sm:p-3.5",
                  day === d && "border-ring ring-1 ring-ring",
                  !min && "text-muted-foreground",
                )}
              >
                <span className={cn("text-xs", isToday && "font-semibold text-brand")}>
                  {WEEKDAYS[weekDays.indexOf(d)]} <span className="num max-sm:block">{d.slice(8, 10)}.</span>
                </span>
                <span className="num text-xs font-semibold sm:text-sm">{min ? formatDuration(min) : "–"}</span>
                <Meter value={min} max={maxDay} label={`${WEEKDAYS[weekDays.indexOf(d)]}: ${min ? formatDuration(min) : "keine Zeit"}`} />
              </button>
            );
          })}
        </div>
      )}

      {/* Einträge nach Tag */}
      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        {filtered.length === 0 ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Timer />
              </EmptyMedia>
              <EmptyTitle>{entries.length === 0 ? "Starten. Stoppen. Abrechnen." : activeFilters > 0 || day ? "Nichts gefunden mit diesen Filtern" : "Hier ist noch nichts erfasst"}</EmptyTitle>
              <EmptyDescription>
                {entries.length === 0
                  ? "Trag oben deine erste Zeit ein oder lass die Stoppuhr mitlaufen. Aus den Zeiten wird später mit einem Klick eine Rechnung."
                  : activeFilters > 0 || day
                    ? "Lockere die Filter, dann taucht wieder etwas auf."
                    : "Freie Tage sind auch mal schön. Oder trag oben nach, was noch fehlt."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {activeFilters > 0 || day ? (
                <Button variant="outline" onClick={() => { resetFilters(); setDay(null); }}>
                  Filter zurücksetzen
                </Button>
              ) : (
                <Button variant="outline" onClick={() => { updateTimer({ startedAt: new Date().toISOString() }); toast.success("Stoppuhr läuft"); }}>
                  <Play /> Stoppuhr starten
                </Button>
              )}
            </EmptyContent>
          </Empty>
        ) : (
          <div>
            {[...byDay.entries()].map(([d, list]) => (
              <ListGroup key={d} title={dayLabel(d)} count={list.length} sum={`${formatDuration(sumMin(list))} h`} tone="draft" icon={CalendarDays}>
                {list.map((e) => (
                  <li key={e.id} className="group relative grid grid-cols-[minmax(0,1fr)_auto_2rem] transition-colors hover:bg-accent/40 items-center gap-x-4 gap-y-1 py-3 pr-3 pl-6 md:grid-cols-[minmax(0,1fr)_4rem_6rem_7.5rem_2rem] xl:grid-cols-[minmax(0,1fr)_11rem_7rem_4rem_6rem_7.5rem_2rem]">
                    <div className="min-w-0">
                      {/* Die ganze Zeile ist klickbar (wie überall): offene Einträge bearbeiten, abgerechnete führen zur Rechnung */}
                      {e.invoiced && e.invoice ? (
                        <Link href={`/rechnungen/${e.invoice.id}`} className="block md:truncate text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset">
                          {e.description}
                        </Link>
                      ) : (
                        <button type="button" onClick={() => setEditing(e)} className="block w-full md:truncate text-left text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset">
                          {e.description}
                        </button>
                      )}
                      <p className="flex min-w-0 items-center gap-1.5 text-xs md:truncate text-muted-foreground">
                        {e.projectColor && <span className="size-2 shrink-0 rounded-full" style={{ background: e.projectColor }} />}
                        <span className="min-w-0 md:truncate">
                          {e.projectName ? `${e.projectName} · ` : ""}
                          {e.customerName}
                          {e.quoteSection ? ` · ${e.quoteSection}` : ""}
                        </span>
                      </p>
                    </div>
                    <span className="hidden truncate text-sm text-muted-foreground xl:block">{e.serviceTitle ?? "—"}</span>
                    <span className="num hidden text-xs text-muted-foreground xl:block">{e.startTime ? `${timeOf(e.startTime)} – ${timeOf(e.endTime)}` : "manuell"}</span>
                    <span className="num text-right text-sm font-bold">{formatDuration(e.durationMinutes)}</span>
                    <span className={cn("num hidden text-right text-sm md:block", !e.billable && "text-muted-foreground line-through")}>{formatCurrency(value(e))}</span>
                    <span className="hidden md:block">
                      <TimeStatus billable={e.billable} invoice={e.invoiced ? e.invoice : null} />
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="relative z-10 size-8 opacity-60 group-hover:opacity-100" aria-label="Aktionen">
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => resume(e)}>
                          <Play /> Fortsetzen (Stoppuhr)
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={e.invoiced} onSelect={() => setEditing(e)}>
                          <Pencil /> Bearbeiten
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" disabled={e.invoiced} onSelect={() => remove(e)}>
                          <Trash2 /> Löschen
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                ))}
              </ListGroup>
            ))}
          </div>
        )}
      </Card>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Zeit erfassen</DialogTitle>
            <DialogDescription>Dauer eintragen, etwa 2,5h, oder Von und Bis.</DialogDescription>
          </DialogHeader>
          <EntryForm ctx={ctx} initial={seed} onCreated={setSeed} onDone={() => setCreating(false)} layout="stack" />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Zeiteintrag bearbeiten</DialogTitle>
            <DialogDescription>Änderungen gelten sofort. Bereits abgerechnete Einträge bleiben gesperrt.</DialogDescription>
          </DialogHeader>
          {editing && <EntryForm key={editing.id} ctx={ctx} entryId={editing.id} initial={entryToForm(editing)} onDone={() => setEditing(null)} layout="stack" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: React.ElementType; label: string; value: string; tone?: "open" }) {
  return (
    <div className="flex items-center gap-2 text-sm max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
      <Icon className={cn("size-3.5 max-sm:hidden text-muted-foreground", tone === "open" && "text-status-open")} aria-hidden />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("num font-semibold", tone === "open" && "text-status-open")}>{value}</dd>
    </div>
  );
}

/** ISO-Kalenderwoche */
function isoWeek(iso: string) {
  const d = fromDateInput(iso)!;
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
