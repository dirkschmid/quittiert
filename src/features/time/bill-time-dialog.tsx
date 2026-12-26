"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatCurrency, formatDate } from "@/lib/format";
import { formatDuration, formatHours } from "@/lib/duration";
import { groupEntries, type BillingLine, type Grouping } from "@/lib/time-billing";
import { asLang, type DocLang } from "@/lib/doc-i18n";
import { cn } from "@/lib/utils";
import { createInvoiceFromTime, getUnbilledEntries, type UnbilledEntry } from "./actions";
import type { TrackerContext } from "./queries";

type Props = {
  ctx: Pick<TrackerContext, "customers">;
  initialCustomerId?: string | null;
  smallBusiness?: boolean;
  /** Ohne onInsert: neuen Rechnungsentwurf anlegen. Mit onInsert: Positionen in den offenen Editor übernehmen. */
  onInsert?: (lines: BillingLine[], entryIds: string[], customerId: string) => void;
  trigger?: React.ReactNode;
  /** Sprache des offenen Dokuments; ohne: Sprache des Kunden */
  language?: DocLang;
  /** Von der Projektseite: nur dieses Projekt zeigen, optional nur einen Monat (JJJJ-MM) vorauswählen */
  initialProjectId?: string;
  initialMonth?: string;
  /**
   * Projekte mit verbindlichem Angebot mit Abschnitten: Deren Zeiten rechnest du nach dem Angebot ab, auf der
   * Projektseite (Hauptort fürs Abrechnen). Der Dialog weist darauf hin, statt nach Leistung zu gruppieren.
   */
  quoteProjects?: { projectId: string; name: string; quoteNumber: string | null }[];
  /** Gleich geöffnet (etwa über „?abrechnen“ von der Projektkarte); beim Schließen verschwindet der Parameter aus der Adresse */
  defaultOpen?: boolean;
};

const ALL = "__all__";
const NONE = "__none__";

export function BillTimeDialog({ ctx, initialCustomerId, smallBusiness, onInsert, trigger, language, initialProjectId, initialMonth, defaultOpen, quoteProjects = [] }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(!!defaultOpen);
  const [customerId, setCustomerId] = useState<string | null>(initialCustomerId ?? null);
  const [entries, setEntries] = useState<UnbilledEntry[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [projectFilter, setProjectFilter] = useState(ALL);
  const [grouping, setGrouping] = useState<Grouping>("service");
  const [loading, startLoading] = useTransition();
  const [pending, startTransition] = useTransition();

  // Einträge laden, sobald Dialog offen und Kunde gewählt
  useEffect(() => {
    if (!open || !customerId) return;
    startLoading(async () => {
      const rows = await getUnbilledEntries(customerId);
      const project = initialProjectId && rows.some((r) => r.projectId === initialProjectId) ? initialProjectId : ALL;
      setEntries(rows);
      setSelected(new Set(rows.filter((r) => !initialMonth || r.date.startsWith(initialMonth)).map((r) => r.id)));
      setProjectFilter(project);
    });
  }, [open, customerId, initialProjectId, initialMonth]);

  const projects = useMemo(() => {
    const m = new Map<string, { name: string; color: string | null }>();
    for (const e of entries ?? []) m.set(e.projectId ?? NONE, { name: e.projectName ?? "Ohne Projekt", color: e.projectColor });
    return [...m.entries()];
  }, [entries]);

  const visible = (entries ?? []).filter((e) => projectFilter === ALL || (e.projectId ?? NONE) === projectFilter);
  const chosen = visible.filter((e) => selected.has(e.id));
  const lang: DocLang = language ?? asLang(ctx.customers.find((c) => c.id === customerId)?.language);
  const lines = groupEntries(
    chosen.map((e) => (lang === "EN" && e.serviceTitleEn ? { ...e, serviceTitle: e.serviceTitleEn } : e)),
    grouping,
    smallBusiness ? 0 : 19,
    lang,
  );
  const minutes = chosen.reduce((s, e) => s + e.durationMinutes, 0);
  // Zeiten aus Projekten mit Angebot gehören in dessen Abrechnung (Abschnitte statt Leistungen)
  const quoteHints = quoteProjects.filter((q) => visible.some((e) => e.projectId === q.projectId));
  const net = lines.reduce((s, l) => s + Math.round(l.quantity * l.unitPrice * 100) / 100, 0);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allVisibleSelected = visible.length > 0 && visible.every((e) => selected.has(e.id));

  const submit = () => {
    const ids = chosen.map((e) => e.id);
    if (!ids.length || !customerId) return;
    if (onInsert) {
      onInsert(lines, ids, customerId);
      toast.success(`${lines.length} Position${lines.length === 1 ? "" : "en"} übernommen`, { description: "Zeiten werden beim Speichern als abgerechnet markiert." });
      setOpen(false);
      return;
    }
    startTransition(async () => {
      const res = await createInvoiceFromTime(ids, grouping);
      if (res.ok && res.data) {
        toast.success(res.message);
        setOpen(false);
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o && initialCustomerId) setCustomerId(initialCustomerId);
        // Sonst öffnet Neuladen den Dialog wieder
        if (!o && defaultOpen) router.replace(window.location.pathname, { scroll: false });
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm">
            <Receipt /> Abrechnen
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="flex max-h-[90svh] flex-col gap-4 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{onInsert ? "Zeiten übernehmen" : "Abrechnen"}</DialogTitle>
          <DialogDescription>
            Nach erfassten Zeiten: Offene, abrechenbare Zeiten werden zu Positionen (Einheit Stunde) {onInsert ? "in dieser Rechnung" : "in einem neuen Rechnungsentwurf"}.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
          <Field>
            <FieldLabel htmlFor="bill-customer">Kunde</FieldLabel>
            <Select value={customerId ?? ""} onValueChange={setCustomerId}>
              <SelectTrigger id="bill-customer" className="w-full">
                <SelectValue placeholder="Kunde wählen" />
              </SelectTrigger>
              <SelectContent>
                {ctx.customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldTitle>Positionen</FieldTitle>
            <ToggleGroup type="single" variant="outline" aria-label="Positionen" value={grouping} onValueChange={(v) => v && setGrouping(v as Grouping)}>
              <ToggleGroupItem value="service" className="px-3 text-xs">Nach Leistung</ToggleGroupItem>
              <ToggleGroupItem value="project" className="px-3 text-xs">Nach Projekt</ToggleGroupItem>
              <ToggleGroupItem value="single" className="px-3 text-xs">Einzeln</ToggleGroupItem>
            </ToggleGroup>
          </Field>
        </div>

        {/* Hauptort fürs Abrechnen nach Angebot ist das Projekt (Entscheidung E2); dorthin führt ein Knopf statt einer zweiten Logik */}
        {!onInsert &&
          quoteHints.map((q) => (
            <div key={q.projectId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1 basis-60">
                Zeiten aus <b className="font-medium">{q.name}</b> gehören zum Angebot <span className="num">{q.quoteNumber}</span>. Dort rechnest du nach Abschnitten ab.
              </span>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/projekte/${q.projectId}?abrechnen`} onClick={() => setOpen(false)}>
                  Im Projekt abrechnen
                </Link>
              </Button>
            </div>
          ))}
        {!customerId ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Bitte zuerst einen Kunden wählen.</p>
        ) : loading || entries === null ? (
          <div className="flex justify-center py-10">
            <Spinner className="size-5 text-muted-foreground" />
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <Clock className="size-6" />
            Für diesen Kunden gibt es keine offenen, abrechenbaren Zeiten.
          </div>
        ) : (
          <div className="grid grid-cols-1 min-h-0 flex-1 gap-4 overflow-hidden md:grid-cols-2">
            {/* Einträge */}
            <div className="flex min-h-0 flex-col rounded-lg border">
              <div className="flex flex-wrap items-center gap-1.5 border-b p-2">
                <button type="button" onClick={() => setProjectFilter(ALL)} className={cn("rounded-md px-2 py-1 text-xs", projectFilter === ALL ? "bg-secondary font-medium" : "text-muted-foreground hover:bg-accent")}>
                  Alle Projekte
                </button>
                {projects.map(([id, p]) => (
                  <button key={id} type="button" onClick={() => setProjectFilter(id)} className={cn("flex items-center gap-1.5 rounded-md px-2 py-1 text-xs", projectFilter === id ? "bg-secondary font-medium" : "text-muted-foreground hover:bg-accent")}>
                    <span className="size-2 rounded-full" style={{ background: p.color ?? "var(--muted-foreground)" }} />
                    {p.name}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2.5 border-b px-3 py-2 text-xs text-muted-foreground">
                <Checkbox
                  checked={allVisibleSelected}
                  onCheckedChange={(v) =>
                    setSelected((s) => {
                      const n = new Set(s);
                      for (const e of visible) {
                        if (v) n.add(e.id);
                        else n.delete(e.id);
                      }
                      return n;
                    })
                  }
                />
                Alle auswählen <span className="num ml-auto">{chosen.length}/{visible.length}</span>
              </label>
              <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
                {visible.map((e) => (
                  <li key={e.id}>
                    <label className="flex cursor-pointer items-start gap-2.5 px-3 py-2 hover:bg-accent/40">
                      <Checkbox className="mt-0.5" checked={selected.has(e.id)} onCheckedChange={() => toggle(e.id)} />
                      <div className="min-w-0 flex-1">
                        <p className="md:truncate text-sm">{e.description}</p>
                        <p className="num md:truncate text-xs text-muted-foreground">
                          {formatDate(e.date)}
                          {e.serviceTitle && ` · ${e.serviceTitle}`}
                          {e.projectName && ` · ${e.projectName}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="num text-sm">{formatDuration(e.durationMinutes)}</p>
                        <p className="num text-xs text-muted-foreground">{formatCurrency(e.hourlyRate)}/h</p>
                      </div>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            {/* Vorschau der Positionen */}
            <div className="flex min-h-0 flex-col rounded-lg border bg-muted/30">
              <p className="border-b px-3 py-2 text-xs font-medium text-muted-foreground">Vorschau der Rechnungspositionen</p>
              <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
                {lines.map((l, i) => (
                  <li key={i} className="px-3 py-2">
                    <div className="flex justify-between gap-3">
                      <p className="md:truncate text-sm font-medium">{l.title}</p>
                      <p className="num shrink-0 text-sm">{formatCurrency(Math.round(l.quantity * l.unitPrice * 100) / 100)}</p>
                    </div>
                    <p className="num text-xs text-muted-foreground">
                      {l.quantity.toLocaleString("de-DE")} Std. × {formatCurrency(l.unitPrice)}
                    </p>
                    <p className="line-clamp-2 text-xs whitespace-pre-line text-muted-foreground">{l.description}</p>
                  </li>
                ))}
                {lines.length === 0 && <li className="px-3 py-6 text-center text-xs text-muted-foreground">Keine Einträge ausgewählt</li>}
              </ul>
              <div className="flex items-baseline justify-between border-t px-3 py-2.5">
                <span className="num text-sm text-muted-foreground">{formatHours(minutes)}</span>
                <span className="num text-base font-semibold">{formatCurrency(net)} netto</span>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Abbrechen
          </Button>
          <Button onClick={submit} disabled={!chosen.length || pending}>
            {pending && <Spinner />}
            {onInsert ? `${lines.length} Position${lines.length === 1 ? "" : "en"} einfügen` : "Rechnungsentwurf erstellen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
