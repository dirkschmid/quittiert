"use client";

import { useScrollFade } from "@/hooks/use-scroll-fade";
import { useDeferredValue, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCheck, CircleSlash, FileText, Landmark, Link2Off, Receipt, RotateCcw, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Stat } from "@/components/stat";
import { Card, CardContent } from "@/components/ui/card";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency, formatDate } from "@/lib/format";
import type { MatchSuggestion, MatchTarget } from "@/lib/payment-matching";
import { cn } from "@/lib/utils";
import { bookVatPaymentFromBank } from "@/features/reports/vat-payment-actions";
import { confirmAllExact, confirmMatch, setIgnored, unmatch } from "./actions";
import { ReceiptFromBank } from "./receipt-from-bank";
import type { BankTransactionRow, ReconciliationData } from "./queries";

type Tab = "UNMATCHED" | "MATCHED" | "IGNORED" | "ALL";

const confidenceStyle = (c: number) =>
  c >= 100
    ? { label: "Sicherer Treffer", tone: "bg-status-paid-bg text-status-paid border-status-paid/30" }
    : c >= 80
      ? { label: "Wahrscheinlich", tone: "bg-status-open-bg text-status-open border-status-open/30" }
      : { label: "Möglich", tone: "bg-status-draft-bg text-status-draft border-border" };

const targetHref = (t: { type: "INVOICE" | "RECEIPT"; id: string }) => (t.type === "INVOICE" ? `/rechnungen/${t.id}` : `/belege/${t.id}`);

export function ReconciliationView({ data }: { data: ReconciliationData }) {
  const fadeRef = useScrollFade<HTMLDivElement>();
  const [tab, setTab] = useState<Tab>("UNMATCHED");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim().toLowerCase());
  const [bulkPending, startBulk] = useTransition();

  const tx = data.transactions;
  const exact = tx.filter((t) => t.status === "UNMATCHED" && t.suggestions[0]?.confidence === 100 && !t.suggestions[0].ambiguous);
  const counts = {
    UNMATCHED: tx.filter((t) => t.status === "UNMATCHED").length,
    MATCHED: tx.filter((t) => t.status === "MATCHED").length,
    IGNORED: tx.filter((t) => t.status === "IGNORED").length,
    ALL: tx.length,
  };
  const open = tx.filter((t) => t.status === "UNMATCHED");
  const sumIn = open.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const sumOut = open.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0);

  const visible = tx.filter((t) => {
    if (tab !== "ALL" && t.status !== tab) return false;
    if (!q) return true;
    return [t.counterpartyName, t.purpose, t.counterpartyIban, formatCurrency(t.amount), t.linked?.number].some((v) => v?.toLowerCase().includes(q));
  });

  const bulk = () =>
    startBulk(async () => {
      const r = await confirmAllExact();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 sm:gap-6 xl:grid-cols-4">
        <Stat label="Noch offen" value={String(counts.UNMATCHED)} sub={counts.UNMATCHED ? `+${formatCurrency(sumIn)} · ${formatCurrency(sumOut)}` : "alles zugeordnet"} />
        <Stat label="Sichere Treffer" value={String(exact.length)} sub="Nummer und Betrag stimmen" tone={exact.length ? "paid" : undefined} />
        <Stat label="Zugeordnet" value={String(counts.MATCHED)} sub="Rechnungen & Belege" />
        <Stat label="Ignoriert" value={String(counts.IGNORED)} sub="z. B. Privates, Umbuchungen" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs filter ref={fadeRef} className="-mx-1 max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 [scrollbar-width:none]" value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList className="h-9">
            {(
              [
                ["UNMATCHED", "Offen"],
                ["MATCHED", "Zugeordnet"],
                ["IGNORED", "Ignoriert"],
                ["ALL", "Alle"],
              ] as const
            ).map(([v, l]) => (
              <TabsTrigger key={v} value={v} className="gap-1.5 px-3 text-xs">
                {l} <span className="num text-muted-foreground">{counts[v]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <InputGroup className="h-9 min-w-52 flex-1 bg-card sm:max-w-xs">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, Verwendungszweck, Betrag …" aria-label="Umsätze durchsuchen" />
        </InputGroup>
        {/* Die eine Hauptaktion der Seite – nur sichtbar, wenn es sichere Treffer gibt */}
        {exact.length > 0 && (
          <Button className="ml-auto h-9 px-3.5" onClick={bulk} disabled={bulkPending}>
            {bulkPending ? <Spinner /> : <CheckCheck />} Alle 100-%-Treffer bestätigen <span className="num opacity-70">({exact.length})</span>
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <Card className="py-0 shadow-none">
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CheckCheck />
              </EmptyMedia>
              <EmptyTitle>{tx.length === 0 ? "Dein Konto und deine Rechnungen, endlich im Einklang" : q ? "Nichts gefunden" : tab === "UNMATCHED" ? "Alles abgeglichen. Feierabend!" : "Hier ist gerade nichts"}</EmptyTitle>
              <EmptyDescription>{tx.length === 0 ? "Zieh oben einen Kontoauszug rein. Du bekommst Vorschläge, welche Zahlung zu welcher Rechnung gehört." : q ? "Probier einen anderen Suchbegriff." : tab === "UNMATCHED" ? "Jeder Umsatz hat sein Zuhause gefunden." : "In diesem Reiter liegt noch kein Umsatz."}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((t) => (
            <MatchRow key={t.id} t={t} targets={data.targets} vatPeriods={data.vatPeriods} />
          ))}
        </div>
      )}
    </div>
  );
}

function MatchRow({ t, targets, vatPeriods }: { t: BankTransactionRow; targets: MatchTarget[]; vatPeriods: ReconciliationData["vatPeriods"] }) {
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState(0);
  const suggestion = t.suggestions[choice] ?? t.suggestions[0];

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const incoming = t.amount > 0;
  const compatible = targets.filter((x) => (incoming ? x.type === "INVOICE" : x.type === "RECEIPT"));

  return (
    <div className={cn("grid items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)]", t.status === "IGNORED" && "opacity-60")}>
      {/* Bankumsatz */}
      <Card className="gap-0 py-0 shadow-none">
        <CardContent className="flex h-full flex-col gap-2.5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{t.counterpartyName ?? "Ohne Namen"}</p>
              <p className="num text-xs text-muted-foreground">
                {formatDate(t.date)}
                {t.counterpartyIban && <span className="font-mono"> · {t.counterpartyIban.replace(/(.{4})/g, "$1 ").trim()}</span>}
              </p>
            </div>
            <span className={cn("amount shrink-0 text-base font-bold", incoming ? "text-status-paid" : "text-foreground")}>
              {incoming ? "+" : ""}
              {formatCurrency(t.amount)}
            </span>
          </div>
          <p className="line-clamp-2 text-xs break-words text-muted-foreground">{t.purpose || "Ohne Verwendungszweck"}</p>
        </CardContent>
      </Card>

      <div className="hidden items-center justify-center lg:flex">
        <div className={cn("flex size-8 items-center justify-center rounded-full border bg-card", t.status === "MATCHED" && "border-status-paid/40 bg-status-paid-bg text-status-paid")}>
          {t.status === "MATCHED" ? <Check className="size-4" /> : <ArrowRight className="size-4 text-muted-foreground" />}
        </div>
      </div>

      {/* Vorschlag / Zuordnung */}
      {t.status === "MATCHED" && t.linked ? (
        <Card className="gap-0 border-status-paid/40 py-0 shadow-none">
          <CardContent className="flex h-full flex-col gap-2.5 p-5">
            <TargetHeader type={t.linked.type} number={t.linked.number} href={targetHref(t.linked)} badge={<span className="rounded-md bg-status-paid-bg px-1.5 py-0.5 text-xs font-medium text-status-paid">Zugeordnet</span>} />
            <p className="truncate text-sm">{t.linked.name}</p>
            <div className="mt-auto flex items-center justify-between">
              <span className="num text-xs text-muted-foreground">Betrag {formatCurrency(t.linked.gross)} · {t.matchedAt && formatDate(t.matchedAt)}</span>
              <Button variant="ghost" size="sm" onClick={() => run(() => unmatch(t.id))} disabled={pending}>
                <Link2Off /> Zuordnung aufheben
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : t.status === "MATCHED" && t.vat ? (
        <Card className="gap-0 border-status-paid/40 py-0 shadow-none">
          <CardContent className="flex h-full flex-col gap-2.5 p-5">
            <div className="flex items-center gap-2">
              <Landmark className="size-4 text-muted-foreground" />
              <span className="text-sm font-semibold">{t.vat.kind === "PAYMENT" ? "Umsatzsteuer-Zahlung" : "Umsatzsteuer-Erstattung"}</span>
              <span className="ml-auto rounded-md bg-status-paid-bg px-1.5 py-0.5 text-xs font-medium text-status-paid">Gebucht</span>
            </div>
            <p className="text-xs text-muted-foreground">EÜR Zeile {t.vat.kind === "PAYMENT" ? "58" : "18"}{t.vat.periodKey ? ` · Zeitraum ${t.vat.periodKey}` : ""}</p>
            <div className="mt-auto flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => run(() => unmatch(t.id))} disabled={pending}>
                <Link2Off /> Zuordnung aufheben
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : t.status === "IGNORED" ? (
        <Card className="gap-0 border-dashed py-0 shadow-none">
          <CardContent className="flex h-full items-center justify-between gap-3 p-5">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleSlash className="size-4" /> Ignoriert
            </span>
            <Button variant="ghost" size="sm" onClick={() => run(() => setIgnored(t.id, false))} disabled={pending}>
              <RotateCcw /> Wiederherstellen
            </Button>
          </CardContent>
        </Card>
      ) : suggestion ? (
        <SuggestionCard
          s={suggestion}
          alternatives={t.suggestions}
          choice={choice}
          onChoose={setChoice}
          pending={pending}
          onConfirm={() => run(() => confirmMatch(t.id, { type: suggestion.target.type, id: suggestion.target.id }))}
          onIgnore={() => run(() => setIgnored(t.id, true))}
          manual={
            <>
              <ManualPicker targets={compatible} onPick={(x) => run(() => confirmMatch(t.id, { type: x.type, id: x.id }))} />
              {!incoming && <ReceiptFromBank txId={t.id} compact />}
              {t.vatCandidate && <VatBook txId={t.id} periods={vatPeriods} incoming={incoming} />}
            </>
          }
        />
      ) : (
        <Card className="gap-0 border-dashed py-0 shadow-none">
          <CardContent className="flex h-full flex-col justify-between gap-3 p-5">
            <div>
              <p className="text-sm font-medium">Dazu passt nichts Offenes</p>
              <p className="text-xs text-muted-foreground">
                {incoming
                  ? "Keine offene Rechnung mit diesem Betrag, dieser Nummer oder diesem Namen. Privat oder eine Umbuchung? Dann einfach ignorieren."
                  : "Keine offene Ausgabe dazu. Beleg noch nicht erfasst? Lade ihn hier hoch, Betrag und Zahldatum kommen aus dem Umsatz."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {t.vatCandidate && <VatBook txId={t.id} periods={vatPeriods} incoming={incoming} />}
              {incoming ? (
                <>
                  <ManualPicker targets={compatible} onPick={(x) => run(() => confirmMatch(t.id, { type: x.type, id: x.id }))} />
                  <Button variant="ghost" size="sm" onClick={() => run(() => setIgnored(t.id, true))} disabled={pending}>
                    <CircleSlash /> Ignorieren
                  </Button>
                </>
              ) : (
                <>
                  <ReceiptFromBank txId={t.id} onIgnore={() => run(() => setIgnored(t.id, true))} />
                  <ManualPicker targets={compatible} onPick={(x) => run(() => confirmMatch(t.id, { type: x.type, id: x.id }))} />
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Überweisung ans (oder vom) Finanzamt als Umsatzsteuer-Zahlung bzw. Erstattung buchen (EÜR Zeile 58 bzw. 18). */
function VatBook({ txId, periods, incoming }: { txId: string; periods: ReconciliationData["vatPeriods"]; incoming: boolean }) {
  const [pending, start] = useTransition();
  const [period, setPeriod] = useState("");
  const book = () =>
    start(async () => {
      const r = await bookVatPaymentFromBank(txId, period || null);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  return (
    <span className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`vat-period-${txId}`}>
        Zeitraum der Voranmeldung
      </label>
      <select
        id={`vat-period-${txId}`}
        value={period}
        onChange={(e) => setPeriod(e.target.value)}
        className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
      >
        <option value="">Ohne Zeitraum (Jahreserklärung)</option>
        {periods.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>
      <Button variant="outline" size="sm" onClick={book} disabled={pending}>
        {pending ? <Spinner /> : <Landmark />} {incoming ? "Als USt-Erstattung buchen" : "Als USt-Zahlung buchen"}
      </Button>
      <span className="w-full text-xs text-muted-foreground">Nur für Umsatzsteuer. Einkommensteuer und andere private Steuern gehören nicht in die EÜR: Den Umsatz dann ignorieren.</span>
    </span>
  );
}

function TargetHeader({ type, number, href, badge }: { type: "INVOICE" | "RECEIPT"; number: string | null; href: string; badge: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {type === "INVOICE" ? <FileText className="size-4 text-muted-foreground" /> : <Receipt className="size-4 text-muted-foreground" />}
      <Link href={href} className="num truncate text-sm font-semibold hover:underline">
        {number ?? (type === "INVOICE" ? "Rechnung" : "Beleg ohne Nr.")}
      </Link>
      <span className="text-xs text-muted-foreground">{type === "INVOICE" ? "Rechnung" : "Beleg"}</span>
      <span className="ml-auto">{badge}</span>
    </div>
  );
}

function SuggestionCard({
  s,
  alternatives,
  choice,
  onChoose,
  pending,
  onConfirm,
  onIgnore,
  manual,
}: {
  s: MatchSuggestion;
  alternatives: MatchSuggestion[];
  choice: number;
  onChoose: (i: number) => void;
  pending: boolean;
  onConfirm: () => void;
  onIgnore: () => void;
  manual: React.ReactNode;
}) {
  const style = confidenceStyle(s.confidence);
  return (
    <Card className={cn("gap-0 py-0 shadow-none", s.confidence >= 100 && "border-status-paid/40")}>
      <CardContent className="flex h-full flex-col gap-2.5 p-5">
        <TargetHeader
          type={s.target.type}
          number={s.target.number}
          href={targetHref(s.target)}
          badge={
            <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium", style.tone)}>
              <Sparkles className="size-3" />
              <span className="num">{s.confidence} %</span> · {style.label}
            </span>
          }
        />
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm">{s.target.name}</p>
          <p className="num shrink-0 text-sm">
            {s.target.open !== s.target.gross ? (
              <>
                offen {formatCurrency(s.target.open)} <span className="text-xs text-muted-foreground">von {formatCurrency(s.target.gross)}</span>
              </>
            ) : (
              formatCurrency(s.target.gross)
            )}
          </p>
        </div>
        <ul className="space-y-0.5">
          {s.reasons.map((r) => (
            <li key={r} className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Check className="mt-0.5 size-3 shrink-0 text-status-paid" /> {r}
            </li>
          ))}
          {s.ambiguous && <li className="text-xs text-status-open">Es gibt mehrere gleich gute Kandidaten. Schau kurz, welcher passt.</li>}
        </ul>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          {/* Zeilenaktion bewusst als Outline – gefüllt ist nur die Sammelbestätigung oben */}
          <Button variant="outline" size="sm" className={cn(s.confidence >= 100 && "border-status-paid/50 text-status-paid hover:bg-status-paid-bg hover:text-status-paid")} onClick={onConfirm} disabled={pending}>
            {pending ? <Spinner /> : <Check />} {s.kind === "PARTIAL" ? "Als Teilzahlung bestätigen" : "Match bestätigen"}
          </Button>
          {alternatives.length > 1 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" className="text-muted-foreground">
                  {alternatives.length - 1} weitere
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-1" align="start">
                {alternatives.map((a, i) => (
                  <button
                    key={a.target.id}
                    type="button"
                    onClick={() => onChoose(i)}
                    className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent", i === choice && "bg-accent")}
                  >
                    <span className="num font-medium">{a.target.number ?? "—"}</span>
                    <span className="truncate text-muted-foreground">{a.target.name}</span>
                    <span className="num ml-auto text-xs">{a.confidence} %</span>
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          )}
          {manual}
          <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground" onClick={onIgnore} disabled={pending}>
            <CircleSlash /> Ignorieren
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Manuelle Zuordnung zu einer beliebigen offenen Rechnung bzw. einem offenen Beleg. */
function ManualPicker({ targets, onPick }: { targets: MatchTarget[]; onPick: (t: MatchTarget) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={!targets.length}>
          Manuell zuordnen
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="start">
        <Command>
          <CommandInput placeholder="Nummer, Name oder Betrag …" />
          <CommandList>
            <CommandEmpty>Nichts Offenes gefunden.</CommandEmpty>
            <CommandGroup heading={targets[0]?.type === "RECEIPT" ? "Offene Belege" : "Offene Rechnungen"}>
              {targets.map((t) => (
                <CommandItem
                  key={t.id}
                  value={`${t.number ?? ""} ${t.name} ${formatCurrency(t.open)}`}
                  onSelect={() => {
                    setOpen(false);
                    onPick(t);
                  }}
                >
                  <span className="num font-medium">{t.number ?? "—"}</span>
                  <span className="truncate text-muted-foreground">{t.name}</span>
                  <span className="num ml-auto text-xs">{formatCurrency(t.open)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
