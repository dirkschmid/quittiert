"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ExpenseRow } from "@/lib/analytics";
import { formatCurrency } from "@/lib/format";
import type { ReportEntry } from "@/lib/reports";
import { cn } from "@/lib/utils";
import { rejectionLabel } from "@/features/documents/follow-up";
import type { AnalyticsData } from "./analytics";

type Open = (d: { title: string; total: number; entries: ReportEntry[]; note?: string }) => void;

const pct = (v: number) => `${Math.round(v * 100)} %`;
const hours = (h: number) => `${h.toLocaleString("de-DE", { maximumFractionDigits: 1 })} h`;
const LIMIT = 8;

/** Veränderung zum Vorjahr in einem Wort: „+18 %“, „−5 %“, „neu“ */
function delta(now: number, prev: number): { text: string; tone: "up" | "down" | "flat" } | null {
  if (Math.abs(prev) < 0.01) return Math.abs(now) >= 0.01 ? { text: "neu", tone: "flat" } : null;
  const d = (now - prev) / Math.abs(prev);
  if (Math.abs(d) < 0.005) return { text: "wie Vorjahr", tone: "flat" };
  return {
    text: `${d > 0 ? "+" : "−"}${Math.round(Math.abs(d) * 100)} %`,
    tone: d > 0 ? "up" : "down",
  };
}

/**
 * Reiter „Auswertungen“: Kunden mit Zahlungsmoral, Projekte mit effektivem Stundensatz, Angebote gegen Abgerechnetes
 * und im Verlauf, Ausgaben nach Kategorie und Lieferant. Zeilen statt breiter Tabellen, damit es auch auf dem Handy
 * lesbar bleibt; ein Klick öffnet die einzelnen Rechnungen oder Belege.
 */
export function AnalyticsView({ data, periodLabel, onOpen }: { data: AnalyticsData; periodLabel: string; onOpen: Open }) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
      <CustomersCard data={data} periodLabel={periodLabel} onOpen={onOpen} />
      <ExpensesCard data={data} periodLabel={periodLabel} onOpen={onOpen} />
      <ProjectsCard data={data} />
      <QuotesCard data={data} onOpen={onOpen} />
    </div>
  );
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
      <span className={cn("block h-full rounded-full bg-primary/70", className)} style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </span>
  );
}

/** Zeile, die etwas öffnet (Einträge) oder irgendwohin führt (`href`): Der Pfeil zeigt es, auch ohne Maus */
function RowButton({ onClick, href, children }: { onClick?: () => void; href?: string; children: React.ReactNode }) {
  const className = "-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 py-2 text-left outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring";
  const inner = (
    <>
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </>
  );
  if (href)
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  return onClick ? (
    <button type="button" onClick={onClick} className={className}>
      {inner}
    </button>
  ) : (
    <div className="py-2">{children}</div>
  );
}

function MoreToggle({ shown, total, onToggle }: { shown: boolean; total: number; onToggle: () => void }) {
  if (total <= LIMIT) return null;
  return (
    <Button variant="outline" size="sm" className="mt-1" onClick={onToggle}>
      {shown ? <ChevronUp /> : <ChevronDown />} {shown ? "Weniger anzeigen" : `Alle ${total} anzeigen`}
    </Button>
  );
}

function CustomersCard({ data, periodLabel, onOpen }: { data: AnalyticsData; periodLabel: string; onOpen: Open }) {
  const [all, setAll] = useState(false);
  const c = data.customers;
  const d = c.prevTotal > 0 ? delta(c.total, c.prevTotal) : null;
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Kunden</CardTitle>
        <CardDescription>
          In Rechnung gestellt (netto), {periodLabel}: <span className="num font-medium text-foreground">{formatCurrency(c.total)}</span>
          {d && (
            <span className="num">
              {" "}
              · {d.text} zu {data.prevLabel}
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {c.concentration && (
          <p className="flex items-start gap-2 rounded-lg bg-status-open-bg px-3 py-2 text-sm text-status-open">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {c.concentration} Fällt er weg, fehlt viel auf einmal.
          </p>
        )}
        {c.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">In diesem Zeitraum gibt es noch keine Rechnungen.</p>
        ) : (
          <ul className="divide-y">
            {(all ? c.rows : c.rows.slice(0, LIMIT)).map((r) => {
              const b = c.behaviour[r.key];
              const facts = [`${pct(r.share)} vom Umsatz`];
              const dd = c.prevTotal > 0 ? delta(r.net, r.prevNet) : null;
              if (dd) facts.push(`${dd.text} zum Vorjahr`);
              if (b?.avgDays != null) facts.push(`zahlt im Schnitt nach ${b.avgDays} Tagen`);
              if (b?.onTimeShare != null) facts.push(`${pct(b.onTimeShare)} pünktlich`);
              return (
                <li key={r.key}>
                  <RowButton
                    onClick={() =>
                      onOpen({
                        title: r.name,
                        total: r.net,
                        entries: r.entries,
                        note: "Rechnungen und Stornos im Zeitraum, netto",
                      })
                    }
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 md:truncate text-sm font-medium">{r.name}</span>
                      <span className="num shrink-0 text-sm font-semibold">{formatCurrency(r.net)}</span>
                    </span>
                    <Bar value={r.share} />
                    <span className="num mt-1 block text-xs text-muted-foreground">{facts.join(" · ")}</span>
                    {b && b.overdueCount > 0 && (
                      <span className="num mt-0.5 block text-xs font-medium text-status-overdue">
                        {formatCurrency(b.overdueOpen)} überfällig ({b.overdueCount} {b.overdueCount === 1 ? "Rechnung" : "Rechnungen"})
                      </span>
                    )}
                  </RowButton>
                </li>
              );
            })}
          </ul>
        )}
        <MoreToggle shown={all} total={c.rows.length} onToggle={() => setAll(!all)} />
      </CardContent>
    </Card>
  );
}

function ExpensesCard({ data, periodLabel, onOpen }: { data: AnalyticsData; periodLabel: string; onOpen: Open }) {
  const [by, setBy] = useState<"category" | "supplier">("category");
  const [all, setAll] = useState(false);
  const e = data.expenses;
  const rows: ExpenseRow[] = by === "category" ? e.byCategory : e.bySupplier;
  const d = e.prevTotal > 0 ? delta(e.total, e.prevTotal) : null;
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Ausgaben</CardTitle>
        <CardDescription>
          Nach Belegdatum, {periodLabel}: <span className="num font-medium text-foreground">{formatCurrency(e.total)}</span>
          {d && (
            <span className="num">
              {" "}
              · {d.text} zu {data.prevLabel}
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Tabs filter value={by} onValueChange={(v) => setBy(v as typeof by)}>
          <TabsList>
            <TabsTrigger value="category">Kategorien</TabsTrigger>
            <TabsTrigger value="supplier">Lieferanten</TabsTrigger>
          </TabsList>
        </Tabs>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">In diesem Zeitraum gibt es keine verbuchten Belege.</p>
        ) : (
          <ul className="divide-y">
            {(all ? rows : rows.slice(0, LIMIT)).map((r) => {
              const dd = e.prevTotal > 0 ? delta(r.amount, r.prevAmount) : null;
              return (
                <li key={r.key}>
                  <RowButton
                    onClick={
                      r.entries.length
                        ? () =>
                            onOpen({
                              title: r.label,
                              total: r.amount,
                              entries: r.entries,
                              note: "Verbuchte Belege im Zeitraum",
                            })
                        : undefined
                    }
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 md:truncate text-sm font-medium">{r.label}</span>
                      <span className="num shrink-0 text-sm font-semibold">{formatCurrency(r.amount)}</span>
                    </span>
                    <Bar value={r.share} className="bg-muted-foreground/50" />
                    <span className="num mt-1 block text-xs text-muted-foreground">
                      {pct(r.share)} der Ausgaben
                      {dd && (
                        <>
                          {" · "}
                          <span className={cn(dd.tone === "up" && "text-status-open")}>{dd.text} zum Vorjahr</span>
                        </>
                      )}
                    </span>
                  </RowButton>
                </li>
              );
            })}
          </ul>
        )}
        <MoreToggle shown={all} total={rows.length} onToggle={() => setAll(!all)} />
      </CardContent>
    </Card>
  );
}

function ProjectsCard({ data }: { data: AnalyticsData }) {
  const [all, setAll] = useState(false);
  const p = data.projects;
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Projekte</CardTitle>
        <CardDescription>Effektiver Stundensatz über alle erfassten Stunden, auch die nicht abrechenbaren</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {p.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ohne Zeiten auf Projekten gibt es hier nichts zu rechnen. Zeiten erfasst du unter Zeiterfassung.</p>
        ) : (
          <ul className="divide-y">
            {(all ? p : p.slice(0, LIMIT)).map((r) => (
              <li key={r.id}>
                <RowButton href={`/projekte/${r.id}`}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block md:truncate text-sm font-medium">{r.name}</span>
                    <span className="block md:truncate text-xs text-muted-foreground">{r.customerName}</span>
                  </span>
                  <span className="num shrink-0 text-right">
                    {r.rate != null ? (
                      <>
                        <span className="block text-sm font-semibold">{formatCurrency(r.rate)}/h</span>
                        <span className="block text-xs text-muted-foreground">effektiv</span>
                      </>
                    ) : (
                      <span className="block text-xs text-muted-foreground">noch nicht abgerechnet</span>
                    )}
                  </span>
                </span>
                <span className="num mt-1 block text-xs text-muted-foreground">
                  {[
                    `${hours(r.hours)} insgesamt`,
                    r.hoursInPeriod && r.hoursInPeriod !== r.hours ? `${hours(r.hoursInPeriod)} im Zeitraum` : null,
                    r.invoicedNet > 0 ? `${formatCurrency(r.invoicedNet)} abgerechnet` : null,
                    `${pct(r.billableShare)} abrechenbar`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                </RowButton>
              </li>
            ))}
          </ul>
        )}
        <MoreToggle shown={all} total={p.length} onToggle={() => setAll(!all)} />
      </CardContent>
    </Card>
  );
}

function QuotesCard({ data, onOpen }: { data: AnalyticsData; onOpen: Open }) {
  const f = data.funnel;
  const anyQuotes = f.quarters.some((q) => q.sent > 0);
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Angebote</CardTitle>
        <CardDescription>Was aus Angeboten abgerechnet ist, und wie {data.year} entschieden wurde</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {data.quotes.length > 0 && (
          <ul className="divide-y">
            {data.quotes.map((q) => (
              <li key={q.id}>
                <RowButton
                  onClick={() =>
                    onOpen({
                      title: `${q.number}${q.subject ? ` · ${q.subject}` : ""}`,
                      total: q.invoicedNet,
                      entries: q.entries,
                      note: `Rechnungen aus dem Angebot über ${formatCurrency(q.quoteNet)} netto`,
                    })
                  }
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">
                      <span className="num block md:truncate text-sm font-medium">{q.number}</span>
                      <span className="block md:truncate text-xs text-muted-foreground">{[q.subject, q.customerName].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="num shrink-0 text-right text-sm">
                      <span className="font-semibold">{formatCurrency(q.invoicedNet)}</span>
                      <span className="block text-xs text-muted-foreground">von {formatCurrency(q.quoteNet)}</span>
                    </span>
                  </span>
                  <Bar value={q.share} className={q.share > 1.001 ? "bg-status-open" : undefined} />
                </RowButton>
              </li>
            ))}
          </ul>
        )}
        <section className="space-y-2" aria-label={`Angebote ${data.year} im Verlauf`}>
          <h3 className="text-sm font-medium">{data.year} im Verlauf</h3>
          {!anyQuotes ? (
            <p className="text-sm text-muted-foreground">In {data.year} gibt es noch keine gesendeten Angebote.</p>
          ) : (
            <ul className="space-y-1.5">
              {f.quarters.map((q) => (
                <li key={q.label} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="shrink-0 text-muted-foreground">{q.label}</span>
                  <span className="num text-right">
                    {q.sent === 0 ? (
                      <span className="text-muted-foreground">keine</span>
                    ) : (
                      [
                        `${q.sent} gesendet`,
                        q.rate != null ? `${pct(q.rate)} angenommen` : null,
                        q.open ? `${q.open} offen` : null,
                        q.avgDecisionDays != null ? `Ø ${q.avgDecisionDays} Tage bis zur Antwort` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {f.reasons.length > 0 && (
            <p className="flex flex-wrap gap-1.5 pt-1">
              <span className="text-xs text-muted-foreground">Absagen:</span>
              {f.reasons.map((r) => (
                <span key={r.reason} className="num rounded-full border px-2 py-0.5 text-xs">
                  {rejectionLabel(r.reason) ?? r.reason} {r.count}
                </span>
              ))}
            </p>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
