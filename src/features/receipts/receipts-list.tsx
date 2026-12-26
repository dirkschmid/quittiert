"use client";

/* eslint-disable @next/next/no-img-element -- Thumbnails sind kleine Data-URLs */
import { useScrollFade } from "@/hooks/use-scroll-fade";
import { useDeferredValue, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, CheckCircle2, Clock, FileCode2, FileText, Inbox, MessageCircleQuestion, MoreHorizontal, Receipt, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListGroup } from "@/components/list/list-group";
import { ListRow } from "@/components/list/list-row";
import { Stat } from "@/components/stat";
import { DatevExportDialog } from "@/features/export/datev-export-dialog";
import { formatCurrency, formatDate } from "@/lib/format";
import { inPeriod, recentPeriods, type Period } from "@/lib/periods";
import { accountLabel } from "@/lib/skr03";
import { setReceiptPaid } from "./actions";
import { PayReceiptDialog } from "./pay-receipt-dialog";
import type { ReceiptListRow } from "./queries";

type StatusFilter = "ALL" | "INBOX" | "CLARIFY" | "OPEN" | "PAID";
/** Noch nicht verbucht: zu prüfen oder Klärungsbedarf */
const unbooked = (r: ReceiptListRow) => r.status === "INBOX" || r.status === "CLARIFY";
const FILTER_PARAM: Record<string, StatusFilter> = { inbox: "INBOX", klaerung: "CLARIFY" };

export function ReceiptsList({ rows, datevConfigured, smallBusiness }: { rows: ReceiptListRow[]; datevConfigured: boolean; smallBusiness: boolean }) {
  const fadeRef = useScrollFade<HTMLDivElement>();
  const [, startTransition] = useTransition();
  const months = useMemo(() => recentPeriods("month", 12), []);
  const quarters = useMemo(() => recentPeriods("quarter", 4), []);
  const [periodKey, setPeriodKey] = useState<string>("ALL");
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<StatusFilter>(FILTER_PARAM[searchParams.get("status") ?? ""] ?? "ALL");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim().toLowerCase());

  const period: Period | null = [...months, ...quarters].find((p) => p.key === periodKey) ?? null;
  const inScope = rows.filter((r) => !period || (unbooked(r) ? true : inPeriod(r.receiptDate, period)));

  const counts = {
    ALL: inScope.length,
    INBOX: inScope.filter((r) => r.status === "INBOX").length,
    CLARIFY: inScope.filter((r) => r.status === "CLARIFY").length,
    OPEN: inScope.filter((r) => !unbooked(r) && !r.paid).length,
    PAID: inScope.filter((r) => !unbooked(r) && r.paid).length,
  };

  const filtered = inScope.filter((r) => {
    if (status === "INBOX" && r.status !== "INBOX") return false;
    if (status === "CLARIFY" && r.status !== "CLARIFY") return false;
    if (status === "OPEN" && (unbooked(r) || r.paid)) return false;
    if (status === "PAID" && (unbooked(r) || !r.paid)) return false;
    if (!q) return true;
    return [r.supplierName, r.receiptNumber, r.account, accountLabel(r.account), r.clarifyNote, formatCurrency(r.gross)].some((v) => v?.toLowerCase().includes(q));
  });

  const booked = filtered.filter((r) => !unbooked(r));
  const sum = (f: (r: ReceiptListRow) => number, list = booked) => list.reduce((s, r) => s + f(r), 0);

  const groups = [
    { id: "inbox", title: "Zu prüfen", tone: "open" as const, icon: Inbox, rows: filtered.filter((r) => r.status === "INBOX"), collapsed: false },
    { id: "clarify", title: "Klärungsbedarf", tone: "open" as const, icon: MessageCircleQuestion, rows: filtered.filter((r) => r.status === "CLARIFY"), collapsed: false },
    { id: "open", title: "Offen", tone: "open" as const, icon: Clock, rows: filtered.filter((r) => !unbooked(r) && !r.paid), collapsed: false },
    { id: "paid", title: "Bezahlt", tone: "paid" as const, icon: CheckCircle2, rows: filtered.filter((r) => !unbooked(r) && r.paid), collapsed: true },
  ].filter((g) => g.rows.length > 0);

  const undoPaid = (r: ReceiptListRow) =>
    startTransition(async () => {
      const res = await setReceiptPaid(r.id, false);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });

  return (
    <div className="space-y-6">
      {/* Kleinunternehmer: keine Vorsteuer, also nur eine Kennzahl */}
      <div className={smallBusiness ? "grid gap-2 sm:max-w-sm" : "grid grid-cols-2 gap-2 sm:gap-6"}>
        <Stat label={smallBusiness ? "Ausgaben" : "Ausgaben netto"} value={formatCurrency(sum((r) => (smallBusiness ? r.gross : r.net)))} sub={period ? period.label : "alle Zeiträume"} />
        {!smallBusiness && <Stat label="Vorsteuer" value={formatCurrency(sum((r) => r.tax))} sub="holst du dir zurück" tone="paid" />}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs filter ref={fadeRef} className="-mx-1 max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 [scrollbar-width:none]" value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
          <TabsList className="h-9">
            {(
              [
                ["ALL", "Alle"],
                ["INBOX", "Zu prüfen"],
                ["CLARIFY", "Klärungsbedarf"],
                ["OPEN", "Offen"],
                ["PAID", "Bezahlt"],
              ] as const
            )
              // „Klärungsbedarf“ nur zeigen, wenn es solche Belege gibt (oder der Filter aktiv ist)
              .filter(([v]) => v !== "CLARIFY" || counts.CLARIFY > 0 || status === "CLARIFY")
              .map(([v, l]) => (
              <TabsTrigger key={v} value={v} className="gap-1.5 px-3 text-xs">
                {l} <span className="num text-muted-foreground">{counts[v]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <InputGroup className="h-9 min-w-52 bg-card max-sm:basis-full sm:max-w-xs sm:flex-1">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Lieferant, Nummer, Kategorie …" aria-label="Belege durchsuchen" />
        </InputGroup>
        <Select value={periodKey} onValueChange={setPeriodKey}>
          <SelectTrigger className="h-9 min-w-0 flex-1 bg-card sm:w-52 sm:flex-none" aria-label="Zeitraum">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            <SelectItem value="ALL">Alle Zeiträume</SelectItem>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Quartale</SelectLabel>
              {quarters.map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Monate</SelectLabel>
              {months.map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {/* Nur wer Daten an eine Kanzlei gibt, braucht das hier: erscheint mit den DATEV-Nummern (§2) */}
        {datevConfigured && (
          <div className="sm:ml-auto">
            <DatevExportDialog art="belege" defaultKind={period?.kind ?? "month"} />
          </div>
        )}
      </div>

      <Card className="gap-0 py-0 shadow-none">
        {filtered.length === 0 ? (
          <Empty className="py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Receipt />
              </EmptyMedia>
              <EmptyTitle>{rows.length ? (status === "INBOX" ? "Eingang leer. Alles geprüft!" : status === "CLARIFY" ? "Nichts mehr zu klären." : status === "OPEN" ? "Nichts offen. Alles bezahlt." : "Hier ist gerade nichts") : "Schuhkarton adé"}</EmptyTitle>
              <EmptyDescription>{rows.length ? (status === "INBOX" || status === "CLARIFY" || status === "OPEN" ? "Gönn dir einen Kaffee." : "Ändere Zeitraum, Status oder Suche, dann taucht wieder etwas auf.") : "Zieh deinen ersten Beleg rein. Lieferant, Datum und Beträge werden automatisch ausgelesen."}</EmptyDescription>
            </EmptyHeader>
            {!rows.length && (
              <EmptyContent>
                <Button variant="outline" asChild>
                  <Link href="/belege/neu">
                    <Upload /> Beleg hochladen
                  </Link>
                </Button>
              </EmptyContent>
            )}
          </Empty>
        ) : (
          groups.map((g) => (
            <ListGroup
              key={`${g.id}-${status}-${!!q}`}
              title={g.title}
              count={g.rows.length}
              sum={formatCurrency(sum((r) => r.gross, g.rows))}
              tone={g.tone}
              icon={g.icon}
              // Ist alles bezahlt, wäre zugeklappt eine leere Seite
              defaultOpen={!g.collapsed || groups.length === 1 || status !== "ALL" || !!q}
            >
              {g.rows.map((r) => (
                <ListRow
                  key={r.id}
                  href={`/belege/${r.id}`}
                  leading={
                    <div className="flex h-12 w-9 items-center justify-center overflow-hidden rounded border bg-white">
                      {r.thumbnail ? <img src={r.thumbnail} alt="" className="h-full w-full object-cover object-top" /> : r.mime === "application/xml" ? <FileCode2 className="size-4 text-muted-foreground" /> : <FileText className="size-4 text-muted-foreground" />}
                    </div>
                  }
                  title={r.supplierName ?? <span className="font-normal text-muted-foreground italic">Unbenannt</span>}
                  subtitle={
                    <span className="flex items-center gap-1.5">
                      {r.einvoice && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-status-paid" title={r.einvoice}>
                          <BadgeCheck className="size-3" aria-hidden /> E-Rechnung
                        </span>
                      )}
                      {r.receiptNumber && <span className="num shrink-0">{r.receiptNumber}</span>}
                      {r.status === "CLARIFY" && r.clarifyNote ? (
                        <span className="md:truncate text-status-open">{r.clarifyNote}</span>
                      ) : (
                        r.account && <span className="md:truncate">{r.receiptNumber || r.einvoice ? "· " : ""}{accountLabel(r.account)}</span>
                      )}
                    </span>
                  }
                  meta={r.receiptDate ? formatDate(r.receiptDate) : "—"}
                  amount={formatCurrency(r.gross)}
                  amountNote={smallBusiness ? undefined : `Vorsteuer ${formatCurrency(r.tax)}`}
                  amountClassName={g.id === "paid" ? "font-semibold text-muted-foreground" : undefined}
                  action={<ReceiptAction row={r} />}
                  menu={
                    // Nur, wo es neben dem Öffnen (ganze Zeile) und der Aktion noch etwas gibt
                    !unbooked(r) && r.paid ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8" aria-label={`Aktionen zu ${r.supplierName ?? "Beleg"}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => undoPaid(r)}>
                            <Clock /> Zahlung zurücknehmen
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <span aria-hidden className="hidden size-8 sm:block" /> // Platz halten, damit die Beträge aller Gruppen untereinander stehen
                    )
                  }
                />
              ))}
            </ListGroup>
          ))
        )}
      </Card>
    </div>
  );
}

/** Die eine passende Aktion je Beleg: Outline, nie gefüllt (DESIGN_PRINCIPLES §1). */
function ReceiptAction({ row }: { row: ReceiptListRow }) {
  if (row.status === "INBOX" || row.status === "CLARIFY")
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href={`/belege/${row.id}`}>{row.status === "CLARIFY" ? "Klären" : "Prüfen"}</Link>
      </Button>
    );
  if (!row.paid)
    return (
      <PayReceiptDialog
        id={row.id}
        supplier={row.supplierName}
        gross={row.gross}
        receiptDate={row.receiptDate}
        trigger={
          <Button variant="outline" size="sm">
            Zahlung erfassen
          </Button>
        }
      />
    );
  return null;
}
