"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { GuideLink } from "@/features/guides/guide-link";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRightLeft } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Disclosure } from "@/components/disclosure";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { calculate } from "@/lib/calc";
import { useStoredPreference } from "@/lib/client/use-stored-preference";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { convertQuoteToInvoice } from "./actions";
import { openTimeForQuote, type OpenTimeEntry } from "./billing-actions";
import { sectionProgress, type InvoiceLine, type SectionProgress } from "./billing-progress";
import { QuoteRecurringDialog } from "./quote-recurring-dialog";
import { draftItemsToCalc } from "./mappers";
import type { DocumentStructure, QuoteSection } from "./structure";
import type { DraftItem } from "./types";

type InvoiceRef = { id: string; number: string | null; installmentKind: string | null; sections: string[]; lines: InvoiceLine[] };
type Row = { key: string; title: string; count: number; net: number; estimates: number; invoicedIn: InvoiceRef[]; option: boolean; cycle: QuoteSection["cycle"] };

const SKIP = "_skip";
const hours = (minutes: number) => (minutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 2 });
const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
/** Vormonat als „2026-10“ */
const lastMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/**
 * Abrechnen nach dem Angebot (früher „In Rechnung umwandeln“), für mehrteilige Angebote in zwei Arten:
 * – „Abschnitte“: Abschnitte wählen (Gesamt- oder Teilrechnung), Pauschalen ganz oder anteilig.
 * – „Monat“: erfasste Zeiten eines Monats den Aufwand-Abschnitten zuordnen (je Projekt, gemerkt pro Angebot),
 *   dazu Pauschalen ganz oder anteilig. Der Abrechnungsstand (Kontingent, Anteil) steht an jedem Abschnitt.
 */
export function ConvertDialog({
  quoteId,
  structure,
  items,
  invoices,
  trigger,
  month: presetMonth,
  defaultOpen = false,
  acceptedOptions = [],
  final = false,
}: {
  quoteId: string;
  structure: DocumentStructure;
  items: DraftItem[];
  /** Rechnungen aus diesem Angebot (ohne stornierte) */
  invoices: InvoiceRef[];
  trigger: React.ReactNode;
  /** Gleich im Modus „Monat“ mit diesem Monat (JJJJ-MM) öffnen, etwa von der Projektseite */
  month?: string;
  /** Beim Laden schon offen (Projektkarte mit „?abrechnen“) */
  defaultOpen?: boolean;
  /** Beauftragte Optionen: wie feste Abschnitte vorausgewählt und im Monat erfassbar */
  acceptedOptions?: string[];
  /** Schlussrechnung nach Zahlungsplan: gestellte Abschläge werden abgezogen */
  final?: boolean;
}) {
  const accepted = new Set(acceptedOptions);
  const router = useRouter();
  // Direktlink aus Dashboard oder Monatsabschluss: ?abrechnen=monat (Vormonat) oder ?abrechnen=2026-10
  // Der Link meint die laufende Abrechnung: Ohne Zahlungsplan steht dafür „Abrechnen“ neben der Schlussrechnung
  const link = useSearchParams().get("abrechnen");
  const deepLink = final && !structure.paymentPlan ? null : link;
  const linkedMonth = presetMonth ?? (deepLink && /^\d{4}-\d{2}$/.test(deepLink) ? deepLink : null);
  const [open, setOpen] = useState(!!deepLink || defaultOpen);
  const [pending, startTransition] = useTransition();
  const [recurring, setRecurring] = useState<QuoteSection | null>(null);
  const startMode = (): "sections" | "month" => (deepLink || presetMonth ? "month" : "sections");
  const [mode, setMode] = useState<"sections" | "month">(startMode);
  const progress = useMemo(() => sectionProgress(structure, items, invoices), [structure, items, invoices]);

  const groups = useMemo(() => {
    const lines = calculate(draftItemsToCalc(items).map((it) => ({ ...it, estimate: false }))).lines;
    const summary = (key: string) => {
      const idx = items.map((it, i) => (it.section === key ? i : -1)).filter((i) => i >= 0);
      const sec = structure.parts.flatMap((p) => p.sections).find((x) => x.key === key);
      // Optionen und wiederkehrende Beträge sind keine Richtwerte, ihr Betrag steht fest
      const excluded = !!sec && (sec.option || !!sec.cycle);
      return {
        count: idx.length,
        net: idx.reduce((s, i) => s + (items[i].estimate && !excluded ? 0 : lines[i].net), 0),
        estimates: excluded ? 0 : idx.filter((i) => items[i].estimate).length,
        option: !!sec?.option,
        cycle: sec?.cycle ?? "",
        invoicedIn: invoices.filter((inv) => inv.sections.includes(key)),
      };
    };
    const known = new Set(structure.parts.flatMap((p) => p.sections.map((s) => s.key)));
    const general = items.some((it) => !it.section || !known.has(it.section));
    return {
      general: general ? { key: "", title: "Positionen ohne Abschnitt", ...summary("") } : null,
      parts: structure.parts.map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, ...summary(s.key) })) })),
    };
  }, [items, structure, invoices]);
  const allRows: Row[] = [...(groups.general ? [groups.general] : []), ...groups.parts.flatMap((p) => p.sections)];
  /** Aufwand-Abschnitte (Stunden oder Tage), die Zeiten aufnehmen können */
  const timeSections = groups.parts.flatMap((p) => p.sections).filter((s) => progress.get(s.key)?.unit && !s.cycle && (!s.option || accepted.has(s.key)));
  const flatRows = allRows.filter((s) => progress.get(s.key)?.flat && !s.cycle && s.count > 0);

  // Gesamt- oder Teilrechnung: nicht abgerechnete Abschnitte vorgewählt; halb abgerechnete Pauschalen mit dem Rest
  const initial = () => new Set(allRows.filter((s) => s.count > 0 && s.invoicedIn.length === 0 && (!s.option || accepted.has(s.key)) && !s.cycle).map((s) => s.key));
  const restShare = (key: string) => {
    const p = progress.get(key);
    return p?.flat && p.share > 0 && p.share < 100 ? 100 - p.share : 100;
  };
  const [selected, setSelected] = useState<Set<string>>(initial);
  const [shares, setShares] = useState<Record<string, number>>({});
  const shareOf = (key: string) => shares[key] ?? restShare(key);
  const toggle = (key: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  // ── Monat ──
  const [month, setMonth] = useState(() => linkedMonth ?? lastMonth());
  const [entries, setEntries] = useState<OpenTimeEntry[] | null>(null);
  const [period, setPeriod] = useState<{ start: string; end: string } | null>(null);
  const [loading, startLoading] = useTransition();
  const [remembered, setRemembered] = useStoredPreference<string>(`abrechnung-${quoteId}`, "{}");
  const projectMap = useMemo<Record<string, string>>(() => {
    try {
      return JSON.parse(remembered);
    } catch {
      return {};
    }
  }, [remembered]);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [monthFlats, setMonthFlats] = useState<Set<string>>(new Set());

  const loadMonth = (m: string) =>
    startLoading(async () => {
      const r = await openTimeForQuote(quoteId, m);
      if (!r.ok || !r.data) return void toast.error(r.message);
      setEntries(r.data.entries);
      setPeriod(r.data.period);
      // Vorbelegung: beim Erfassen gewählter Abschnitt, sonst gemerkte Zuordnung je Projekt, sonst der einzige Aufwand-Abschnitt
      const fallback = timeSections.length === 1 ? timeSections[0].key : SKIP;
      const known = new Set(timeSections.map((s) => s.key));
      setAssign(Object.fromEntries(r.data.entries.map((e) => [e.id, e.section && known.has(e.section) ? e.section : (projectMap[e.projectId ?? "_none"] ?? fallback)])));
    });
  // Über den Direktlink geöffnet: Zeiten des Monats gleich laden
  const autoLoaded = useRef(false);
  useEffect(() => {
    if (!deepLink || autoLoaded.current) return;
    autoLoaded.current = true;
    loadMonth(month);
    // nur beim ersten Öffnen über den Link
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
    const byProject = useMemo(() => {
    const map = new Map<string, { id: string; name: string; entries: OpenTimeEntry[] }>();
    for (const e of entries ?? []) {
      const id = e.projectId ?? "_none";
      if (!map.has(id)) map.set(id, { id, name: e.projectName ?? "Ohne Projekt", entries: [] });
      map.get(id)!.entries.push(e);
    }
    return [...map.values()];
  }, [entries]);
  const assignProject = (projectId: string, section: string) => {
    const group = byProject.find((g) => g.id === projectId);
    setAssign((a) => ({ ...a, ...Object.fromEntries((group?.entries ?? []).map((e) => [e.id, section])) }));
    setRemembered(JSON.stringify({ ...projectMap, [projectId]: section }));
  };
  const minutesFor = (section: string) => (entries ?? []).filter((e) => assign[e.id] === section).reduce((s, e) => s + e.minutes, 0);
  const monthCount = timeSections.filter((s) => minutesFor(s.key) > 0).length + monthFlats.size;

  const create = () =>
    startTransition(async () => {
      const res =
        mode === "sections"
          ? await convertQuoteToInvoice(quoteId, [...selected], { final, shares: Object.fromEntries([...selected].filter((k) => progress.get(k)?.flat).map((k) => [k, shareOf(k)])) })
          : await convertQuoteToInvoice(quoteId, [...monthFlats], {
              final,
              shares: Object.fromEntries([...monthFlats].map((k) => [k, shareOf(k)])),
              time: timeSections.map((s) => ({ section: s.key, entryIds: (entries ?? []).filter((e) => assign[e.id] === s.key).map((e) => e.id) })),
              period: period ?? undefined,
            });
      if (res.ok && res.data) {
        toast.success(res.message);
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });

  // Render-Funktion statt Komponente: sonst verliert das Feld bei jeder Eingabe den Fokus
  const shareInput = (k: string) => (
    <label className="flex items-center gap-1 text-xs text-muted-foreground" onClick={(e) => e.stopPropagation()}>
      Anteil
      <Input
        type="number"
        min={1}
        max={100}
        value={shareOf(k)}
        onChange={(e) => setShares((s) => ({ ...s, [k]: Math.max(1, Math.min(100, Number(e.target.value) || 100)) }))}
        className="num h-7 w-20 text-right"
        aria-label={`Anteil von ${k} in Prozent`}
      />
      %
    </label>
  );

  const status = (p: SectionProgress | undefined) =>
    !p ? null : p.unit && p.planned > 0 ? (
      <span className="num">
        {num(p.billed)} von {num(p.planned)} {p.unit === "DAY" ? "Tagen" : "h"} abgerechnet
      </span>
    ) : p.flat && p.share > 0 ? (
      <span className="num">{p.share >= 100 ? "vollständig abgerechnet" : `${p.share} % abgerechnet`}</span>
    ) : null;

  const row = (s: Row) =>
    s.cycle ? (
      // Wiederkehrende Beträge laufen nicht über die einmalige Rechnung, sondern als Abo
      <div key={s.key} className="flex items-start gap-3 rounded-md px-2 py-2">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            <span className="num mr-1.5 text-muted-foreground">{s.key}</span>
            {s.title || "Ohne Titel"}
            <Badge variant="outline" className="ml-1.5 font-normal">
              {s.cycle === "YEAR" ? "jährlich" : "monatlich"}
            </Badge>
          </span>
          <span className="block text-xs text-muted-foreground">Laufende Kosten, nicht Teil der einmaligen Rechnung</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="num text-sm">{formatCurrency(s.net)}</span>
          <Button type="button" size="sm" variant="outline" onClick={() => setRecurring(structure.parts.flatMap((p) => p.sections).find((x) => x.key === s.key) ?? null)}>
            Als Abo anlegen
          </Button>
        </span>
      </div>
    ) : (
      <label key={s.key || "general"} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 hover:bg-muted/50 has-disabled:cursor-not-allowed has-disabled:opacity-50">
        <Checkbox className="mt-0.5" checked={selected.has(s.key)} disabled={s.count === 0} onCheckedChange={(v) => toggle(s.key, v === true)} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            {s.key && <span className="num mr-1.5 text-muted-foreground">{s.key}</span>}
            {s.title || "Ohne Titel"}
            {s.option && (
              <Badge variant="outline" className="ml-1.5 font-normal">
                {accepted.has(s.key) ? "Option, beauftragt" : "Option"}
              </Badge>
            )}
          </span>
          <span className="block text-xs text-muted-foreground">
            {s.count === 0 ? "keine Positionen" : `${s.count} ${s.count === 1 ? "Position" : "Positionen"}`}
            {s.estimates > 0 && ` · ${s.estimates} Richtwert${s.estimates === 1 ? "" : "e"}`}
            {status(progress.get(s.key)) && <> · {status(progress.get(s.key))}</>}
          </span>
          {s.invoicedIn.length > 0 && (
            <span className="mt-1 flex flex-wrap gap-1">
              {s.invoicedIn.map((inv) => (
                <Badge key={inv.id} variant="secondary" className="num font-normal">
                  abgerechnet in {inv.number ?? "Entwurf"}
                </Badge>
              ))}
            </span>
          )}
          {selected.has(s.key) && progress.get(s.key)?.flat && (
            <span className="mt-1.5 block">
              {shareInput(s.key)}
            </span>
          )}
        </span>
        <span className="num shrink-0 pt-0.5 text-sm">{s.net > 0 ? formatCurrency(s.net) : s.estimates > 0 ? "Richtwert" : ""}</span>
      </label>
    );

  const sectionOptions = (
    <>
      <SelectItem value={SKIP}>Nicht abrechnen</SelectItem>
      {timeSections.map((s) => (
        <SelectItem key={s.key} value={s.key}>
          <span className="num font-medium">{s.key}</span> {s.title}
        </SelectItem>
      ))}
    </>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          // Direktlink nur einmal: danach öffnet der Dialog wieder normal
          if (deepLink !== null || defaultOpen) router.replace(window.location.pathname, { scroll: false });
          return;
        }
        setSelected(initial());
        setShares({});
        setMode(startMode());
        setEntries(null);
        setMonthFlats(new Set());
        // Mit vorgegebenem Monat geöffnet: Zeiten gleich laden
        if (presetMonth) {
          setMonth(presetMonth);
          loadMonth(presetMonth);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          {/* Ein Name für dieselbe Handlung, wo immer sie beginnt (DESIGN_PRINCIPLES §1a): Abrechnen */}
          <DialogTitle>{final ? "Schlussrechnung" : "Abrechnen"}</DialogTitle>
          <DialogDescription>
            {final && "Die gestellten Abschlagsrechnungen werden abgezogen. "}
            {mode === "sections"
              ? "Nach dem Angebot: Wähle die Abschnitte, die du jetzt abrechnest. Richtwerte werden mit der unteren Menge übernommen; die tatsächliche Menge trägst du im Entwurf ein."
              : "Nach dem Angebot, ein Monat: Erfasste Zeiten ordnest du den Aufwand-Abschnitten zu, Pauschalen ganz oder anteilig."}
          </DialogDescription>
          <GuideLink slug="angebot-in-teilen-abrechnen" />
        </DialogHeader>
        {!final && invoices.some((x) => x.installmentKind === "DOWN") && (
          <p className="rounded-lg border p-3 text-sm">Diese Rechnung zieht deine Abschläge nicht ab. Das macht nur die Schlussrechnung, du findest sie im Angebot unter „{structure.paymentPlan ? "Zahlungsplan" : "Abschläge"}“.</p>
        )}

        {timeSections.length > 0 && (
          <ToggleGroup
            type="single"
            variant="outline"
            value={mode}
            onValueChange={(v) => {
              if (!v) return;
              setMode(v as typeof mode);
              if (v === "month" && entries === null) loadMonth(month);
            }}
            className="w-full"
          >
            <ToggleGroupItem value="sections" className="flex-1">
              Abschnitte
            </ToggleGroupItem>
            <ToggleGroupItem value="month" className="flex-1">
              Monat
            </ToggleGroupItem>
          </ToggleGroup>
        )}

        {mode === "sections" ? (
          <div className="max-h-[55vh] space-y-3 overflow-y-auto">
            {groups.general && <div>{row(groups.general)}</div>}
            {groups.parts.map((p) => (
              <div key={p.key}>
                <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">
                  <span className="num mr-1.5">{p.key}</span>
                  {p.title}
                </p>
                {p.sections.map(row)}
              </div>
            ))}
          </div>
        ) : (
          <div className="max-h-[60vh] space-y-5 overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="billing-month" className="text-sm font-medium">
                Monat
              </label>
              <Input
                id="billing-month"
                type="month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  if (e.target.value) loadMonth(e.target.value);
                }}
                className="num h-8 w-44"
              />
              {loading && <Spinner />}
              {period && <span className="text-xs text-muted-foreground">Leistungszeitraum {formatDate(period.start)} bis {formatDate(period.end)}</span>}
            </div>

            <section className="space-y-2">
              <h3 className="text-sm font-medium">Erfasste Zeiten</h3>
              {entries && entries.length === 0 && <p className="text-sm text-muted-foreground">Keine offenen Zeiten für diesen Kunden im gewählten Monat.</p>}
              {byProject.map((g) => {
                const values = new Set(g.entries.map((e) => assign[e.id]));
                const value = values.size === 1 ? [...values][0] : "_mixed";
                return (
                  <div key={g.id} className="rounded-md border p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-medium">{g.name}</span>{" "}
                        <span className="num text-muted-foreground">
                          · {g.entries.length} {g.entries.length === 1 ? "Eintrag" : "Einträge"} · {hours(g.entries.reduce((s, e) => s + e.minutes, 0))} h
                        </span>
                      </span>
                      <Select value={value} onValueChange={(v) => assignProject(g.id, v)}>
                        <SelectTrigger className="h-8 w-full sm:w-56" aria-label={`Abschnitt für ${g.name}`}>
                          <SelectValue placeholder="Gemischt" />
                        </SelectTrigger>
                        <SelectContent>
                          {value === "_mixed" && <SelectItem value="_mixed">Gemischt</SelectItem>}
                          {sectionOptions}
                        </SelectContent>
                      </Select>
                    </div>
                    <Disclosure variant="plain" title="Einzeln zuordnen" className="border-t-0">
                      <ul className="space-y-1">
                        {g.entries.map((e) => (
                          <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span className="num w-20 shrink-0 text-muted-foreground">{formatDate(e.date)}</span>
                            <span className="min-w-0 flex-1 md:truncate">{e.description}</span>
                            <span className="num shrink-0">{hours(e.minutes)} h</span>
                            <Select value={assign[e.id] ?? SKIP} onValueChange={(v) => setAssign((a) => ({ ...a, [e.id]: v }))}>
                              <SelectTrigger className="h-7 w-40 text-xs" aria-label={`Abschnitt für ${e.description}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>{sectionOptions}</SelectContent>
                            </Select>
                          </li>
                        ))}
                      </ul>
                    </Disclosure>
                  </div>
                );
              })}
            </section>

            <section className="space-y-1">
              <h3 className="text-sm font-medium">Aufwand-Abschnitte</h3>
              {timeSections.map((s) => {
                const p = progress.get(s.key);
                const add = minutesFor(s.key) / 60 / (p?.unit === "DAY" ? 8 : 1);
                return (
                  <div key={s.key} className="flex flex-wrap items-baseline gap-x-2 px-2 py-1 text-sm">
                    <span className="num text-muted-foreground">{s.key}</span>
                    <span className="min-w-0 flex-1">{s.title}</span>
                    {/* Über dem Kontingent: farbig, damit du es vor dem Abrechnen siehst */}
                    <span className={cn("num text-xs", p && p.planned > 0 && p.billed + add > p.planned ? "text-status-open" : "text-muted-foreground")}>
                      {add > 0 ? `+ ${num(add)} ${p?.unit === "DAY" ? "Tage" : "h"} · ` : ""}
                      {p && p.planned > 0 ? `danach ${num(p.billed + add)} von ${num(p.planned)}${p.billed + add > p.planned ? " (über dem Kontingent)" : ""}` : ""}
                    </span>
                  </div>
                );
              })}
            </section>

            {flatRows.length > 0 && (
              <section className="space-y-1">
                <h3 className="text-sm font-medium">Pauschalen</h3>
                {flatRows.map((s) => (
                  <label key={s.key} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50">
                    <Checkbox
                      className="mt-0.5"
                      checked={monthFlats.has(s.key)}
                      disabled={(progress.get(s.key)?.share ?? 0) >= 100}
                      onCheckedChange={(v) =>
                        setMonthFlats((prev) => {
                          const next = new Set(prev);
                          if (v === true) next.add(s.key);
                          else next.delete(s.key);
                          return next;
                        })
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">
                        <span className="num mr-1.5 text-muted-foreground">{s.key}</span>
                        {s.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">{status(progress.get(s.key)) ?? "noch nicht abgerechnet"}</span>
                      {monthFlats.has(s.key) && (
                        <span className="mt-1.5 block">
                          {shareInput(s.key)}
                        </span>
                      )}
                    </span>
                    {/* Betrag laut Angebot, bei Richtwert-Pauschalen die Untergrenze */}
                    <span className="num shrink-0 text-sm">{formatCurrency(progress.get(s.key)?.flatNet ?? s.net)}</span>
                  </label>
                ))}
              </section>
            )}
          </div>
        )}

        {invoices.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Bisherige Rechnungen:{" "}
            {invoices.map((inv, i) => (
              <span key={inv.id}>
                {i > 0 && ", "}
                <Link href={`/rechnungen/${inv.id}`} className="num underline underline-offset-2">
                  {inv.number ?? "Entwurf"}
                </Link>
              </span>
            ))}
          </p>
        )}
        {recurring && <QuoteRecurringDialog open onOpenChange={(o) => !o && setRecurring(null)} quoteId={quoteId} section={recurring} />}
        <DialogFooter>
          {mode === "sections" ? (
            <Button onClick={create} disabled={pending || selected.size === 0}>
              {pending ? <Spinner /> : <ArrowRightLeft />} Rechnungsentwurf erstellen
              {selected.size > 0 && <span className="num">({selected.size})</span>}
            </Button>
          ) : (
            <Button onClick={create} disabled={pending || loading || monthCount === 0}>
              {pending ? <Spinner /> : <ArrowRightLeft />} Rechnungsentwurf erstellen
              {monthCount > 0 && <span className="num">({monthCount})</span>}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
