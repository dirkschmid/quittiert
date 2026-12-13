"use client";

import { useState, useTransition } from "react";
import { GuideLink } from "@/features/guides/guide-link";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CirclePause, Clock, MoreHorizontal, Pause, Pencil, Play, Plus, Repeat, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { ListGroup } from "@/components/list/list-group";
import { ListRow } from "@/components/list/list-row";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency, formatDate } from "@/lib/format";
import { INTERVAL_LABELS } from "@/lib/recurring";
import type { DocumentDraft } from "@/features/documents/types";
import { deleteRecurring, runDueRecurring, setRecurringActive, updateRecurring, type RecurringMeta } from "./actions";
import type { RecurringRow } from "./queries";
import { RecurringMetaFields } from "./recurring-meta-fields";

export function RecurringView({ rows }: { rows: RecurringRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<RecurringRow | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      router.refresh();
    });

  const groups = [
    { id: "due", title: "Fällig", tone: "open" as const, icon: Clock, rows: rows.filter((r) => r.active && r.dueCount > 0) },
    { id: "active", title: "Aktiv", tone: "paid" as const, icon: Repeat, rows: rows.filter((r) => r.active && r.dueCount === 0) },
    { id: "paused", title: "Pausiert", tone: "draft" as const, icon: CirclePause, rows: rows.filter((r) => !r.active) },
  ].filter((g) => g.rows.length > 0);

  if (rows.length === 0)
    return (
      <Card className="shadow-none">
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Repeat />
            </EmptyMedia>
            <EmptyTitle>Einmal einrichten, jeden Monat abrechnen</EmptyTitle>
            <EmptyDescription>Schreib die Rechnung wie gewohnt und wähle im ⋯-Menü „Als Abo speichern“.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" asChild>
              <Link href="/rechnungen/neu">
                <Plus /> Rechnung schreiben
              </Link>
            </Button>
            <GuideLink slug="abo-anlegen" />
          </EmptyContent>
        </Empty>
      </Card>
    );

  return (
    <>
      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        {groups.map((g) => (
          <ListGroup key={g.id} title={g.title} count={g.rows.length} sum={formatCurrency(g.rows.reduce((s, r) => s + r.net, 0))} tone={g.tone} icon={g.icon} defaultOpen={g.id !== "paused"}>
            {g.rows.map((r) => (
              <ListRow
                key={r.id}
                onOpen={() => setEditing(r)}
                className={!r.active ? "opacity-60" : undefined}
                title={r.name}
                subtitle={
                  <span className="flex items-center gap-1.5">
                    <span className="truncate">{r.customer.name}</span>
                    <span className="hidden shrink-0 sm:inline">
                      · {r.autoFinalize ? "festschreiben" : "als Entwurf"} · {r.items.length} {r.items.length === 1 ? "Position" : "Positionen"}
                      {r.runCount > 0 && ` · ${r.runCount}× erstellt`}
                    </span>
                  </span>
                }
                meta={
                  <>
                    {INTERVAL_LABELS[r.interval].label} · ab {formatDate(r.nextRunDate)}
                  </>
                }
                metaTone={r.dueCount > 0 && r.active ? "open" : "neutral"}
                amount={formatCurrency(r.net)}
                amountNote="netto je Rechnung"
                action={
                  g.id === "due" ? (
                    <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => runDueRecurring(r.id))}>
                      {pending && <Spinner />} {r.dueCount > 1 ? `${r.dueCount} erstellen` : "Jetzt erstellen"}
                    </Button>
                  ) : null
                }
                menu={
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Aktionen für ${r.name}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuItem onSelect={() => setEditing(r)}>
                        <Pencil /> Bearbeiten
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={!r.active || r.dueCount === 0 || pending} onSelect={() => run(() => runDueRecurring(r.id))}>
                        <Zap /> Fällige jetzt erstellen
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => run(() => setRecurringActive(r.id, !r.active))}>
                        {r.active ? (
                          <>
                            <Pause /> Pausieren
                          </>
                        ) : (
                          <>
                            <Play /> Fortsetzen
                          </>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => run(() => deleteRecurring(r.id))}>
                        <Trash2 /> Abo löschen
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                }
              />
            ))}
          </ListGroup>
        ))}
      </Card>
      {editing && <EditDialog key={editing.id} row={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

/** Rhythmus, Stichtag, Automatik und Positionen (Bezeichnung, Menge, Preis) eines Abos bearbeiten. */
function EditDialog({ row, onClose }: { row: RecurringRow; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [meta, setMeta] = useState<RecurringMeta>({ name: row.name, interval: row.interval, nextRunDate: row.nextRunDate, endDate: row.endDate, autoFinalize: row.autoFinalize, active: row.active });
  const [items, setItems] = useState<DocumentDraft["items"]>(row.items);
  const setItem = (i: number, patch: Partial<DocumentDraft["items"][number]>) => setItems((list) => list.map((it, n) => (n === i ? { ...it, ...patch } : it)));
  const net = items.reduce((s, it) => s + parseDecimal(it.quantity) * parseDecimal(it.unitPrice) * (1 - parseDecimal(it.discountPercent) / 100), 0);

  const save = () =>
    startTransition(async () => {
      const res = await updateRecurring(row.id, meta, items);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      router.refresh();
      onClose();
    });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Abo bearbeiten</DialogTitle>
          <DialogDescription>
            Für {row.customer.name}. Änderungen gelten ab der nächsten Rechnung; bereits erzeugte bleiben, wie sie sind.
          </DialogDescription>
        </DialogHeader>
        <RecurringMetaFields value={meta} onChange={setMeta} errors={errors} />
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={meta.active ?? true} onCheckedChange={(v) => setMeta({ ...meta, active: v })} /> Aktiv
        </label>
        <div className="space-y-2">
          <p className="text-sm font-medium">Positionen</p>
          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={it.key} className="grid grid-cols-[minmax(0,1fr)_5rem_7rem] gap-2">
                <Input value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} aria-label={`Position ${i + 1}: Bezeichnung`} />
                <Input value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} className="num text-right" inputMode="decimal" aria-label={`Position ${i + 1}: Menge`} />
                <Input value={it.unitPrice} onChange={(e) => setItem(i, { unitPrice: e.target.value })} className="num text-right" inputMode="decimal" aria-label={`Position ${i + 1}: Einzelpreis`} />
              </div>
            ))}
          </div>
          <p className="num text-right text-sm text-muted-foreground">Netto je Rechnung {formatCurrency(net)}</p>
          <p className="text-xs text-muted-foreground">Neue Positionen, Steuersätze und Texte änderst du, indem du eine Rechnung im Editor anpasst und sie erneut als Abo speicherst.</p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Abbrechen
          </Button>
          <Button onClick={save} disabled={pending}>
            {pending && <Spinner />} Speichern
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
