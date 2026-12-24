"use client";

import { useEffect, useState, useTransition } from "react";
import { GuideLink } from "@/features/guides/guide-link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Car, CheckCircle2, Copy, FileCheck2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirm } from "@/components/confirm-dialog";
import { Disclosure } from "@/components/disclosure";
import { ListGroup } from "@/components/list/list-group";
import { ListRow } from "@/components/list/list-row";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { parseDecimal } from "@/lib/calc";
import { todayInput } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/format";
import { createAllMileageReceipts, createMileageReceipt, deleteTrip, saveTrip } from "./actions";
import { DEFAULT_RATE_PER_KM, mileageTotal, type TripInput } from "./calc";
import type { TripRow } from "./queries";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const de = (v: number, digits = 2) => v.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const km = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} km`;
const emptyTrip = (): TripInput => ({ date: todayInput(), startLocation: "", endLocation: "", purpose: "", kilometers: "", ratePerKm: de(DEFAULT_RATE_PER_KM) });

type Result = { ok: boolean; message: string };

export function TripsManager({ trips }: { trips: TripRow[] }) {
  // „Neu → Fahrt“ verlinkt auf /fahrten?neu und öffnet den Dialog direkt
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [editing, setEditing] = useState<{ id: string | null; data: TripInput } | null>(() => (searchParams.has("neu") ? { id: null, data: emptyTrip() } : null));
  useEffect(() => {
    if (searchParams.has("neu")) router.replace(pathname, { scroll: false });
  }, [searchParams, router, pathname]);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [, startTransition] = useTransition();

  const open = trips.filter((t) => !t.receipt);
  const done = trips.filter((t) => t.receipt);
  const openSum = open.reduce((s, t) => s + t.totalAmount, 0);
  const year = new Date().getFullYear();
  const thisYear = trips.filter((t) => t.date.startsWith(String(year)));
  const months = [...new Set(done.map((t) => t.date.slice(0, 7)))];
  const places = [...new Set(trips.flatMap((t) => [t.startLocation, t.endLocation]))].slice(0, 50);

  const run = (key: string, fn: () => Promise<Result>) => {
    setBusy(key);
    startTransition(async () => {
      const r = await fn();
      setBusy(null);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  };

  const edit = (t: TripRow) =>
    setEditing({ id: t.id, data: { date: t.date, startLocation: t.startLocation, endLocation: t.endLocation, purpose: t.purpose, kilometers: t.kilometers.toLocaleString("de-DE", { maximumFractionDigits: 1 }), ratePerKm: de(t.ratePerKm) } });

  /** Dieselbe Strecke noch einmal: alles übernehmen, nur das Datum ist heute */
  const repeat = (t: TripRow) =>
    setEditing({ id: null, data: { date: todayInput(), startLocation: t.startLocation, endLocation: t.endLocation, purpose: t.purpose, kilometers: t.kilometers.toLocaleString("de-DE", { maximumFractionDigits: 1 }), ratePerKm: de(t.ratePerKm) } });
  const LOCKED = "Danach lässt sich nichts mehr ändern oder löschen. Prüf vorher Strecke, Zweck und Kilometer.";

  const row = (t: TripRow) => (
    <ListRow
      key={t.id}
      onOpen={t.receipt ? undefined : () => edit(t)}
      href={t.receipt ? `/belege/${t.receipt.id}` : undefined}
      title={`${t.startLocation} → ${t.endLocation}`}
      subtitle={<span className="truncate">{t.purpose}</span>}
      meta={
        <>
          {formatDate(t.date)} · <span className="num">{km(t.kilometers)}</span>
          {t.receipt?.number && <span className="num"> · {t.receipt.number}</span>}
        </>
      }
      amount={formatCurrency(t.totalAmount)}
      amountNote={`${de(t.ratePerKm)} € je km`}
      action={
        t.receipt ? null : (
          <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => setConfirm({ title: "Eigenbeleg erstellen?", text: `${t.startLocation} → ${t.endLocation}, ${km(t.kilometers)}, ${formatCurrency(t.totalAmount)}. ${LOCKED}`, action: "Eigenbeleg erstellen", run: () => run(t.id, () => createMileageReceipt(t.id)) })}>
            {busy === t.id ? <Spinner /> : <FileCheck2 />} Eigenbeleg
          </Button>
        )
      }
      menu={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8" aria-label={`Aktionen zur Fahrt nach ${t.endLocation}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => repeat(t)}>
              <Copy /> Nochmal erfassen
            </DropdownMenuItem>
            {!t.receipt && (
              <>
                <DropdownMenuItem onSelect={() => edit(t)}>
                  <Pencil /> Bearbeiten
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirm({ title: "Fahrt löschen?", text: `${t.startLocation} → ${t.endLocation} am ${formatDate(t.date)}. Das lässt sich nicht rückgängig machen.`, action: "Fahrt löschen", destructive: true, run: () => run(`del-${t.id}`, () => deleteTrip(t.id)) })}>
                  <Trash2 /> Löschen
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );

  return (
    <div className="space-y-4">
      {/* Handy: Hauptaktion zuoberst; am großen Bildschirm steht sie in der Leiste */}
      <Button className="h-11 w-full md:hidden" onClick={() => setEditing({ id: null, data: emptyTrip() })}>
        <Plus /> Fahrt erfassen
      </Button>
      <div className={cn("flex flex-wrap items-center gap-3", !thisYear.length && open.length < 2 && "max-md:hidden")}>
        {thisYear.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {year}: <span className="num">{km(thisYear.reduce((s, t) => s + t.kilometers, 0))}</span> ·{" "}
            <span className="num">{formatCurrency(thisYear.reduce((s, t) => s + t.totalAmount, 0))}</span>
          </p>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {open.length > 1 && (
            <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => setConfirm({ title: `${open.length} Eigenbelege erstellen?`, text: `Alle offenen Fahrten, zusammen ${formatCurrency(openSum)}. ${LOCKED}`, action: "Eigenbelege erstellen", run: () => run("all", createAllMileageReceipts) })}>
              {busy === "all" ? <Spinner /> : <FileCheck2 />} Alle {open.length} als Eigenbeleg
            </Button>
          )}
          <Button className="max-md:hidden" onClick={() => setEditing({ id: null, data: emptyTrip() })}>
            <Plus /> Fahrt erfassen
          </Button>
        </div>
      </div>

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        {trips.length === 0 ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Car />
              </EmptyMedia>
              <EmptyTitle>Jeder Kilometer zählt</EmptyTitle>
              <EmptyDescription>Erfasse eine Fahrt zum Kunden. Aus Kilometern und Pauschale entsteht ein Eigenbeleg, der direkt in die EÜR geht.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={() => setEditing({ id: null, data: emptyTrip() })}>
                <Plus /> Erste Fahrt erfassen
              </Button>
              <GuideLink slug="fahrten" />
            </EmptyContent>
          </Empty>
        ) : (
          <>
            {open.length > 0 && (
              <ListGroup title="Ohne Eigenbeleg" count={open.length} sum={formatCurrency(openSum)} tone="open" icon={Car}>
                {open.map(row)}
              </ListGroup>
            )}
            {months.map((m) => {
              const items = done.filter((t) => t.date.startsWith(m));
              return (
                <ListGroup
                  key={m}
                  title={`${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`}
                  count={items.length}
                  sum={formatCurrency(items.reduce((s, t) => s + t.totalAmount, 0))}
                  tone="paid"
                  icon={CheckCircle2}
                  defaultOpen={false}
                >
                  {items.map(row)}
                </ListGroup>
              );
            })}
          </>
        )}
      </Card>

      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">{editing && <TripForm state={editing} places={places} onClose={() => setEditing(null)} />}</DialogContent>
      </Dialog>
    </div>
  );
}

function TripForm({ state, places, onClose }: { state: { id: string | null; data: TripInput }; places: string[]; onClose: () => void }) {
  const [d, setD] = useState<TripInput>(state.data);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof TripInput>(k: K, v: TripInput[K]) => {
    setD((s) => ({ ...s, [k]: v }));
    // Feld korrigiert: Fehlermeldung verschwindet sofort, die Prüfung beim Speichern bleibt
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };
  const kmValue = parseDecimal(d.kilometers);
  const rateValue = parseDecimal(d.ratePerKm);
  const total = kmValue > 0 && rateValue > 0 ? mileageTotal(kmValue, rateValue) : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      const r = await saveTrip(state.id, d);
      if (r.ok) {
        toast.success(r.message);
        onClose();
      } else {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.message);
      }
    });
  };
  const err = (k: keyof TripInput) => errors[k]?.[0];

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{state.id ? "Fahrt bearbeiten" : "Fahrt erfassen"}</DialogTitle>
        <DialogDescription>Nur betriebliche Fahrten, nicht der tägliche Weg zur eigenen Betriebsstätte.</DialogDescription>
      </DialogHeader>
      <datalist id="trip-places">
        {places.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field data-invalid={!!err("startLocation") || undefined}>
          <FieldLabel htmlFor="trip-start">Start</FieldLabel>
          <Input id="trip-start" value={d.startLocation} onChange={(e) => set("startLocation", e.target.value)} list="trip-places" placeholder="z. B. Büro Musterstadt" autoFocus />
          {err("startLocation") && <FieldError>{err("startLocation")}</FieldError>}
        </Field>
        <Field data-invalid={!!err("endLocation") || undefined}>
          <FieldLabel htmlFor="trip-end">Ziel</FieldLabel>
          <Input id="trip-end" value={d.endLocation} onChange={(e) => set("endLocation", e.target.value)} list="trip-places" placeholder="z. B. Kunde in Beispielstadt" />
          {err("endLocation") && <FieldError>{err("endLocation")}</FieldError>}
        </Field>
      </div>
      <Field data-invalid={!!err("purpose") || undefined}>
        <FieldLabel htmlFor="trip-purpose">Zweck</FieldLabel>
        <Input id="trip-purpose" value={d.purpose} onChange={(e) => set("purpose", e.target.value)} placeholder="z. B. Workshop mit Muster GmbH" />
        {err("purpose") && <FieldError>{err("purpose")}</FieldError>}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field data-invalid={!!err("date") || undefined}>
          <FieldLabel htmlFor="trip-date">Datum</FieldLabel>
          <Input id="trip-date" type="date" value={d.date} onChange={(e) => set("date", e.target.value)} />
          {err("date") && <FieldError>{err("date")}</FieldError>}
        </Field>
        <Field data-invalid={!!err("kilometers") || undefined}>
          <FieldLabel htmlFor="trip-km">Kilometer</FieldLabel>
          <div className="flex gap-2">
            <Input id="trip-km" value={d.kilometers} onChange={(e) => set("kilometers", e.target.value)} inputMode="decimal" className="num text-right" placeholder="0" />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0"
              disabled={!(kmValue > 0)}
              onClick={() => set("kilometers", (kmValue * 2).toLocaleString("de-DE", { maximumFractionDigits: 1 }))}
              aria-label="Kilometer verdoppeln für Hin- und Rückfahrt"
              title="Hin und zurück"
            >
              × 2
            </Button>
          </div>
          {err("kilometers") ? <FieldError>{err("kilometers")}</FieldError> : <FieldDescription>Gesamte Strecke, × 2 für Hin und zurück</FieldDescription>}
        </Field>
      </div>
      <Disclosure title="Kilometersatz" summary={`${d.ratePerKm || "–"} € je km`} forceOpen={!!err("ratePerKm")}>
        <Field data-invalid={!!err("ratePerKm") || undefined}>
          <FieldLabel htmlFor="trip-rate">€ je Kilometer</FieldLabel>
          <Input id="trip-rate" value={d.ratePerKm} onChange={(e) => set("ratePerKm", e.target.value)} inputMode="decimal" className="num w-32 text-right" />
          {err("ratePerKm") ? <FieldError>{err("ratePerKm")}</FieldError> : <FieldDescription>Pauschale für das private Auto: 0,30 € je gefahrenem Kilometer.</FieldDescription>}
        </Field>
      </Disclosure>
      <div className="flex items-baseline justify-between rounded-lg bg-muted/50 px-4 py-3 text-sm">
        <span className="text-muted-foreground">Betrag</span>
        <span className="num font-heading text-lg font-semibold">{formatCurrency(total)}</span>
      </div>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />} {state.id ? "Speichern" : "Fahrt erfassen"}
        </Button>
      </DialogFooter>
    </form>
  );
}
