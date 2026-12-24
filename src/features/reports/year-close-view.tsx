"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronRight, Circle, FileArchive, FileDown, FileSpreadsheet, Lock, LockOpen, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { formatCurrency, formatDateTimeShort } from "@/lib/format";
import type { ManualCheckId, YearCloseCheck } from "@/lib/year-close";
import { cn } from "@/lib/utils";
import { closeYear, reopenYear, setYearCheck } from "./year-close-actions";
import type { YearCloseData } from "./year-close";

/**
 * Jahresabschluss: Checkliste (Häkchen aus den Daten, zwei Punkte zum Abhaken), die Zahlen des Jahres, Offene Posten
 * zum Stichtag und alles für die Steuerberatung. „Jahr abschließen“ hält fest, dass alles erledigt ist; Buchungen
 * ändern sich dadurch nicht.
 */
export function YearCloseView({ data, years }: { data: YearCloseData; years: number[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const y = data.year;
  const [cutoff, setCutoff] = useState(`${y}-12-31`);

  const toggle = (id: ManualCheckId, done: boolean) =>
    start(async () => {
      const r = await setYearCheck(y, id, done);
      if (!r.ok) toast.error(r.message);
    });
  const close = () =>
    start(async () => {
      const r = await closeYear(y);
      if (r.ok) toast.success(r.message, { description: "Gut gemacht. Das Steuer-Paket liegt bereit für die Steuerberatung." });
      else toast.error(r.message);
    });
  const reopen = () =>
    start(async () => {
      const r = await reopenYear(y);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={String(y)} onValueChange={(v) => router.push(`/berichte/jahresabschluss?jahr=${v}`)}>
          <SelectTrigger className="w-28" aria-label="Jahr">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((j) => (
              <SelectItem key={j} value={String(j)} className="num">
                {j}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {pending && <Spinner className="text-muted-foreground" />}
      </div>

      {data.closedAt && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-status-paid/30 bg-status-paid-bg px-4 py-3 text-sm sm:px-6">
          <Lock className="size-4 shrink-0 text-status-paid" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium">{y} ist abgeschlossen</span>, am <span className="num">{formatDateTimeShort(data.closedAt)}</span>. Buchungen bleiben änderbar; was sich danach ändert, siehst du hier.
          </p>
          <Button variant="outline" size="sm" className="bg-background" onClick={reopen} disabled={pending}>
            <LockOpen /> Wieder öffnen
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card className="shadow-none">
          <CardHeader>
            <div className="flex items-center gap-3">
              <ProgressRing value={data.done} max={data.checks.length} label={`${y}: ${data.done} von ${data.checks.length} erledigt`} />
              <div>
                <CardTitle>Checkliste {y}</CardTitle>
                <CardDescription className="num">
                  {data.done} von {data.checks.length} erledigt
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-1">
              {data.checks.map((c) => (
                <CheckRow key={c.id} c={c} onToggle={toggle} disabled={pending} />
              ))}
            </ul>
            {!data.closedAt && (
              <div className="flex flex-wrap items-center gap-3 border-t pt-4">
                <Button onClick={close} disabled={pending || !data.allDone}>
                  <Lock /> {y} abschließen
                </Button>
                <p className="text-sm text-muted-foreground">{data.allDone ? "Alles erledigt. Abschließen hält das fest, Buchungen bleiben änderbar." : "Erst wenn alle Punkte erledigt sind."}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Das Jahr in Zahlen</CardTitle>
              <CardDescription>Einnahmenüberschussrechnung {y}, vorläufig</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="num space-y-1.5 text-sm">
                <Row label="Einnahmen" value={formatCurrency(data.figures.income)} />
                <Row label="Ausgaben" value={formatCurrency(data.figures.expenses)} />
                <Row label="Überschuss" value={formatCurrency(data.figures.profit)} strong />
              </dl>
              <Button variant="outline" className="mt-2" asChild>
                <Link href={`/berichte?bericht=euer&jahr=${y}&zeitraum=J`}><ArrowRight /> EÜR mit allen Buchungen ansehen</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Offene Posten zum 31.12.</CardTitle>
              <CardDescription>Was zum Jahresende noch nicht bezahlt war, aus den Zahlungsdaten rekonstruiert</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <dl className="num space-y-1.5 text-sm">
                <Row label="Offene Forderungen" value={formatCurrency(data.openItems.receivables)} />
                <Row label="Unbezahlte Belege" value={formatCurrency(data.openItems.payables)} />
              </dl>
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="op-stichtag" className="text-xs text-muted-foreground">
                    Stichtag
                  </Label>
                  <Input id="op-stichtag" type="date" value={cutoff} onChange={(e) => setCutoff(e.target.value)} className="num w-40" />
                </div>
                <Button variant="outline" asChild>
                  <a href={`/api/berichte/offene-posten?stichtag=${cutoff}`}>
                    <FileSpreadsheet /> Als CSV
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Für die Steuerberatung</CardTitle>
              <CardDescription>Alles für die Erklärungen {y} an einem Ort</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-start gap-2">
              <Button variant="outline" asChild>
                <a href={`/api/berichte/steuerpaket?jahr=${y}&zeitraum=J`}>
                  <FileArchive /> Steuer-Paket {y} (.zip)
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={`/api/berichte/export?bericht=euer&jahr=${y}&zeitraum=J&format=pdf`}>
                  <FileDown /> EÜR als PDF
                </a>
              </Button>
              {data.datevConfigured ? (
                <>
                  <Button variant="outline" asChild>
                    <a href={`/api/export/datev?art=rechnungen&von=${y}-01-01&bis=${y}-12-31`}>
                      <FileSpreadsheet /> DATEV: Rechnungen {y}
                    </a>
                  </Button>
                  <Button variant="outline" asChild>
                    <a href={`/api/export/datev?art=belege&von=${y}-01-01&bis=${y}-12-31`}>
                      <FileSpreadsheet /> DATEV: Belege {y}
                    </a>
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  DATEV-Export nach Eintrag von Berater- und Mandantennummer in den{" "}
                  <Link href="/einstellungen/steuern" className="font-medium text-foreground underline-offset-2 hover:underline">
                    Einstellungen
                  </Link>
                  .
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong && "border-t pt-1.5 font-semibold")}>
      <dt className={cn(!strong && "text-muted-foreground")}>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function CheckRow({ c, onToggle, disabled }: { c: YearCloseCheck; onToggle: (id: ManualCheckId, done: boolean) => void; disabled: boolean }) {
  const text = (
    <span className="min-w-0 flex-1">
      <span className={cn("block text-sm", c.done && "text-muted-foreground")}>{c.label}</span>
      {c.detail && (!c.done || c.manual) && <span className="num block text-xs text-muted-foreground">{c.detail}</span>}
    </span>
  );
  if (c.manual)
    return (
      <li className="flex items-start gap-2">
        <Label className="-mx-2 flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 font-normal hover:bg-accent/60">
          <Checkbox checked={c.done} onCheckedChange={(v) => onToggle(c.id as ManualCheckId, v === true)} disabled={disabled} className="mt-0.5" />
          {text}
        </Label>
        {c.action && !c.done && (
          <Button asChild variant="outline" size="sm" className="mt-1 shrink-0">
            <Link href={c.action.href}>{c.action.label}</Link>
          </Button>
        )}
      </li>
    );
  const icon = c.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-paid" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-hidden />;
  return (
    <li>
      {!c.done && c.href ? (
        <Link href={c.href} className="-mx-2 flex items-start gap-2.5 rounded-md px-2 py-1.5 outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
          {icon}
          {text}
          <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-hidden />
        </Link>
      ) : (
        <div className="-mx-2 flex items-start gap-2.5 px-2 py-1.5">
          {icon}
          {text}
        </div>
      )}
    </li>
  );
}
