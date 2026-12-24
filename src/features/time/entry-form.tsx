"use client";

import { useState, useTransition } from "react";
import { NO_ROUNDING, roundMinutes } from "@/lib/time-rounding";
import { Plus, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { parseDecimal } from "@/lib/calc";
import { fromDateInput, todayInput } from "@/lib/dates";
import { addMinutesToTime, formatDuration, minutesBetween, parseDuration } from "@/lib/duration";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { createTimeEntry, updateTimeEntry } from "./actions";
import { CustomerProjectPicker } from "./customer-project-picker";
import type { TimeEntryRow, TrackerContext } from "./queries";
import { resolveRate } from "./rates";

export type EntryFormValue = {
  description: string;
  date: string;
  from: string;
  to: string;
  duration: string;
  customerId: string | null;
  projectId: string | null;
  serviceItemId: string | null;
  /** Abschnitt eines Angebots des Projekts als „angebotId|A1“, "" = ohne */
  section: string;
  billable: boolean;
  rate: string;
};

export const emptyEntry = (): EntryFormValue => ({ description: "", date: todayInput(), from: "", to: "", duration: "", customerId: null, projectId: null, serviceItemId: null, section: "", billable: true, rate: "" });

export function entryToForm(e: TimeEntryRow): EntryFormValue {
  const hhmm = (iso: string | null) => (iso ? new Date(iso).toTimeString().slice(0, 5) : "");
  return {
    description: e.description,
    date: e.date,
    from: hhmm(e.startTime),
    to: hhmm(e.endTime),
    duration: formatDuration(e.durationMinutes),
    customerId: e.customerId,
    projectId: e.projectId,
    serviceItemId: e.serviceItemId,
    section: e.quoteId && e.quoteSection ? `${e.quoteId}|${e.quoteSection}` : "",
    billable: e.billable,
    rate: e.hourlyRate.toLocaleString("de-DE", { minimumFractionDigits: 2 }),
  };
}

const NO_SERVICE = "__none__";
const NO_SECTION = "__none__";

/** Zeit erfassen oder bearbeiten. Dauer akzeptiert „2,5h“, „02:30“, „90m“ – oder Von/Bis. */
export function EntryForm({ ctx, initial, entryId, onDone, onCreated, layout = "row" }: { ctx: TrackerContext; initial?: EntryFormValue; entryId?: string; onDone?: () => void; /** Nach dem Erfassen: Vorgabe für den nächsten Eintrag (Datum, Kunde, Projekt, Leistung bleiben) */ onCreated?: (next: EntryFormValue) => void; layout?: "row" | "stack" }) {
  const [v, setV] = useState<EntryFormValue>(initial ?? emptyEntry());
  const [editingDuration, setEditingDuration] = useState(false);
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<EntryFormValue>) => setV((s) => ({ ...s, ...patch }));
  // Satz von Hand in diesem Formular geändert? Sonst folgt er der Auswahl: Wer Projekt, Abschnitt oder Leistung
  // nachträglich wählt (etwa nach der Stoppuhr), bekommt den passenden Satz statt des alten gespeicherten.
  const [rateEdited, setRateEdited] = useState(false);
  const followRate = rateEdited ? {} : { rate: "" };
  // Projektwechsel: Abschnitt des neuen Projekts vorbelegen (zuletzt genutzt), sonst ohne
  const setCustomerProject = (cp: Pick<EntryFormValue, "customerId" | "projectId">) =>
    setV((s) => ({ ...s, ...cp, ...(cp.projectId === s.projectId && cp.customerId === s.customerId ? {} : followRate), section: cp.projectId === s.projectId ? s.section : (ctx.projects.find((p) => p.id === cp.projectId)?.lastSection ?? "") }));

  // Von = Bis (Eintrag unter einer Minute, Sekunden fallen weg) ist keine Angabe: dann gilt die gespeicherte Dauer
  const fromTo = (v.from && v.to ? minutesBetween(v.from, v.to) : null) || null;
  const minutes = fromTo ?? parseDuration(v.duration);
  const project = ctx.projects.find((p) => p.id === v.projectId) ?? null;
  const service = ctx.services.find((s) => s.id === v.serviceItemId) ?? null;
  // Gewählter Abschnitt im Angebot: dessen Satz gilt (wie beim Speichern und Abrechnen)
  const section = project?.sections.find((x) => `${x.quoteId}|${x.key}` === v.section) ?? null;
  const autoRate = resolveRate({ section, project, service, fallback: ctx.defaultHourlyRate });
  const rate = v.rate.trim() ? parseDecimal(v.rate) : autoRate;
  // Gespeichert wird die gerundete Dauer (Einstellungen › Zeiten runden); der Betrag rechnet schon damit
  const rounded = minutes ? roundMinutes(minutes, ctx.rounding ?? NO_ROUNDING) : 0;
  const value = rounded ? (rounded / 60) * rate : 0;
  // Zeit auf einer Pauschale ist in deren Preis enthalten: immer intern, nie auf einer Rechnung
  const flat = !!section?.flat;
  const billable = v.billable && !flat;

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!v.customerId) return toast.error("Für wen war das?", { description: "Bitte einen Kunden oder ein Projekt wählen." });
    if (!minutes) return toast.error("Dauer fehlt", { description: "z. B. 2,5h · 02:30 · 90m – oder Von/Bis" });
    const day = fromDateInput(v.date)!;
    const at = (hm: string) => {
      const [h, m] = hm.split(":").map(Number);
      return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).toISOString();
    };
    const start = fromTo !== null ? at(v.from) : null;
    let end = fromTo !== null ? at(v.to) : null;
    if (start && end && new Date(end) <= new Date(start)) end = new Date(new Date(end).getTime() + 86_400_000).toISOString(); // über Mitternacht
    const input = {
      description: v.description,
      date: v.date,
      startTime: start,
      endTime: end,
      durationMinutes: minutes,
      customerId: v.customerId,
      projectId: v.projectId,
      serviceItemId: v.serviceItemId,
      quoteId: v.section ? v.section.split("|")[0] : null,
      quoteSection: v.section ? v.section.split("|")[1] : null,
      billable,
      hourlyRate: v.rate.trim() ? parseDecimal(v.rate) : null,
    };
    startTransition(async () => {
      const res = entryId ? await updateTimeEntry(entryId, input) : await createTimeEntry(input);
      if (!res.ok) {
        toast.error(res.message, { description: Object.values(res.fieldErrors ?? {})[0]?.[0] });
        return;
      }
      toast.success(entryId ? res.message : `${formatDuration(minutes)} h erfasst`);
      if (!entryId) {
        setRateEdited(false);
        const next = { ...emptyEntry(), date: v.date, customerId: v.customerId, projectId: v.projectId, serviceItemId: v.serviceItemId, section: v.section };
        setV(next);
        onCreated?.(next);
      }
      onDone?.();
    });
  };

  const stack = layout === "stack";
  // Progressive Disclosure: Leistung, Uhrzeiten, Stundensatz erst auf Wunsch – im Bearbeiten-Dialog immer sichtbar
  const [more, setMore] = useState(false);
  const hiddenValues = [v.serviceItemId, v.from, v.rate.trim(), !v.billable].filter(Boolean).length;
  const showDetails = stack || more;

  const descriptionField = (
    <Input
      value={v.description}
      onChange={(e) => set({ description: e.target.value })}
      placeholder="Was hast du gemacht?"
      className="h-9"
      aria-label="Tätigkeit"
      autoFocus={stack}
    />
  );
  // Start, Ende und Dauer hängen zusammen: Mit Start verschiebt eine neue Dauer das Ende. Beim Tippen zeigt das Feld,
  // was man tippt („2,5h“), erst beim Verlassen die formatierte Dauer
  const durationField = (
    <Input
      value={editingDuration ? v.duration : fromTo !== null ? formatDuration(fromTo) : v.duration}
      onFocus={() => {
        setEditingDuration(true);
        if (fromTo !== null) set({ duration: formatDuration(fromTo) });
      }}
      onChange={(e) => {
        const m = parseDuration(e.target.value);
        set(v.from ? { duration: e.target.value, ...(m ? { to: addMinutesToTime(v.from, m) } : {}) } : { duration: e.target.value, to: "" });
      }}
      onBlur={(e) => {
        setEditingDuration(false);
        const m = parseDuration(e.target.value);
        if (m) set({ duration: formatDuration(m) });
      }}
      placeholder="Dauer, z. B. 2,5h"
      className={cn("num h-9 text-right", v.duration && !minutes && "border-destructive")}
      aria-label="Dauer"
    />
  );
  // Stufe 3: nur, wenn das Projekt ein verbindliches Angebot mit Abschnitten hat (DESIGN_PRINCIPLES §2); Pauschalen intern
  const sections = project?.sections ?? [];
  const multipleQuotes = new Set(sections.map((x) => x.quoteId)).size > 1;
  const sectionField = sections.length > 0 && (
    <LabeledField label="Abschnitt im Angebot">
      <Select value={v.section || NO_SECTION} onValueChange={(x) => set({ section: x === NO_SECTION ? "" : x, ...(x === NO_SECTION ? {} : { serviceItemId: null }), ...followRate })}>
        <SelectTrigger className="h-9 w-full min-w-0 [&>span]:truncate" aria-label="Abschnitt im Angebot">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_SECTION}>Ohne Abschnitt</SelectItem>
          {sections.map((x) => (
            <SelectItem key={`${x.quoteId}|${x.key}`} value={`${x.quoteId}|${x.key}`}>
              <span className="num text-muted-foreground">{x.key}</span> {x.title}
              {x.flat && <span className="text-muted-foreground"> · Pauschale, intern</span>}
              {multipleQuotes && <span className="num text-muted-foreground"> · {x.quoteNumber}</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </LabeledField>
  );
  const dateField = <Input type="date" value={v.date} onChange={(e) => set({ date: e.target.value })} className="num h-9" aria-label="Datum" />;

  const details = (
    <div className={cn("grid gap-x-3 gap-y-4", stack ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_13rem_9rem_auto] lg:items-end")}>
      {/* Mit Abschnitt im Angebot legt der Abschnitt Satz und Rechnungszeile fest: dann keine Leistung (DESIGN_PRINCIPLES §2) */}
      {!v.section && (
        <LabeledField label="Leistung" className={cn(stack && "col-span-2")}>
          <Select value={v.serviceItemId ?? NO_SERVICE} onValueChange={(s) => set({ serviceItemId: s === NO_SERVICE ? null : s, ...followRate })}>
            <SelectTrigger className="h-9 w-full" aria-label="Leistung">
              <SelectValue placeholder="Leistung" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SERVICE}>Ohne Leistung</SelectItem>
              {ctx.services.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {stack && <p className="text-xs text-muted-foreground">Bestimmt Stundensatz und Rechnungszeile, wenn das Projekt keinen festlegt.</p>}
        </LabeledField>
      )}
      <LabeledField label="Von – Bis" className={cn(stack && "max-sm:col-span-2")}>
        <div className="flex items-center gap-1">
          <Input type="time" value={v.from} onChange={(e) => {
              // Neuer Start bei schon bekannter Dauer und ohne Ende: Ende = Start + Dauer
              const d = parseDuration(v.duration);
              set(!v.to && d && e.target.value ? { from: e.target.value, to: addMinutesToTime(e.target.value, d) } : { from: e.target.value });
            }} className="num h-9 min-w-0 flex-1 px-2" aria-label="Von" />
          <span className="text-muted-foreground">–</span>
          <Input type="time" value={v.to} onChange={(e) => {
              // Neues Ende: Die Dauer rechnet sich aus Start und Ende
              const m = v.from && e.target.value ? minutesBetween(v.from, e.target.value) : null;
              set({ to: e.target.value, ...(m ? { duration: formatDuration(m) } : {}) });
            }} className="num h-9 min-w-0 flex-1 px-2" aria-label="Bis" />
        </div>
      </LabeledField>
      <LabeledField label="Stundensatz" className={cn(stack && "max-sm:col-span-2")}>
        <Input
          value={v.rate}
          onChange={(e) => {
            setRateEdited(true);
            set({ rate: e.target.value });
          }}
          placeholder={`${autoRate.toLocaleString("de-DE")} €/h`}
          className="num h-9 text-right"
          inputMode="decimal"
          aria-label="Stundensatz"
        />
      </LabeledField>
      <label className={cn("flex min-h-9 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm", stack && "col-span-2")}>
        <Switch checked={billable} disabled={flat} onCheckedChange={(b) => set({ billable: b })} aria-label="Abrechenbar" />
        <span>{flat ? "Intern, in der Pauschale enthalten" : billable ? "Abrechenbar" : "Nicht abrechenbar"}</span>
        {billable && minutes ? <span className="num whitespace-nowrap text-muted-foreground">· {formatCurrency(value)}</span> : null}
        {minutes && rounded !== minutes ? (
          <span className="num whitespace-nowrap text-muted-foreground">
            · wird gespeichert als {v.from ? `${v.from}–${addMinutesToTime(v.from, rounded)} (${formatDuration(rounded)})` : formatDuration(rounded)}
          </span>
        ) : null}
      </label>
    </div>
  );

  if (stack)
    return (
      <form onSubmit={submit} className="grid grid-cols-1 gap-4">
        {/* grid-cols-1 statt automatischer Spalte: sonst macht ein langer Text (Abschnitt, Projekt) die Spalte breiter als den Dialog (DESIGN_PRINCIPLES §7) */}
        <LabeledField label="Tätigkeit">{descriptionField}</LabeledField>
        <LabeledField label="Kunde / Projekt">
          <CustomerProjectPicker ctx={ctx} value={v} onChange={setCustomerProject} />
        </LabeledField>
        {sectionField}
        <div className="grid grid-cols-2 gap-3">
          <LabeledField label="Dauer">{durationField}</LabeledField>
          <LabeledField label="Datum">{dateField}</LabeledField>
        </div>
        {details}
        {/* Im Dialog bleibt der Fuß sichtbar, auch wenn der Inhalt auf dem Handy scrollt (wie beim Versenden) */}
        <div className="sticky -bottom-4 -mx-4 -mb-4 flex justify-end gap-2 border-t border-transparent bg-popover px-4 pt-2 pb-4 max-sm:border-border action-row">
          {onDone && (
            <Button type="button" variant="ghost" onClick={onDone}>
              Abbrechen
            </Button>
          )}
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />} {entryId ? "Speichern" : "Zeit erfassen"}
          </Button>
        </div>
      </form>
    );

  return (
    <form onSubmit={submit}>
      {/* Eine Zeile ab xl; darunter Tätigkeit oben, Rest darunter – nichts wird auf 0 px gequetscht */}
      <div className="grid grid-cols-2 items-center gap-2 lg:grid-cols-[minmax(0,1fr)_8.5rem_9.5rem_auto_auto] xl:grid-cols-[minmax(0,1fr)_13rem_8.5rem_9.5rem_auto_auto]">
        <div className="col-span-2 lg:col-span-5 xl:col-span-1">{descriptionField}</div>
        <CustomerProjectPicker ctx={ctx} value={v} onChange={setCustomerProject} className="col-span-2 lg:col-span-1" />
        {durationField}
        {dateField}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="relative size-9 justify-self-start" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-label="Weitere Angaben: Leistung, Uhrzeit, Stundensatz">
              <SlidersHorizontal />
              {!more && hiddenValues > 0 && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand" aria-hidden />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>Leistung, Uhrzeit, Stundensatz</TooltipContent>
        </Tooltip>
        <Button type="submit" disabled={pending} className="h-9 px-3.5">
          {pending ? <Spinner /> : <Plus />} Erfassen
        </Button>
      </div>
      {/* Abschnitt sichtbar, sobald das Projekt welche hat: Er bestimmt, wo die Zeit im Angebot zählt */}
      {sectionField && <div className="mt-3 sm:max-w-sm">{sectionField}</div>}
      {showDetails && <div className="mt-4 border-t pt-4">{details}</div>}
    </form>
  );
}

function LabeledField({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    // grid-cols-1: Die Spalte darf nicht mit dem längsten Text wachsen (Projektnamen, Abschnittstitel)
    <div className={cn("grid min-w-0 grid-cols-1 gap-1.5", className)}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}
