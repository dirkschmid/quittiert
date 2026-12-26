"use client";

import { leavePage } from "@/components/unsaved-changes";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, CircleAlert, FileText, FolderKanban, Keyboard, Play, Receipt, ScrollText, Search, Timer, Undo2, User, UserPlus, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { openShortcuts } from "./shortcuts-dialog";
import { Spinner } from "@/components/ui/spinner";
import { StatusBadge, type DocumentStatusKey } from "@/components/status-badge";
import { allNav } from "@/config/navigation";
import { GUIDES } from "@/features/guides/guides";
import { useVisible } from "./work-profile";
import { useTimer } from "@/features/time/top-bar-timer";
import { formatCurrency } from "@/lib/format";
import { matchesWords, normalizeQuery, type SearchHit, type SearchHitKind, type SearchResponse } from "@/lib/search";
import { cn } from "@/lib/utils";
import { trackDemo } from "@/lib/demo-track";

/**
 * Globale Befehlspalette (⌘K / Strg+K): Echtzeitsuche über Rechnungen, Angebote, Kunden,
 * Projekte und Belege (GET /api/search) plus Schnellaktionen und Navigation.
 * cmdk filtert hier nicht selbst (shouldFilter=false) – sonst würden Server-Treffer wie
 * Beträge („1.144,49“) weggefiltert, weil sie nicht wörtlich im Text stehen.
 */

const KIND_ICON: Record<SearchHitKind, LucideIcon> = {
  INVOICE: FileText,
  QUOTE: ScrollText,
  CANCELLATION: Undo2,
  CREDIT_NOTE: Undo2,
  CUSTOMER: User,
  PROJECT: FolderKanban,
  RECEIPT: Receipt,
};

type Action = { id: string; title: string; hint?: string; keywords: string; icon: LucideIcon; run: () => void };

// Plattform für die Tastenkürzel-Anzeige (⌘ vs. Strg) – ohne Hydration-Mismatch
const noop = () => () => {};
const isMac = () => /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

export function CommandSearch() {
  const visible = useVisible();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const mac = useSyncExternalStore(noop, isMac, () => true);
  const [timer, updateTimer] = useTimer();

  useEffect(() => {
    if (open) trackDemo("suche-geoeffnet");
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Echtzeitsuche: entprellt, veraltete Anfragen werden abgebrochen
  const q = normalizeQuery(query);
  useEffect(() => {
    if (!q) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal, cache: "no-store" });
        const json = (await res.json()) as SearchResponse & { error?: string };
        if (!res.ok) throw new Error(json.error ?? "Suche fehlgeschlagen");
        setResult(json);
        setError(null);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setError(e instanceof Error ? e.message : "Suche fehlgeschlagen");
      }
    }, 140);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const current = result && result.query === q ? result : null;
  const loading = !!q && !current && !error;

  const onOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
      setError(null);
    }
  }, []);

  const go = useCallback(
    (href: string) => {
      onOpenChange(false);
      leavePage(() => router.push(href));
    },
    [router, onOpenChange],
  );

  const running = !!timer.startedAt;
  const actions: Action[] = useMemo(
    () => [
      { id: "new-invoice", title: "Neue Rechnung erstellen", keywords: "rechnung neu invoice erstellen", icon: FileText, run: () => go("/rechnungen/neu") },
      { id: "new-quote", title: "Neues Angebot erstellen", keywords: "angebot neu quote kostenvoranschlag erstellen", icon: ScrollText, run: () => go("/angebote/neu") },
      { id: "new-receipt", title: "Beleg hochladen", keywords: "beleg hochladen upload ausgabe quittung scan ocr", icon: Receipt, run: () => go("/belege/neu") },
      running
        ? {
            id: "timer",
            title: "Laufende Stoppuhr anzeigen",
            hint: `seit ${new Date(timer.startedAt!).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr`,
            keywords: "timer stoppuhr zeit zeiterfassung läuft stoppen",
            icon: Timer,
            run: () => go("/zeiterfassung"),
          }
        : {
            id: "timer",
            title: "Stoppuhr starten",
            hint: "läuft in der Kopfzeile",
            keywords: "timer stoppuhr zeit starten zeiterfassung tracking",
            icon: Play,
            run: () => {
              updateTimer({ startedAt: new Date().toISOString() });
              onOpenChange(false);
              toast.success("Stoppuhr gestartet", { description: "Beim Stoppen wählst du Kunde und Projekt." });
            },
          },
      {
        id: "shortcuts",
        title: "Tastenkürzel anzeigen",
        hint: "?",
        keywords: "tastenkürzel shortcuts tastatur kürzel hilfe",
        icon: Keyboard,
        run: () => {
          onOpenChange(false);
          openShortcuts();
        },
      },
      { id: "new-customer", title: "Neuen Kunden anlegen", keywords: "kunde neu anlegen kontakt", icon: UserPlus, run: () => go("/kunden?neu") },
    ],
    [go, onOpenChange, running, timer.startedAt, updateTimer],
  );

  const pages = allNav.filter(visible).map((n) => ({ ...n, haystack: [n.title, ...(n.keywords ?? [])].join(" ") }));
  const matchedActions = q ? actions.filter((a) => matchesWords(`${a.title} ${a.keywords}`, q)) : actions;
  const matchedPages = q ? pages.filter((p) => matchesWords(p.haystack, q)) : pages;
  // Anleitungen erst beim Tippen: „Teilrechnung“ findet „Angebot in Teilen abrechnen“
  const matchedGuides = q ? GUIDES.filter(visible).filter((g) => matchesWords([g.title, g.summary, ...g.keywords].join(" "), q)) : [];
  const hits = current ? [...current.documents, ...current.contacts, ...current.receipts].length : 0;
  const nothing = !!q && !loading && !error && hits === 0 && matchedActions.length === 0 && matchedPages.length === 0 && matchedGuides.length === 0;

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Suchen"
            aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}
            className="tap-target flex size-8 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <Search className="size-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <span className="flex items-center gap-2">
            Suchen
            <KbdGroup aria-hidden>
              <Kbd>{mac ? "⌘" : "Strg"}</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </span>
        </TooltipContent>
      </Tooltip>

      <CommandDialog open={open} onOpenChange={onOpenChange} title="Globale Suche" description="Rechnungen, Angebote, Kunden, Projekte und Belege durchsuchen" className="top-[12vh] sm:max-w-xl">
        <Command shouldFilter={false} loop className="**:data-[slot=command-input-wrapper]:p-2 **:data-[slot=command-input-wrapper]:pb-1">
          <div className="relative">
            <CommandInput value={query} onValueChange={setQuery} placeholder="Nummer, Kunde, Betrag, Lieferant …" aria-label="Suchbegriff" className="pr-8" />
            {loading && <Spinner className="absolute top-1/2 right-4 size-3.5 -translate-y-1/2 text-muted-foreground" />}
          </div>
          <CommandList className="max-h-[min(62vh,30rem)] px-1 pb-1">
            {nothing && (
              <CommandEmpty className="py-10">
                <p className="font-medium">Keine Treffer für „{q}“</p>
                <p className="mt-1 text-xs text-muted-foreground">Versuche eine Rechnungsnummer, einen Kundennamen oder einen Betrag wie 1.144,49.</p>
              </CommandEmpty>
            )}
            {error && (
              <div className="flex items-center gap-2 px-3 py-4 text-sm text-destructive">
                <CircleAlert className="size-4" /> {error}
              </div>
            )}

            {current && current.documents.length > 0 && (
              <HitGroup heading="Rechnungen & Angebote" hits={current.documents} query={q} onSelect={go} />
            )}
            {current && current.contacts.length > 0 && <HitGroup heading="Kunden & Projekte" hits={current.contacts} query={q} onSelect={go} />}
            {current && current.receipts.length > 0 && <HitGroup heading="Belege & Ausgaben" hits={current.receipts} query={q} onSelect={go} />}

            {matchedActions.length > 0 && (
              <>
                {hits > 0 && <CommandSeparator className="my-1" />}
                <CommandGroup heading={q ? "Aktionen" : "Schnellaktionen"}>
                  {matchedActions.map((a) => (
                    <CommandItem key={a.id} value={`action-${a.id}`} onSelect={a.run} className={cn("gap-3 py-2", a.id === "shortcuts" && "max-md:hidden")}>
                      <IconTile icon={a.icon} accent />
                      <span className="flex-1 truncate">{a.title}</span>
                      {a.hint && <CommandShortcut className="tracking-normal">{a.hint}</CommandShortcut>}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
            {matchedPages.length > 0 && (
              <>
                <CommandSeparator className="my-1" />
                <CommandGroup heading="Gehe zu">
                  {matchedPages.map((p) => (
                    <CommandItem key={p.href} value={`page-${p.href}`} onSelect={() => go(p.href)} className="gap-3 py-2">
                      <IconTile icon={p.icon} />
                      <span className="flex-1 truncate">{p.title}</span>
                      <CommandShortcut>
                        <ArrowRight className="size-3.5" />
                      </CommandShortcut>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
            {matchedGuides.length > 0 && (
              <>
                <CommandSeparator className="my-1" />
                <CommandGroup heading="Anleitungen">
                  {matchedGuides.map((g) => (
                    <CommandItem key={g.slug} value={`guide-${g.slug}`} onSelect={() => go(`/hilfe/so-gehts/${g.slug}`)} className="gap-3 py-2">
                      <IconTile icon={BookOpen} />
                      <span className="flex-1 truncate">So geht’s: {g.title}</span>
                      <CommandShortcut>
                        <ArrowRight className="size-3.5" />
                      </CommandShortcut>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
          {/* Tastenkürzel nur, wo es eine Tastatur gibt */}
          <div className="flex items-center gap-4 border-t px-3 max-md:hidden py-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <KbdGroup>
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
              </KbdGroup>
              auswählen
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>↵</Kbd> öffnen
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>esc</Kbd> schließen
            </span>
            <span className="ml-auto hidden truncate sm:inline">Auch Beträge: 1.144,49</span>
          </div>
        </Command>
      </CommandDialog>
    </>
  );
}

function HitGroup({ heading, hits, query, onSelect }: { heading: string; hits: SearchHit[]; query: string; onSelect: (href: string) => void }) {
  return (
    <CommandGroup heading={heading}>
      {hits.map((h) => (
        <CommandItem key={`${h.kind}-${h.id}`} value={`${h.kind}-${h.id}`} onSelect={() => onSelect(h.href)} className="gap-3 py-2">
          {h.kind === "PROJECT" && h.color ? (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-card">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: h.color }} />
            </span>
          ) : (
            <IconTile icon={KIND_ICON[h.kind]} />
          )}
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate font-medium", (h.kind === "INVOICE" || h.kind === "QUOTE" || h.kind === "CANCELLATION") && "num")}>
              <Highlight text={h.title} query={query} />
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              <Highlight text={h.subtitle} query={query} />
            </span>
          </span>
          {(h.amount != null || isDocument(h)) && (
            <CommandShortcut className="flex shrink-0 items-center gap-2 tracking-normal">
              {h.amount != null && <span className="num text-sm text-foreground tabular-nums">{formatCurrency(h.amount)}</span>}
              {isDocument(h) && h.status && <StatusBadge status={h.status as DocumentStatusKey} kind={h.kind} className="hidden sm:inline-flex" />}
            </CommandShortcut>
          )}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

const isDocument = (h: SearchHit) => h.kind === "INVOICE" || h.kind === "QUOTE" || h.kind === "CANCELLATION" || h.kind === "CREDIT_NOTE";

function IconTile({ icon: Icon, accent }: { icon: LucideIcon; accent?: boolean }) {
  return (
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground", accent && "border-brand/25 bg-brand/5 text-brand dark:bg-brand/10")}>
      <Icon className="size-4" />
    </span>
  );
}

/** Hebt den Suchbegriff (case-insensitiv) im Text hervor. */
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return text;
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-brand/15 px-px text-inherit">{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}
