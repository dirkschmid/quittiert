"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, Square, Timer, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toDateInput } from "@/lib/dates";
import { formatClock, formatDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";
import { createTimeEntry } from "./actions";
import { CustomerProjectPicker } from "./customer-project-picker";
import type { TrackerContext } from "./queries";
import { trackDemo } from "@/lib/demo-track";

/**
 * Globale Stoppuhr in der Top-Bar. Zustand in localStorage → läuft bei Seitenwechseln,
 * Reloads und in mehreren Tabs synchron weiter. Gespeichert wird erst beim Stoppen.
 */

const KEY = "mb.timer.v1";
const EVENT = "mb-timer-change";

type TimerState = {
  startedAt: string | null;
  description: string;
  customerId: string | null;
  projectId: string | null;
};

const IDLE: TimerState = { startedAt: null, description: "", customerId: null, projectId: null };

// ── localStorage-Store (stabile Snapshots für useSyncExternalStore) ──
let cachedRaw: string | null | undefined;
let cachedState: TimerState = IDLE;

function read(): TimerState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cachedState;
  cachedRaw = raw;
  try {
    cachedState = raw ? { ...IDLE, ...(JSON.parse(raw) as Partial<TimerState>) } : IDLE;
  } catch {
    cachedState = IDLE;
  }
  return cachedState;
}

function write(next: TimerState) {
  try {
    if (!next.startedAt && !next.description && !next.customerId) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Privatmodus o. Ä. – Stoppuhr funktioniert dann nur bis zum Reload */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage); // andere Tabs
  window.addEventListener(EVENT, cb); // dieser Tab
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, cb);
  };
}

export function useTimer() {
  const state = useSyncExternalStore(subscribe, read, () => IDLE);
  const update = useCallback((patch: Partial<TimerState>) => write({ ...read(), ...patch }), []);
  return [state, update] as const;
}

export function TopBarTimer({ ctx }: { ctx: TrackerContext }) {
  const router = useRouter();
  const [state, update] = useTimer();
  const [now, setNow] = useState(() => Date.now());
  const [askCustomer, setAskCustomer] = useState(false);
  const [pending, startTransition] = useTransition();
  const running = !!state.startedAt;
  // Wer noch nie Zeiten erfasst hat, sieht nur Stoppuhr und Start; Tätigkeit und Projekt kommen nach dem ersten Eintrag
  const compact = !ctx.hasEntries && !running && !state.description && !state.customerId;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const elapsed = running ? (now - new Date(state.startedAt!).getTime()) / 1000 : 0;

  const start = () => {
    trackDemo("stoppuhr-gestartet");
    const at = Date.now();
    setNow(at);
    update({ startedAt: new Date(at).toISOString() });
  };

  const save = (customerId: string, projectId: string | null) => {
    const startedAt = new Date(state.startedAt!);
    const endedAt = new Date();
    const minutes = Math.max(1, Math.round((endedAt.getTime() - startedAt.getTime()) / 60000));
    startTransition(async () => {
      const res = await createTimeEntry({
        description: state.description.trim(),
        date: toDateInput(startedAt),
        startTime: startedAt.toISOString(),
        endTime: endedAt.toISOString(),
        durationMinutes: Math.min(minutes, 24 * 60),
        customerId,
        projectId,
        billable: true,
      });
      if (res.ok) {
        const who = ctx.projects.find((p) => p.id === projectId)?.name ?? ctx.customers.find((c) => c.id === customerId)?.name;
        toast.success(`${formatDuration(minutes)} h erfasst`, {
          description: `${state.description || "Tätigkeit"} · ${who}`,
          action: { label: "Anzeigen", onClick: () => router.push("/zeiterfassung") },
        });
        write(IDLE);
        setAskCustomer(false);
      } else {
        toast.error(res.message);
      }
    });
  };

  const stop = () => {
    if (!state.customerId) return setAskCustomer(true);
    save(state.customerId, state.projectId);
  };

  const discard = () => {
    write(IDLE);
    setAskCustomer(false);
    toast("Stoppuhr verworfen");
  };

  return (
    <Popover open={askCustomer} onOpenChange={setAskCustomer}>
      <PopoverAnchor asChild>
        <div
          className={cn(
            "flex h-8 items-center gap-1 rounded-lg border bg-card pr-0.5 pl-2 transition-colors",
            running && "border-brand/40 bg-brand/5 dark:bg-brand/10",
            // Handy: Solange sie nicht läuft, nur der Start-Knopf; die Uhr mit 00:00:00 kostet dort zu viel Platz
            !running && "max-md:border-0 max-md:bg-transparent max-md:p-0",
          )}
        >
          <Timer className={cn("size-3.5 shrink-0 text-muted-foreground", running && "text-brand", !running && "max-md:hidden")} aria-hidden />
          <Input
            value={state.description}
            onChange={(e) => update({ description: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (running) stop();
                else start();
              }
            }}
            placeholder="Woran arbeitest du?"
            className={cn("hidden h-7 w-44 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0 2xl:w-56 dark:bg-transparent", !compact && "2xl:block")}
            aria-label="Tätigkeit"
          />
          <div className={cn("hidden", !compact && "lg:block")}>
            <CustomerProjectPicker ctx={ctx} value={state} onChange={(v) => update(v)} compact placeholder="Projekt" />
          </div>
          <span className={cn("num w-[4.25rem] text-center text-sm tabular-nums", running ? "font-semibold text-foreground" : "text-muted-foreground max-md:hidden")} aria-live="off">
            {formatClock(elapsed)}
          </span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                onClick={running ? stop : start}
                disabled={pending}
                className={cn("size-7 rounded-md", running ? "bg-rose-600 text-white hover:bg-rose-700" : "bg-brand/10 text-brand hover:bg-brand/20 max-md:size-8 max-md:rounded-lg")}
                aria-label={running ? "Stoppen und speichern" : "Stoppuhr starten"}
              >
                {pending ? <Spinner className="size-3.5" /> : running ? <Square className="size-3 fill-current" /> : <Play className="size-3.5 fill-current" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{running ? "Stoppen & speichern" : "Starten"}</TooltipContent>
          </Tooltip>
        </div>
      </PopoverAnchor>
      <PopoverContent align="end" className="w-80 space-y-3">
        <div>
          <p className="text-sm font-medium">Für wen war das?</p>
          <p className="text-xs text-muted-foreground">
            <span className="num">{formatClock(elapsed)}</span> · Zum Speichern einen Kunden wählen.
          </p>
        </div>
        <Input value={state.description} onChange={(e) => update({ description: e.target.value })} placeholder="Tätigkeit" />
        <CustomerProjectPicker ctx={ctx} value={state} onChange={(v) => update(v)} />
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={discard}>
            <X /> Verwerfen
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/zeiterfassung">Übersicht</Link>
            </Button>
            <Button size="sm" disabled={!state.customerId || pending} onClick={() => state.customerId && save(state.customerId, state.projectId)}>
              {pending && <Spinner />} Speichern
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
