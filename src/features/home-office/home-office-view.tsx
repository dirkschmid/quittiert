"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Check, ChevronLeft, ChevronRight, House, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { HelpHint } from "@/components/help/help-hint";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useFieldErrors } from "@/hooks/use-field-errors";
import { countedDays, dayCount, dayLimit, homeOfficeAmount, MAX_DAYS, monthWeeks } from "@/lib/home-office";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveOtherJobDays, setHomeOfficeDays } from "./actions";
import type { HomeOfficeYearData } from "./queries";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const WEEKDAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

type Change = { dates: string[]; atHome: boolean | null };

/**
 * Homeoffice-Tage eines Jahres: Kalender zum Antippen, Vorschläge aus der Zeiterfassung. Am großen Bildschirm steht das
 * ganze Jahr da, am Handy ein Monat mit fingergroßen Tagen und Pfeilen.
 */
export function HomeOfficeView({ data, years }: { data: HomeOfficeYearData; years: number[] }) {
  const { year, today } = data;
  const router = useRouter();
  const [state, change] = useOptimistic({ days: data.days, suggested: data.suggested }, (s, c: Change) => {
    const hit = new Set(c.dates);
    const rest = s.days.filter((d) => !hit.has(d));
    return {
      days: c.atHome ? [...rest, ...c.dates] : rest,
      suggested: c.atHome === null ? [...new Set([...s.suggested, ...c.dates.filter((d) => data.worked.includes(d))])] : s.suggested.filter((d) => !hit.has(d)),
    };
  });
  const [, startTransition] = useTransition();
  const [editingJob, setEditingJob] = useState(false);
  const isCurrent = today.startsWith(`${year}-`);
  const [month, setMonth] = useState(() => {
    // Handy: dort anfangen, wo zuletzt etwas offen ist
    const start = data.suggested.at(-1) ?? (isCurrent ? today : `${year}-12`);
    return Number(start.slice(5, 7)) - 1;
  });

  const days = new Set(state.days);
  const suggested = new Set(state.suggested);
  const counted = countedDays({ days: state.days, otherJobDays: { [year]: data.otherJobDays } }).length;
  const limit = dayLimit(data.otherJobDays);

  const apply = (dates: string[], atHome: boolean | null, undo?: false | null) =>
    startTransition(async () => {
      change({ dates, atHome });
      const r = await setHomeOfficeDays(dates, atHome);
      if (!r.ok) toast.error(r.message);
      else if (undo !== undefined) toast.success(r.message, { action: { label: "Rückgängig", onClick: () => apply(dates, undo) } });
    });
  // Ein Tag mit erfasster Zeit gilt nach dem Wegtippen als entschieden, sonst käme er sofort wieder als Vorschlag
  const toggle = (d: string) => apply([d], !days.has(d) ? true : data.worked.includes(d) ? false : null);

  const todayDone = days.has(today);
  const over = state.days.length - counted;
  const calendar = useRef<HTMLDivElement>(null);
  const one = state.suggested.length === 1;
  // Die Karte verschwindet danach: Der Fokus geht zum Kalender, wo das Ergebnis steht
  const decideAll = (atHome: boolean) => {
    apply(state.suggested, atHome, null);
    calendar.current?.focus();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={String(year)} onValueChange={(v) => router.push(`/homeoffice?jahr=${v}`)}>
          <SelectTrigger size="sm" className="num w-24 bg-card" aria-label="Jahr">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)} className="num">
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="flex items-center gap-1 text-sm md:mr-auto" aria-live="polite">
          <span>
            <span className="num font-medium">{dayCount(counted)}</span> · <span className="num font-medium">{formatCurrency(homeOfficeAmount(counted))}</span> Ausgaben
          </span>
          <HelpHint id="homeoffice" />
        </p>
        {isCurrent && (
          <Button
            variant={todayDone ? "outline" : "default"}
            className="max-md:order-first max-md:h-11 max-md:w-full"
            onClick={() => (todayDone ? toggle(today) : apply([today], true, data.worked.includes(today) && !suggested.has(today) ? false : null))}
          >
            {todayDone ? <X /> : <House />} {todayDone ? "Heute herausnehmen" : "Heute eintragen"}
          </Button>
        )}
        {over > 0 && (
          <p className="w-full text-sm text-muted-foreground">
            {dayCount(over)} über der Grenze von {dayCount(limit)} {over === 1 ? "zählt" : "zählen"} nicht mit.
          </p>
        )}
      </div>

      {state.suggested.length > 0 && (
        <Card className="gap-4 shadow-none">
          <div className="px-6">
            <h2 className="font-heading font-semibold">Warst du an {one ? "diesem Tag" : `diesen ${state.suggested.length} Tagen`} zu Hause?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {one
                ? "Du hast an einem Tag Zeit erfasst, der noch offen ist. Er ist im Kalender gestrichelt."
                : `Du hast an ${state.suggested.length} Tagen Zeit erfasst, die noch offen sind. Sie sind im Kalender gestrichelt. Tipp einzelne an, oder übernimm alle und tipp die Tage wieder weg, an denen du woanders gearbeitet hast.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 px-6">
            <Button variant="outline" onClick={() => decideAll(true)}>
              <Check /> {one ? "Ja, eintragen" : "Alle übernehmen"}
            </Button>
            <Button variant="outline" onClick={() => decideAll(false)}>
              <X /> {one ? "Nein" : "Keinen davon"}
            </Button>
          </div>
        </Card>
      )}

      <Card ref={calendar} tabIndex={-1} role="group" aria-label={`Kalender ${year}`} className="gap-4 p-4 shadow-none outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:p-6">
        <div className="flex items-center justify-between md:hidden">
          <Button variant="outline" size="icon" className="size-11" aria-label="Voriger Monat" disabled={month === 0} onClick={() => setMonth((m) => m - 1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" className="order-last size-11" aria-label="Nächster Monat" disabled={month === 11} onClick={() => setMonth((m) => m + 1)}>
            <ChevronRight />
          </Button>
          <p className="font-heading font-semibold" aria-live="polite">
            {MONTHS[month]} {year}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
          {MONTHS.map((name, m) => (
            <Month key={name} name={name} year={year} month={m} today={today} days={days} suggested={suggested} onToggle={toggle} className={m === month ? undefined : "max-md:hidden"} />
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t pt-4 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-4 rounded bg-primary" /> zu Hause gearbeitet
          </li>
          {state.suggested.length > 0 && (
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-4 rounded border border-dashed border-foreground/60" /> Zeit erfasst, noch offen
            </li>
          )}
        </ul>
      </Card>

      <Card className="shadow-none">
        <div className="flex flex-wrap items-center gap-4 px-6">
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="flex items-center gap-2 font-heading font-semibold">
              <Briefcase className="size-4 text-muted-foreground" aria-hidden /> Homeoffice im Hauptjob
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.otherJobDays > 0
                ? `${dayCount(data.otherJobDays)} setzt du ${year} schon dort an. Für die Selbständigkeit bleiben höchstens ${dayCount(limit)}.`
                : `Bist du auch angestellt und setzt dort Homeoffice-Tage an? Zusammen zählen höchstens ${MAX_DAYS} Tage im Jahr.`}
              {" Warst du an einem Tag auch im Büro, zählt er trotzdem, wenn du für die Selbständigkeit dauerhaft keinen anderen Arbeitsplatz hast."}
            </p>
          </div>
          <Button variant="outline" onClick={() => setEditingJob(true)}>
            <Pencil /> {data.otherJobDays > 0 ? "Tage ändern" : "Tage angeben"}
          </Button>
        </div>
      </Card>

      <Dialog open={editingJob} onOpenChange={setEditingJob}>
        <DialogContent className="sm:max-w-md">
          <OtherJobForm year={year} value={data.otherJobDays} onClose={() => setEditingJob(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Pfeiltasten wechseln den Tag; je Monat gibt es nur einen Halt mit der Tabulatortaste */
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

function Month({ name, year, month, today, days, suggested, onToggle, className }: { name: string; year: number; month: number; today: string; days: Set<string>; suggested: Set<string>; onToggle: (d: string) => void; className?: string }) {
  const [active, setActive] = useState(0);
  const weeks = monthWeeks(year, month);
  const count = weeks.flat().filter((d) => d && days.has(d)).length;
  const open = weeks.flat().filter((d) => d && suggested.has(d)).length;
  return (
    <section aria-label={`${name} ${year}`} className={className}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-sm font-semibold max-md:sr-only">{name}</h2>
        <p className="num text-sm text-muted-foreground max-md:mx-auto">{[count || !open ? (count ? dayCount(count) : "Kein Tag") : null, open ? `${open} offen` : null].filter(Boolean).join(" · ")}</p>
      </div>
      <div
        className="grid grid-cols-7 gap-1"
        onKeyDown={(e) => {
          const step = STEP[e.key];
          if (!step) return;
          e.preventDefault();
          e.currentTarget.querySelector<HTMLButtonElement>(`button[data-day="${active + 1 + step}"]:not(:disabled)`)?.focus();
        }}
      >
        {WEEKDAYS.map((w) => (
          <span key={w} aria-hidden className="text-center text-xs text-muted-foreground">
            {w.slice(0, 2)}
          </span>
        ))}
        {weeks.flatMap((week, w) =>
          week.map((d, i) => {
            if (!d) return <span key={`${w}-${i}`} />;
            const on = days.has(d);
            const undecided = suggested.has(d);
            const day = Number(d.slice(8));
            return (
              <button
                key={d}
                type="button"
                data-day={day}
                tabIndex={day === active + 1 ? 0 : -1}
                onFocus={() => setActive(day - 1)}
                aria-pressed={on}
                aria-label={`${WEEKDAYS[i]}, ${day}. ${name}${undecided ? ", Zeit erfasst, noch offen" : ""}`}
                aria-current={d === today ? "date" : undefined}
                disabled={d > today}
                onClick={() => onToggle(d)}
                className={cn(
                  "num h-11 rounded-md text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:text-muted-foreground disabled:opacity-50 md:h-8",
                  on ? "bg-primary font-semibold text-primary-foreground hover:bg-primary/85" : "hover:bg-accent",
                  undecided && "border border-dashed border-foreground/60",
                  d === today && "underline underline-offset-4",
                )}
              >
                {day}
              </button>
            );
          }),
        )}
      </div>
    </section>
  );
}

function OtherJobForm({ year, value, onClose }: { year: number; value: number; onClose: () => void }) {
  const [days, setDays] = useState(value ? String(value) : "");
  const [errors, setErrors] = useFieldErrors({ days });
  const [pending, startTransition] = useTransition();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const r = await saveOtherJobDays(year, days);
      if (r.ok) {
        toast.success(r.message);
        onClose();
      } else {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.message);
      }
    });
  };
  const error = errors.days?.[0];
  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Homeoffice im Hauptjob {year}</DialogTitle>
        <DialogDescription>Die 6 € gibt es je Tag nur einmal. Trag einen Tag, den du beim Hauptjob ansetzt, hier nicht noch einmal im Kalender ein.</DialogDescription>
      </DialogHeader>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="other-job-days">Tage beim Hauptjob</FieldLabel>
        <Input id="other-job-days" value={days} onChange={(e) => setDays(e.target.value)} inputMode="numeric" className="num w-32 text-right" placeholder="0" autoFocus />
        {error ? <FieldError>{error}</FieldError> : <FieldDescription>So viele, wie du in der Steuererklärung in der Anlage N einträgst.</FieldDescription>}
      </Field>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />} Speichern
        </Button>
      </DialogFooter>
    </form>
  );
}
