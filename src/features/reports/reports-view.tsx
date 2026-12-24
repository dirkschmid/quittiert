"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Check,
  CircleCheck,
  Copy,
  FileArchive,
  FileDown,
  FileSpreadsheet,
  Landmark,
  ReceiptText,
  ShieldCheck,
  TriangleAlert,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Meter } from "@/components/ui/meter";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { SectionTabs } from "@/components/section-tabs";
import { reportSections } from "./report-sections";
import type { AnalyticsData } from "./analytics";
import { AnalyticsView } from "./analytics-view";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCurrency, formatDate } from "@/lib/format";
import { periodCode, VAT_AMOUNT_KEYS } from "@/lib/reports";
import type { LimitState, ReportEntry, ReportLine, VatReturnLine } from "@/lib/reports";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { HelpHint } from "@/components/help/help-hint";
import { ElsterStep } from "./elster-card";
import { FilingStep } from "./filing-card";
import { Step } from "./step";
import { todayIso, VatPaymentStep } from "./vat-payment-section";
import { VatPaymentsCard } from "./vat-payments-card";
import type { ReportsData } from "./queries";

/** Klartext je ELSTER-Kennziffer; die Kennziffer selbst steht klein daneben (zum Abtippen). */
const PLAIN: Record<string, string> = {
  kz81: "Deine Umsätze zu 19\u00a0%",
  kz86: "Deine Umsätze zu 7\u00a0%",
  kz66: "Umsatzsteuer aus deinen Ausgaben (Vorsteuer)",
  kz46: "Einkäufe mit Reverse Charge, Anbieter in der EU",
  kz47: "Steuer darauf, die du selbst anmeldest",
  kz84: "Einkäufe mit Reverse Charge, Anbieter außerhalb der EU",
  kz85: "Steuer darauf, die du selbst anmeldest",
  kz67: "Dieselbe Steuer als Vorsteuer zurück",
  kz21: "Leistungen an Firmen im EU-Ausland",
  kz60: "Umsätze, für die dein Kunde die Steuer schuldet",
  kz41: "Lieferungen an Firmen im EU-Ausland",
  kz43: "Steuerfreie Umsätze, z. B. Ausfuhr",
  kz48: "Steuerfreie Umsätze ohne Vorsteuerabzug",
  kz87: "Umsätze zum Nullsatz",
  kz45: "Leistungen mit Leistungsort im Ausland",
};
const plainLabel = (l: Pick<ReportLine, "key" | "label">) => PLAIN[l.key] ?? l.label;

export type ReportTab = "ustva" | "euer" | "auswertungen";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

type Drill = { title: string; ref?: string; total: number; entries: ReportEntry[]; note?: string };

export function ReportsView({ data, tab, analytics }: { data: ReportsData; tab: ReportTab; analytics?: AnalyticsData | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [drill, setDrill] = useState<Drill | null>(null);
  const year = Number(data.period.from.slice(0, 4));
  const code = periodCode(data.period);

  const go = (next: { bericht?: ReportTab; jahr?: number; zeitraum?: string }) => {
    const q = new URLSearchParams({ bericht: next.bericht ?? tab, jahr: String(next.jahr ?? year), zeitraum: next.zeitraum ?? code });
    startTransition(() => router.push(`${pathname}?${q}`, { scroll: false }));
  };
  const exportHref = (format: "pdf" | "csv") => `/api/berichte/export?${new URLSearchParams({ bericht: tab, jahr: String(year), zeitraum: code, format })}`;
  const packageHref = `/api/berichte/steuerpaket?${new URLSearchParams({ jahr: String(year), zeitraum: code })}`;
  const exportMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-11 shrink-0 bg-card px-3 sm:hidden">
          {pending ? <Spinner /> : <Download />} Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem asChild>
          <a href={packageHref}>
            <FileArchive /> Komplettes Steuer-Paket (.zip)
          </a>
        </DropdownMenuItem>
        {tab !== "auswertungen" && (
          <>
            <DropdownMenuItem asChild>
              <a href={exportHref("pdf")}>
                <FileDown /> PDF
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={exportHref("csv")}>
                <FileSpreadsheet /> CSV
              </a>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  // Kennziffern bleiben sichtbar (ELSTER), EÜR-Zeilen und Kontonummern stehen nur im Export
  const open = (line: Pick<ReportLine, "key" | "label" | "ref" | "amount" | "entries" | "hint">) =>
    setDrill({ title: plainLabel(line), ref: line.ref?.startsWith("Kz") ? line.ref : undefined, total: line.amount, entries: line.entries, note: line.hint });

  return (
    <div className="space-y-6">
      {/* Bereichsreiter (Navigation) über den Filtern, damit beides nicht verwechselt wird */}
      <SectionTabs label="Berichte" items={reportSections(tab, { year, code, smallBusiness: data.profile.smallBusiness })} />
      {/* Zeitraum · Export */}
      {/* Zwei Gruppen, die nur als Ganzes umbrechen: Passt alles in eine Zeile, schiebt die wachsende linke Gruppe die
          Aktionen nach rechts; sonst stehen die Aktionen geschlossen und linksbündig in der nächsten Zeile */}
      {/* Handy: Auswahl über die volle Breite in zwei Zeilen, die Ausgaben gesammelt unter „Export“ daneben */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex grow flex-wrap items-center gap-3 max-sm:w-full">
          <PeriodPicker year={year} code={code} years={data.years} onChange={(jahr, zeitraum) => go({ jahr, zeitraum })} phoneAction={exportMenu} />
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:hidden">
          {pending && <Spinner className="text-muted-foreground" />}
          <Button variant="outline" size="sm" asChild>
            <a href={packageHref} title="Rechnungen, Belege, EÜR und Buchungsjournal des Zeitraums">
              <FileArchive /> Komplettes Steuer-Paket (.zip)
            </a>
          </Button>
          {tab !== "auswertungen" && (
            <>
              <Button variant="outline" size="sm" asChild>
                <a href={exportHref("pdf")}>
                  <FileDown /> PDF
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={exportHref("csv")}>
                  <FileSpreadsheet /> CSV
                </a>
              </Button>
            </>
          )}
        </div>
      </div>

      {data.pendingReceipts > 0 && (
        <p className="text-sm text-muted-foreground">
          <span className="num font-medium text-foreground">{data.pendingReceipts}</span> {data.pendingReceipts === 1 ? "Beleg ist" : "Belege sind"} noch nicht verbucht und {data.pendingReceipts === 1 ? "fehlt" : "fehlen"} in diesen Zahlen.{" "}
          <Link href="/belege" className="font-medium text-foreground underline underline-offset-4">
            Zu den Belegen
          </Link>
        </p>
      )}

      <div className={cn("transition-opacity", pending && "opacity-60")}>
        {tab === "auswertungen" && analytics ? (
          <AnalyticsView data={analytics} periodLabel={data.period.label} onOpen={setDrill} />
        ) : tab === "ustva" ? (
          data.profile.smallBusiness ? (
            <SmallBusinessCard data={data} onOpen={setDrill} />
          ) : (
            <VatReturnCard data={data} onOpen={open} year={year} code={code} />
          )
        ) : (
          <IncomeStatementView data={data} onOpen={open} />
        )}
      </div>

      <DrillDown drill={drill} onClose={() => setDrill(null)} />
    </div>
  );
}

/* ───────────────────────── Zeitraum ───────────────────────── */

function PeriodPicker({ year, code, years, onChange, phoneAction }: { year: number; code: string; years: number[]; onChange: (year: number, code: string) => void; phoneAction?: React.ReactNode }) {
  const kind = code === "J" ? "year" : code.startsWith("Q") ? "quarter" : "month";
  const now = new Date();
  const defaultMonth = `M${String((year === now.getFullYear() ? now.getMonth() : 11) + 1).padStart(2, "0")}`;
  const defaultQuarter = `Q${year === now.getFullYear() ? Math.floor(now.getMonth() / 3) + 1 : 4}`;
  // Ein Schritt vor oder zurück wie in der Zeiterfassung, auch über den Jahreswechsel; am Handy reichen die Auswahlfelder
  const step = (by: 1 | -1): [number, string] => {
    if (kind === "year") return [year + by, code];
    const size = kind === "month" ? 12 : 4;
    const i = Number(code.slice(1)) - 1 + by;
    const n = ((i + size) % size) + 1;
    return [year + Math.floor(i / size), kind === "month" ? `M${String(n).padStart(2, "0")}` : `Q${n}`];
  };
  const stepButton = (by: 1 | -1) => {
    const [y, c] = step(by);
    const label = kind === "month" ? (by < 0 ? "Vorheriger Monat" : "Nächster Monat") : `${by < 0 ? "Vorheriges" : "Nächstes"} ${kind === "year" ? "Jahr" : "Quartal"}`;
    return (
      <Button variant="ghost" size="icon-sm" className="max-sm:hidden" onClick={() => onChange(y, c)} disabled={!years.includes(y)} aria-label={label} title={label}>
        {by < 0 ? <ChevronLeft /> : <ChevronRight />}
      </Button>
    );
  };
  return (
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={kind}
        onValueChange={(v) => v && onChange(year, v === "year" ? "J" : v === "quarter" ? defaultQuarter : defaultMonth)}
        aria-label="Zeitraum"
        className="bg-card max-sm:w-full max-sm:*:flex-1"
      >
        <ToggleGroupItem value="month" className="px-3">
          Monat
        </ToggleGroupItem>
        <ToggleGroupItem value="quarter" className="px-3">
          Quartal
        </ToggleGroupItem>
        <ToggleGroupItem value="year" className="px-3">
          Jahr
        </ToggleGroupItem>
      </ToggleGroup>
      {stepButton(-1)}
      {kind !== "year" && (
        <Select value={code} onValueChange={(v) => onChange(year, v)}>
          <SelectTrigger size="sm" className="w-36 bg-card max-sm:w-auto max-sm:min-w-0 max-sm:flex-1" aria-label={kind === "month" ? "Monat" : "Quartal"}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {kind === "month"
              ? MONTHS.map((m, i) => (
                  <SelectItem key={m} value={`M${String(i + 1).padStart(2, "0")}`}>
                    {m}
                  </SelectItem>
                ))
              : [1, 2, 3, 4].map((q) => (
                  <SelectItem key={q} value={`Q${q}`}>
                    {q}. Quartal
                  </SelectItem>
                ))}
          </SelectContent>
        </Select>
      )}
      <Select value={String(year)} onValueChange={(v) => onChange(Number(v), code)}>
        <SelectTrigger size="sm" className={cn("num w-24 bg-card", kind === "year" && "max-sm:w-auto max-sm:flex-1")} aria-label="Jahr">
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
      {stepButton(1)}
      {phoneAction}
    </div>
  );
}

/* ───────────────────────── Kleinunternehmer ───────────────────────── */

function SmallBusinessCard({ data, onOpen }: { data: ReportsData; onOpen: (d: Drill) => void }) {
  const m = data.monitor;
  const blocked = m.priorYear.state === "exceeded" || m.currentYear.state === "exceeded";
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-status-paid" aria-hidden /> Als Kleinunternehmer keine Voranmeldung
            <HelpHint id="kleinunternehmer-grenzen" />
          </CardTitle>
          <CardDescription>
            Als Kleinunternehmer stellst du Rechnungen ohne Umsatzsteuer und gibst keine Voranmeldungen ab. Einmal im Jahr reichst du die Umsatzsteuererklärung ein, falls das Finanzamt sie verlangt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <LimitBar
            title={`Umsatz ${m.year - 1}`}
            caption="Vorjahr: höchstens 25.000 €"
            revenue={m.priorYear.revenue}
            limit={m.priorYear.limit}
            state={m.priorYear.state}
            onOpen={() => onOpen({ title: `Vereinnahmte Entgelte ${m.year - 1}`, total: m.priorYear.revenue, entries: m.priorYear.entries })}
          />
          <LimitBar
            title={`Umsatz ${m.year}`}
            caption="Laufendes Jahr: höchstens 100.000 €"
            revenue={m.currentYear.revenue}
            limit={m.currentYear.limit}
            state={m.currentYear.state}
            onOpen={() => onOpen({ title: `Vereinnahmte Entgelte ${m.year}`, total: m.currentYear.revenue, entries: m.currentYear.entries })}
          />
        </CardContent>
      </Card>

      <Card className={cn("shadow-none", blocked ? "ring-status-overdue/40" : m.nextYearAtRisk && "ring-status-open/40")}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {blocked ? (
              <CircleAlert className="size-4 text-status-overdue" aria-hidden />
            ) : m.nextYearAtRisk ? (
              <TriangleAlert className="size-4 text-status-open" aria-hidden />
            ) : (
              <CircleCheck className="size-4 text-status-paid" aria-hidden />
            )}
            {blocked ? "Grenze überschritten" : m.nextYearAtRisk ? `Achtung für ${m.year + 1}` : "Alles im Rahmen"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          {m.priorYear.state === "exceeded" && (
            <p>
              <span className="font-medium text-foreground">Vorjahresumsatz über 25.000 €:</span> Die Kleinunternehmerregelung gilt {m.year} nicht. Stell unter Einstellungen, Steuern auf Regelbesteuerung um und sprich mit deiner Steuerberatung.
            </p>
          )}
          {m.currentYear.state === "exceeded" && (
            <p>
              <span className="font-medium text-foreground">Über 100.000 € im laufenden Jahr:</span> Ab dem Umsatz, mit dem die Grenze überschritten wurde, gilt die Regelbesteuerung. Schon diese Rechnung braucht Umsatzsteuer.
            </p>
          )}
          {!blocked && m.nextYearAtRisk && (
            <p>
              Du hast {m.year} schon mehr als 25.000 € eingenommen. Für {m.year} bleibst du Kleinunternehmer, ab {m.year + 1} gilt die Regelbesteuerung.
            </p>
          )}
          {!blocked && !m.nextYearAtRisk && <p>Beide Umsatzgrenzen sind eingehalten. Ab 80 % warnt dich diese Seite.</p>}
          <p className="text-xs">Gemessen an den vereinnahmten Entgelten (Zahlungseingänge, netto) nach § 19 Abs. 1 UStG in der Fassung ab 2025.</p>
        </CardContent>
      </Card>
    </div>
  );
}

function LimitBar({ title, caption, revenue, limit, state, onOpen }: { title: string; caption: string; revenue: number; limit: number; state: LimitState; onOpen: () => void }) {
  const label = state === "exceeded" ? "überschritten" : state === "warn" ? "nah an der Grenze" : "im Rahmen";
  const Icon = state === "exceeded" ? CircleAlert : state === "warn" ? TriangleAlert : CircleCheck;
  return (
    <button type="button" onClick={onOpen} className="group block w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{title}</span>
        <span className="num text-sm">
          <span className="font-semibold">{formatCurrency(revenue)}</span>
          <span className="text-muted-foreground"> von {formatCurrency(limit)}</span>
        </span>
      </div>
      <Meter value={revenue} max={limit} size="lg" tone={state === "exceeded" ? "over" : state === "warn" ? "warn" : "accent"} mark={0.8} label={title} className="mt-2" />
      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{caption}</span>
        <span className={cn("flex items-center gap-1", state === "exceeded" ? "text-status-overdue" : state === "warn" ? "text-status-open" : "")}>
          <Icon className="size-3" aria-hidden /> <span className="num">{Math.round((revenue / limit) * 100)} %</span> · {label}
          <ChevronRight className="size-3" aria-hidden />
        </span>
      </div>
    </button>
  );
}

/* ───────────────────────── UStVA ───────────────────────── */

function VatReturnCard({ data, onOpen, year, code }: { data: ReportsData; onOpen: (l: ReportLine) => void; year: number; code: string }) {
  const v = data.vat;
  const refund = v.payable < 0;
  const isVatPeriod = (data.vatPeriod === "MONTHLY" && data.period.kind === "month") || (data.vatPeriod === "QUARTERLY" && data.period.kind === "quarter");
  const today = todayIso();
  const early = data.period.from > today ? "Der Zeitraum hat noch nicht begonnen. " : data.period.to >= today ? "Der Zeitraum läuft noch, die Werte ändern sich bis zum Ende. " : "";
  // Zahlungen können auch ohne festgehaltene Abgabe da sein (Bankabgleich)
  const showPayment = data.vatPayments.length > 0 || (!!data.filing && data.filing.latest.payable !== 0);
  const paymentStep = (n: number) => <VatPaymentStep n={n} key={`${data.period.key}-${data.filing?.latest.version ?? 0}`} data={data} />;
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="space-y-4">
        {data.undecidedReverseCharge.length > 0 && (
          <div className="rounded-lg border border-status-open/30 bg-status-open-bg p-4 text-sm" data-testid="reverse-charge-open">
            <p className="flex items-center gap-1 font-medium">
              Reverse Charge: Sitz des Anbieters fehlt <HelpHint id="reverse-charge-eingang" />
            </p>
            <p className="text-muted-foreground">Diese Belege fehlen in der Voranmeldung. Öffne sie und wähl unter „Reverse Charge“, wo der Anbieter sitzt.</p>
            <ul className="mt-2 divide-y divide-status-open/20">
              {data.undecidedReverseCharge.map((r) => (
                <li key={r.id}>
                  <Link href={`/belege/${r.id}`} className="flex min-h-11 items-center gap-2 rounded-md outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0 flex-1 truncate font-medium">{r.supplier}</span>
                    <span className="num text-muted-foreground">{formatDate(r.date)}</span>
                    <ChevronRight className="size-4 shrink-0" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Card className="gap-0 py-0 shadow-none">
          <CardHeader className="border-b py-6 max-sm:px-4">
            <CardTitle className="flex items-center gap-1">
              Umsatzsteuer-Voranmeldung · {data.period.label} <HelpHint id="ustva" />
            </CardTitle>
            <CardDescription className="space-y-0.5">
              <span className="flex items-center gap-1">
                {v.method === "IST" ? "Umsätze nach Zahlungseingang (Ist-Versteuerung)" : "Umsätze nach Rechnungsdatum (Soll-Versteuerung)"} <HelpHint id="ist-soll" />
              </span>
              <span className="flex items-center gap-1">
                Die kleinen Kennziffern zeigen, wohin der Wert in ELSTER gehört <HelpHint id="kennziffer" />
              </span>
            </CardDescription>
          </CardHeader>
          <ul className="divide-y">
            {v.lines.map((l) => (
              <VatRow key={l.key} line={l} onOpen={() => onOpen(l)} />
            ))}
          </ul>
          {/* Das Ergebnis steht als Summe unter den Zeilen, aus denen es entsteht (wie in der EÜR) */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t bg-muted/30 px-4 py-4 sm:px-6">
            <button type="button" onClick={() => onOpen(v.payableLine)} className="min-w-0 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block text-sm font-medium">
                {refund ? "Das bekommst du zurück" : "Das zahlst du ans Finanzamt"} <span className="num text-xs font-normal text-muted-foreground">· Kz 83</span>
              </span>
              <span className={cn("num flex items-center gap-1 text-3xl font-semibold tracking-tight", refund && "text-status-paid")}>
                {formatCurrency(Math.abs(v.payable))} <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </span>
              <span className="block text-xs text-muted-foreground">{v.payableLine.hint}</span>
            </button>
            <CopyButton label="Kz 83" value={v.payableLine.copyValue} variant="outline" />
          </div>
        </Card>
        <p className="flex items-start gap-1 px-1 text-xs text-muted-foreground">
          <span>Einkäufe mit Reverse Charge (z. B. Adobe oder Google aus Irland) zählen mit, sobald am Beleg der Sitz des Anbieters steht. Nicht enthalten: Barverkäufe ohne Rechnung und nachträgliche Berichtigungen.</span>
          <HelpHint id="reverse-charge-eingang" className="-mt-0.5" />
        </p>
      </div>

      {/* Ein Ablauf, eine Karte: abgeben, festhalten, zahlen. Nur für den eigenen Voranmeldungszeitraum */}
      {isVatPeriod ? (
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>So gibst du ab</CardTitle>
            <CardDescription>
              {early}
              Abgabe und Zahlung bis <span className="num font-medium text-foreground">{formatDate(data.vatDue)}</span> ({data.vatDeadlineExtension ? "mit" : "ohne"}{" "}
              <Link href="/einstellungen/steuern" className="underline underline-offset-2 hover:text-foreground">
                Dauerfristverlängerung
              </Link>
              ).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="divide-y text-sm">
              <ElsterStep n={1} data={data} year={year} code={code} />
              <FilingStep n={2} data={data} year={year} code={code} />
              {showPayment ? (
                paymentStep(3)
              ) : (
                !data.filing &&
                v.payable !== 0 && (
                  <Step n={3} title={refund ? "Erstattung vom Finanzamt" : "Zahlung ans Finanzamt"}>
                    <p className="text-muted-foreground">Erfasst du hier, sobald die Abgabe festgehalten ist. Dann zählt sie in der EÜR.</p>
                  </Step>
                )
              )}
            </ol>
          </CardContent>
        </Card>
      ) : (
        <Card size="sm" className="shadow-none">
          <CardContent className="space-y-4 text-sm">
            <p className="text-muted-foreground">
            Du gibst {data.vatPeriod === "MONTHLY" ? "monatlich" : "vierteljährlich"} ab. Diese Ansicht fasst einen anderen Zeitraum zusammen, z. B. als Kontrolle für die Jahreserklärung.
            </p>
            {/* Früher anders abgegeben (Wechsel zwischen Monat und Quartal): Die alte Abgabe bleibt festzuhalten */}
            {data.period.kind !== "year" && (
              <ol className="divide-y border-t pt-4">
                <FilingStep n={1} data={data} year={year} code={code} />
                {showPayment && paymentStep(2)}
              </ol>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function VatRow({ line, onOpen }: { line: VatReturnLine; onOpen: () => void }) {
  return (
    <li className="flex items-center gap-2 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:gap-3 sm:px-6">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm">{plainLabel(line)}</span>
          <span className="num block text-xs text-muted-foreground">
            {[line.ref, line.tax !== undefined ? `Steuer ${formatCurrency(line.tax)}` : null, line.entries.length ? `${line.entries.length}\u00a0${line.entries.length === 1 ? "Eintrag" : "Einträge"}` : null].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="amount text-sm font-bold">{VAT_AMOUNT_KEYS.has(line.key) ? formatCurrency(line.amount) : `${line.amount.toLocaleString("de-DE")} €`}</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <CopyButton label={line.ref ?? line.label} value={line.copyValue} />
    </li>
  );
}

function CopyButton({ label, value, variant = "ghost" }: { label: string; value: string; variant?: "ghost" | "outline" }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} kopiert`, { description: value });
      // Kurzes Häkchen am Knopf, damit man es auch ohne Blick auf den Toast sieht
      setDone(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error("Kopieren nicht möglich", { description: value });
    }
  };
  const icon = done ? <Check key="done" className="animate-in text-status-paid duration-150 fade-in zoom-in-50" /> : <Copy key="copy" />;
  return variant === "outline" ? (
    <Button variant="outline" size="sm" onClick={copy}>
      {icon} {done ? "Kopiert" : "Betrag kopieren"}
    </Button>
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" onClick={copy} aria-label={`${label} kopieren`}>
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>Für ELSTER kopieren: {value}</TooltipContent>
    </Tooltip>
  );
}

/* ───────────────────────── EÜR ───────────────────────── */

function IncomeStatementView({ data, onOpen }: { data: ReportsData; onOpen: (l: ReportLine) => void }) {
  const s = data.statement;
  const prev = data.prevStatement;
  const delta = s.profit - prev.profit;
  const loss = s.profit < 0;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="shadow-none lg:col-span-1">
          <CardHeader>
            <CardDescription className="flex items-center gap-1">
              Vorläufiger {loss ? "Verlust" : "Gewinn"} · {data.period.label} <HelpHint id="euer" />
            </CardDescription>
            <CardTitle className={cn("num text-3xl font-semibold tracking-tight", loss && "text-status-overdue")}>{formatCurrency(s.profit)}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p>
              {delta >= 0 ? <ArrowUpRight className="mr-1 inline size-4 align-[-3px] text-status-paid" aria-hidden /> : <ArrowDownRight className="mr-1 inline size-4 align-[-3px] text-status-overdue" aria-hidden />}
              <span className="num font-medium text-foreground">{formatCurrency(Math.abs(delta))}</span> {delta >= 0 ? "mehr" : "weniger"} als {prev.period.label}
            </p>
            <p className="mt-0.5 text-xs">
              Vorjahr <span className="num">{formatCurrency(prev.profit)}</span>
            </p>
          </CardContent>
        </Card>
        <Stat label="Betriebseinnahmen" value={s.totalIncome} previous={prev.totalIncome} icon={Landmark} />
        <Stat label="Betriebsausgaben" value={s.totalExpenses} previous={prev.totalExpenses} icon={ReceiptText} />
      </div>

      {s.unpaidReceipts.length > 0 && (
        <button
          type="button"
          onClick={() => onOpen({ key: "unpaid", label: "Verbuchte Belege ohne Zahlungsdatum", amount: s.unpaidReceipts.reduce((a, e) => a + e.amount, 0), entries: s.unpaidReceipts })}
          className="flex w-full items-center gap-3 rounded-xl border border-status-open/30 bg-status-open-bg px-6 py-3.5 text-left text-sm text-status-open outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            <span className="num font-medium">{s.unpaidReceipts.length}</span> {s.unpaidReceipts.length === 1 ? "Beleg zählt" : "Belege zählen"} noch nicht: Ausgaben gehen erst mit dem Zahlungsdatum in die EÜR ein (§ 11 EStG).
          </span>
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        </button>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <LinesCard title="Betriebseinnahmen" description="Zahlungseingänge im Zeitraum (Zuflussprinzip). Stornos mit negativem Vorzeichen." lines={s.income} total={s.totalIncome} empty="Keine Zahlungseingänge in diesem Zeitraum." onOpen={onOpen} />
        <LinesCard
          title="Betriebsausgaben"
          description={data.profile.smallBusiness ? "Bezahlte Belege brutto: Als Kleinunternehmer ziehst du keine Vorsteuer ab." : "Bezahlte Belege netto, Vorsteuer als eigene Zeile."}
          lines={s.expenses}
          total={s.totalExpenses}
          empty="Keine bezahlten Belege in diesem Zeitraum."
          onOpen={onOpen}
        />
      </div>

      {!data.profile.smallBusiness && <VatPaymentsCard data={data} />}

      <p className="text-xs text-muted-foreground">
        Abschreibungen kommen aus den{" "}
        <Link href="/anlagen" className="underline underline-offset-2 hover:text-foreground">
          Anlagen
        </Link>
        . {data.profile.smallBusiness ? "" : "Die Umsatzsteuer, die du ans Finanzamt zahlst oder zurückbekommst, erfasst du an der abgegebenen Voranmeldung, im Bankabgleich oder oben unter „Zahlungen ans Finanzamt“. "}Noch vorläufig, weil Privatanteile und Geldeinlagen fehlen. Für die Anlage EÜR ergänzt du sie oder deine Steuerberatung.
      </p>
    </div>
  );
}

function Stat({ label, value, previous, icon: Icon }: { label: string; value: number; previous: number; icon: React.ElementType }) {
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardDescription className="flex items-center gap-2 text-xs font-medium">
          <Icon className="size-4" aria-hidden /> {label}
        </CardDescription>
        <CardTitle className="num text-[1.65rem] font-bold tracking-[-0.03em]">{formatCurrency(value)}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Vorjahr <span className="num">{formatCurrency(previous)}</span>
      </CardContent>
    </Card>
  );
}

function LinesCard({ title, description, lines, total, empty, onOpen }: { title: string; description: string; lines: ReportLine[]; total: number; empty: string; onOpen: (l: ReportLine) => void }) {
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardHeader className="border-b py-6">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {lines.length === 0 ? (
        <p className="px-6 py-8 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {lines.map((l) => (
            <li key={l.key}>
              <button
                type="button"
                onClick={() => onOpen(l)}
                className={cn("flex w-full items-center gap-3 px-6 py-3.5 text-left text-sm transition-colors outline-none hover:bg-muted/40 focus-visible:bg-muted/40", l.informational && "py-2 pl-10 text-muted-foreground")}
              >
                <span className="min-w-0 flex-1">
                  <span className="block">{l.label}</span>
                  {l.hint && <span className="block text-xs text-muted-foreground">{l.hint}</span>}
                </span>
                <span className={cn("amount", !l.informational && "font-bold")}>{l.informational ? `(${formatCurrency(l.amount)})` : formatCurrency(l.amount)}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between border-t bg-muted/30 px-6 py-3.5 text-sm font-semibold">
        <span>Summe</span>
        <span className="amount pr-7">{formatCurrency(total)}</span>
      </div>
    </Card>
  );
}

/* ───────────────────────── Drill-down ───────────────────────── */

function DrillDown({ drill, onClose }: { drill: Drill | null; onClose: () => void }) {
  return (
    <Sheet open={!!drill} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        {drill && (
          <>
            <SheetHeader className="border-b p-6">
              <SheetTitle>{drill.title}</SheetTitle>
              <SheetDescription>
                {drill.ref && <span className="num">{drill.ref} · </span>}
                <span className="num">{drill.entries.length}</span> {drill.entries.length === 1 ? "Eintrag" : "Einträge"} · <span className="num font-medium text-foreground">{formatCurrency(drill.total)}</span>
              </SheetDescription>
              {drill.note && <p className="text-xs text-muted-foreground">{drill.note}</p>}
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {drill.entries.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">Nichts in diesem Zeitraum.</p>
              ) : (
                <ul className="divide-y">
                  {[...drill.entries]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((e) => (
                      <li key={e.id}>
                        <Link href={e.href} className="flex items-center gap-3 px-6 py-3 text-sm transition-colors hover:bg-muted/40">
                          <span className="num w-20 shrink-0 text-xs text-muted-foreground">{formatDate(e.date)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="num block truncate font-medium">{e.title}</span>
                            <span className="block truncate text-xs text-muted-foreground">{e.detail}</span>
                          </span>
                          <span className={cn("amount", e.amount < 0 && "text-status-overdue")}>{formatCurrency(e.amount)}</span>
                        </Link>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
