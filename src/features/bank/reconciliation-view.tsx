"use client";

import { useScrollFade } from "@/hooks/use-scroll-fade";
import { useDeferredValue, useState, useTransition } from "react";
import Link from "next/link";
import { Check, CheckCheck, CircleSlash, FileText, Landmark, Link2, Link2Off, Receipt, RotateCcw, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Stat } from "@/components/stat";
import { Card } from "@/components/ui/card";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCount, formatCurrency, formatDate } from "@/lib/format";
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
      {/* Wie viele Umsätze offen, zugeordnet oder ignoriert sind, steht an den Filtern; hier nur das Geld dahinter */}
      <div className="grid grid-cols-2 gap-2 sm:gap-6">
        <Stat label="Offene Eingänge" value={formatCurrency(sumIn)} sub={formatCount(open.filter((t) => t.amount > 0).length, "Umsatz", "Umsätze")} />
        <Stat label="Offene Abbuchungen" value={formatCurrency(sumOut)} sub={formatCount(open.filter((t) => t.amount < 0).length, "Umsatz", "Umsätze")} />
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
          <Button className="h-9 px-3.5 max-sm:h-11 max-sm:w-full sm:ml-auto" onClick={bulk} disabled={bulkPending}>
            {bulkPending ? <Spinner /> : <CheckCheck />} {exact.length === 1 ? "Sicheren Treffer zuordnen" : `${exact.length} sichere Treffer zuordnen`}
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

/**
 * Ein Umsatz, eine Karte: links (am Handy oben) die Bank, rechts (unten) was dazu passt. Die eine Bestätigung steht beim
 * Vorschlag, alle anderen Wege liegen im abgesetzten Fuß, immer in derselben Reihenfolge und „Ignorieren“ immer rechts.
 */
function MatchRow({ t, targets, vatPeriods }: { t: BankTransactionRow; targets: MatchTarget[]; vatPeriods: ReconciliationData["vatPeriods"] }) {
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const incoming = t.amount > 0;
  const suggestion = t.suggestions[0];
  const sure = !!suggestion && suggestion.confidence >= 100 && !suggestion.ambiguous;
  const compatible = targets.filter((x) => (incoming ? x.type === "INVOICE" : x.type === "RECEIPT"));
  const confirm = (x: { type: "INVOICE" | "RECEIPT"; id: string }) => run(() => confirmMatch(t.id, { type: x.type, id: x.id }));

  const release = (
    <Button variant="outline" size="sm" className="ml-auto" onClick={() => run(() => unmatch(t.id))} disabled={pending}>
      <Link2Off /> Zuordnung aufheben
    </Button>
  );

  return (
    <Card role="group" aria-label={`${t.counterpartyName ?? "Ohne Namen"}, ${formatCurrency(t.amount)}`} className={cn("gap-0 overflow-hidden py-0 shadow-none", (t.status === "MATCHED" || (t.status === "UNMATCHED" && sure)) && "ring-status-paid/40")}>
      <div className="grid lg:grid-cols-2">
        {/* Bankumsatz */}
        <div className={cn("space-y-2 p-4 sm:p-5", t.status === "IGNORED" && "text-muted-foreground")}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{t.counterpartyName ?? "Ohne Namen"}</p>
              <p className="num text-xs text-muted-foreground">
                {formatDate(t.date)}
                {t.counterpartyIban && <span className="font-mono max-sm:hidden"> · {t.counterpartyIban.replace(/(.{4})/g, "$1 ").trim()}</span>}
              </p>
            </div>
            <span className={cn("amount shrink-0 text-base font-bold", t.status !== "IGNORED" && (incoming ? "text-status-paid" : "text-foreground"))}>
              {incoming ? "+" : ""}
              {formatCurrency(t.amount)}
            </span>
          </div>
          <p className="line-clamp-2 text-xs break-words text-muted-foreground">{t.purpose || "Ohne Verwendungszweck"}</p>
        </div>

        {/* Was dazu passt */}
        <div className="space-y-2 border-t p-4 sm:p-5 lg:border-t-0 lg:border-l">
          {t.status === "MATCHED" && t.linked ? (
            <>
              <TargetHeader type={t.linked.type} number={t.linked.number} href={targetHref(t.linked)} badge={<DoneBadge>Zugeordnet</DoneBadge>} />
              <p className="truncate text-sm">{t.linked.name}</p>
              <p className="num text-xs text-muted-foreground">
                Betrag {formatCurrency(t.linked.gross)}
                {t.matchedAt && ` · zugeordnet am ${formatDate(t.matchedAt)}`}
              </p>
            </>
          ) : t.status === "MATCHED" && t.vat ? (
            <>
              <div className="flex items-center gap-2">
                <Landmark className="size-4 text-muted-foreground" />
                <span className="text-sm font-semibold">{t.vat.kind === "PAYMENT" ? "Umsatzsteuer-Zahlung" : "Umsatzsteuer-Erstattung"}</span>
                <span className="ml-auto">
                  <DoneBadge>Gebucht</DoneBadge>
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                EÜR Zeile {t.vat.kind === "PAYMENT" ? "58" : "18"}
                {t.vat.periodKey ? ` · Zeitraum ${t.vat.periodKey}` : ""}
              </p>
            </>
          ) : t.status === "IGNORED" ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleSlash className="size-4" /> Ignoriert, zählt nirgends mit
            </p>
          ) : suggestion ? (
            <Suggestion s={suggestion} pending={pending} onConfirm={() => confirm(suggestion.target)} />
          ) : (
            <>
              <p className="text-sm font-medium">Dazu passt nichts Offenes</p>
              <p className="text-xs text-muted-foreground">
                {incoming
                  ? "Keine offene Rechnung mit diesem Betrag, dieser Nummer oder diesem Namen. Privat oder eine Umbuchung? Dann einfach ignorieren."
                  : "Keine offene Ausgabe dazu. Beleg noch nicht erfasst? Lade ihn hier hoch, Betrag und Zahldatum kommen aus dem Umsatz."}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-4 py-2.5 sm:px-5">
        {t.status === "MATCHED" ? (
          release
        ) : t.status === "IGNORED" ? (
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => run(() => setIgnored(t.id, false))} disabled={pending}>
            <RotateCcw /> Wiederherstellen
          </Button>
        ) : (
          <>
            {t.vatCandidate && <VatBook txId={t.id} periods={vatPeriods} incoming={incoming} disabled={pending} />}
            {/* Bei einem sicheren Treffer gibt es den Beleg schon */}
            {!incoming && !sure && <ReceiptFromBank txId={t.id} disabled={pending} />}
            {compatible.length > 0 && <ManualPicker targets={compatible} suggestions={t.suggestions} onPick={confirm} disabled={pending} />}
            <Button variant="outline" size="sm" className="sm:ml-auto" onClick={() => run(() => setIgnored(t.id, true))} disabled={pending}>
              <CircleSlash /> Ignorieren
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

const DoneBadge = ({ children }: { children: React.ReactNode }) => <span className="rounded-md bg-status-paid-bg px-1.5 py-0.5 text-xs font-medium text-status-paid">{children}</span>;

/** Überweisung ans (oder vom) Finanzamt als Umsatzsteuer-Zahlung bzw. Erstattung buchen (EÜR Zeile 58 bzw. 18). */
function VatBook({ txId, periods, incoming, disabled }: { disabled: boolean; txId: string; periods: ReconciliationData["vatPeriods"]; incoming: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [period, setPeriod] = useState("NONE");
  const title = incoming ? "Umsatzsteuer-Erstattung buchen" : "Umsatzsteuer-Zahlung buchen";
  const book = () =>
    start(async () => {
      const r = await bookVatPaymentFromBank(txId, period === "NONE" ? null : period);
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message);
      setOpen(false);
    });
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setPeriod("NONE");
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          <Landmark /> {incoming ? "Als USt-Erstattung buchen" : "Als USt-Zahlung buchen"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Nur für Umsatzsteuer. Einkommensteuer und andere private Steuern gehören nicht in die EÜR: Den Umsatz dann ignorieren.</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor={`vat-period-${txId}`}>Zeitraum der Voranmeldung</FieldLabel>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger id={`vat-period-${txId}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Ohne Zeitraum (Jahreserklärung)</SelectItem>
              {periods.map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Abbrechen
          </Button>
          <Button onClick={book} disabled={pending}>
            {pending && <Spinner />} {incoming ? "Erstattung buchen" : "Zahlung buchen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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

function Suggestion({ s, pending, onConfirm }: { s: MatchSuggestion; pending: boolean; onConfirm: () => void }) {
  const style = confidenceStyle(s.confidence);
  return (
    <>
      <TargetHeader
        type={s.target.type}
        number={s.target.number}
        href={targetHref(s.target)}
        badge={
          <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", style.tone)}>
            <Sparkles className="size-3" aria-hidden /> {style.label}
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
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <ul className="min-w-0 flex-1 basis-40 space-y-0.5">
          {s.reasons.map((r) => (
            <li key={r} className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Check className="mt-0.5 size-3 shrink-0 text-status-paid" aria-hidden /> {r}
            </li>
          ))}
          {s.ambiguous && <li className="text-xs text-status-open">Es gibt mehrere gleich gute Kandidaten. Alle stehen unter „Manuell zuordnen“.</li>}
        </ul>
        {/* Bewusst Outline: gefüllt ist nur die Sammelbestätigung oben */}
        <Button variant="outline" className="border-status-paid/50 text-status-paid hover:bg-status-paid-bg hover:text-status-paid max-sm:h-11 max-sm:w-full" onClick={onConfirm} disabled={pending}>
          {pending ? <Spinner /> : <Check />} {s.kind === "PARTIAL" ? "Als Teilzahlung zuordnen" : "Zuordnen"}
        </Button>
      </div>
    </>
  );
}

/** Zuordnung zu einer beliebigen offenen Rechnung bzw. einem offenen Beleg; die weiteren Vorschläge stehen zuoberst. */
function ManualPicker({ targets, suggestions, onPick, disabled }: { targets: MatchTarget[]; suggestions: MatchSuggestion[]; onPick: (t: MatchTarget) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const alternatives = suggestions.slice(1);
  const shown = new Set(alternatives.map((s) => s.target.id));
  const item = (t: MatchTarget, s?: MatchSuggestion) => (
    <CommandItem
      key={t.id}
      value={t.id}
      keywords={[t.number ?? "", t.name, formatCurrency(t.open)]}
      onSelect={() => {
        setOpen(false);
        onPick(t);
      }}
    >
      <span className="num font-medium">{t.number ?? "ohne Nr."}</span>
      <span className="truncate text-muted-foreground">{t.name}</span>
      <span className="ml-auto shrink-0 text-right text-xs">
        <span className="num block">{formatCurrency(t.open)}</span>
        {s && <span className="block text-muted-foreground">{s.kind === "PARTIAL" ? "Teilzahlung" : confidenceStyle(s.confidence).label}</span>}
      </span>
    </CommandItem>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          <Link2 /> Manuell zuordnen
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[calc(100vw-2rem)] p-0" align="start">
        {/* Nur nach dem suchen, was in der Zeile steht: die unscharfe Suche träfe sonst Beliebiges */}
        <Command filter={(_, search, keywords) => (keywords?.join(" ").replace(/\s/g, " ").toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0)}>
          <CommandInput placeholder="Nummer, Name oder Betrag …" />
          <CommandList>
            <CommandEmpty>Nichts Offenes gefunden.</CommandEmpty>
            {alternatives.length > 0 && <CommandGroup heading="Könnte auch passen">{alternatives.map((s) => item(s.target, s))}</CommandGroup>}
            <CommandGroup heading={targets[0]?.type === "RECEIPT" ? "Offene Belege" : "Offene Rechnungen"}>{targets.filter((t) => !shown.has(t.id)).map((t) => item(t))}</CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
