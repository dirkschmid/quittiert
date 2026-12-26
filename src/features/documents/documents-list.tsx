"use client";

import { useScrollFade } from "@/hooks/use-scroll-fade";
import { useDeferredValue, useMemo, useOptimistic, useState, useTransition } from "react";
import { DUNNING_LEVELS } from "@/lib/dunning";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, ChevronDown, CircleDashed, Clock, FileDown, FileText, Landmark, MoreHorizontal, Pencil, Plus, ScrollText, Search, Send, ThumbsDown, ThumbsUp, Trash2, TriangleAlert, Ban, Replace, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge, statusLabel } from "@/components/status-badge";
import { describeDue } from "@/components/list/due";
import { RecordPaymentDialog } from "@/features/payments/payments-card";
import { RejectDialog } from "./reject-dialog";
import { AcceptQuoteDialog } from "./quote-options-ui";
import { ListGroup, type GroupTone } from "@/components/list/list-group";
import { ListRow } from "@/components/list/list-row";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteDraft, setDocumentStatus } from "./actions";
import { groupRows, type GroupId } from "./groups";
import type { DocumentListRow } from "./queries";
import type { DocumentKind, DocumentStatusValue } from "./types";

type Filter = "ALL" | DocumentStatusValue;

const FILTERS: Record<DocumentKind, { value: Filter; label: string }[]> = {
  INVOICE: [
    // Dringendes zuerst: Auf dem Handy ist sonst „Überfällig“ hinter dem Rand
    { value: "ALL", label: "Alle" },
    { value: "OVERDUE", label: "Überfällig" },
    { value: "OPEN", label: "Offen" },
    { value: "PARTIALLY_PAID", label: "Teilbezahlt" },
    { value: "DRAFT", label: "Entwürfe" },
    { value: "PAID", label: "Bezahlt" },
    { value: "CANCELLED", label: "Storniert" },
  ],
  QUOTE: [
    { value: "ALL", label: "Alle" },
    { value: "DRAFT", label: "Entwürfe" },
    { value: "OPEN", label: "Gesendet" },
    { value: "ACCEPTED", label: "Angenommen" },
    { value: "REJECTED", label: "Abgelehnt" },
    { value: "SUPERSEDED", label: "Ersetzt" },
  ],
};

/** Titel, Ton und Anfangszustand der Gruppen. Erledigtes startet eingeklappt, damit oben nur steht, was Aufmerksamkeit braucht. */
type GroupMeta = { title: string; tone: GroupTone; icon: React.ElementType; collapsed?: boolean };
const GROUP_META: Record<DocumentKind, Partial<Record<GroupId, GroupMeta>>> = {
  INVOICE: {
    overdue: { title: "Überfällig", tone: "overdue", icon: TriangleAlert },
    open: { title: "Offen", tone: "open", icon: Clock },
    draft: { title: "Entwürfe", tone: "draft", icon: CircleDashed },
    paid: { title: "Bezahlt", tone: "paid", icon: CheckCircle2, collapsed: true },
    cancelled: { title: "Storniert", tone: "draft", icon: Ban, collapsed: true },
  },
  QUOTE: {
    open: { title: "Gesendet", tone: "open", icon: Send },
    draft: { title: "Entwürfe", tone: "draft", icon: CircleDashed },
    accepted: { title: "Angenommen", tone: "paid", icon: ThumbsUp },
    rejected: { title: "Abgelehnt", tone: "draft", icon: XCircle, collapsed: true },
    superseded: { title: "Durch neue Fassung ersetzt", tone: "draft", icon: Replace, collapsed: true },
  },
};

export function DocumentsList({ kind, rows, exportSlot }: { kind: DocumentKind; rows: DocumentListRow[]; exportSlot?: React.ReactNode }) {
  const fadeRef = useScrollFade<HTMLDivElement>();
  const [filter, setFilter] = useState<Filter>("ALL");
  // Gelöschte Entwürfe sofort ausblenden (DESIGN_PRINCIPLES §4), der Server lädt die Liste danach neu
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  // ?suche=… belegt die Suche vor, z. B. aus dem Kundenfenster („Alle Rechnungen“)
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("suche") ?? "");
  const q = useDeferredValue(query.trim().toLowerCase());
  const isInvoice = kind === "INVOICE";
  const base = isInvoice ? "/rechnungen" : "/angebote";

  // Zähler beziehen sich auf die Suche: „Offen 3“ soll heißen, dass unter den Treffern drei offen sind
  const matched = useMemo(
    () => rows.filter((r) => !removed.has(r.id)).filter((r) => !q || [r.number, r.buyerName, formatCurrency(r.gross)].some((v) => v?.toLowerCase().includes(q))),
    [rows, removed, q],
  );
  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: matched.length };
    for (const r of matched) c[r.effectiveStatus] = (c[r.effectiveStatus] ?? 0) + 1;
    // Überfällig umfasst auch teilbezahlte Rechnungen nach Fälligkeit
    c.OVERDUE = matched.filter((r) => r.overdue).length;
    // „Storniert“ umfasst stornierte Rechnungen und die zugehörigen Stornorechnungen
    c.CANCELLED = matched.filter((r) => r.status === "CANCELLED" || r.type === "CANCELLATION").length;
    c.OPEN = matched.filter((r) => r.type !== "CANCELLATION" && r.effectiveStatus === "OPEN").length;
    return c;
  }, [matched]);

  const filtered = useMemo(() => matched.filter((r) => {
    if (filter === "OVERDUE") {
      if (!r.overdue) return false;
    } else if (filter === "CANCELLED") {
      if (r.status !== "CANCELLED" && r.type !== "CANCELLATION") return false;
    } else if (filter !== "ALL" && (r.effectiveStatus !== filter || r.type === "CANCELLATION")) return false;
    return true;
  }), [matched, filter]);
  // Nach einer Suche (etwa „Alle Rechnungen“ vom Kunden) die Frage „wie viel war das?“ gleich beantworten
  const billed = isInvoice && q ? filtered.filter((r) => r.type === "INVOICE" && r.status !== "DRAFT" && r.status !== "CANCELLED") : [];
  const billedNet = billed.reduce((s, r) => s + r.net, 0);
  const billedGross = billed.reduce((s, r) => s + r.gross, 0);

  const groups = useMemo(() => groupRows(kind, filtered), [kind, filtered]);
  const Icon = isInvoice ? FileText : ScrollText;
  const emptyCopy =
    rows.length === 0
      ? isInvoice
        ? { title: "Deine erste Rechnung ist nur ein paar Klicks entfernt", text: "Kunde wählen, Positionen eintragen, festschreiben. PDF und XRechnung entstehen automatisch." }
        : { title: "Noch kein Angebot unterwegs", text: "Schreib ein Angebot und mach später mit einem Klick eine Rechnung daraus." }
      : q
        ? { title: "Nichts gefunden", text: `Zu „${query.trim()}“ gibt es hier nichts. Probier eine Nummer, einen Kundennamen oder einen Betrag.` }
        : filter === "OPEN" && isInvoice
          ? { title: "Keine offenen Rechnungen", text: "Alles bezahlt. Zeit für eine Pause." }
          : filter === "OVERDUE"
            ? { title: "Nichts überfällig", text: "Deine Kunden zahlen pünktlich. So soll es sein." }
            : filter === "DRAFT"
              ? { title: "Keine Entwürfe", text: "Alles Angefangene ist fertig geworden." }
              : { title: "Hier ist gerade nichts", text: "In diesem Status gibt es kein Dokument. Schau in einen anderen Reiter." };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs filter ref={fadeRef} className="-mx-1 max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 [scrollbar-width:none]" value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList className="h-9">
            {FILTERS[kind].map((f) => (
              <TabsTrigger key={f.value} value={f.value} className="gap-1.5 px-3 text-xs">
                {f.label}
                <span className="num text-muted-foreground">{counts[f.value] ?? 0}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {exportSlot && <div className="order-last">{exportSlot}</div>}
        <InputGroup className="h-9 min-w-52 flex-1 bg-card sm:ml-auto sm:max-w-xs">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nummer, Kunde, Betrag …" aria-label="Liste durchsuchen" />
        </InputGroup>
      </div>

      {billed.length > 0 && (
        <p className="num -mt-2 text-sm text-muted-foreground" aria-live="polite">
          {billed.length} {billed.length === 1 ? "Rechnung" : "Rechnungen"} zusammen{" "}
          <span className="font-semibold text-foreground">{formatCurrency(billedNet)} netto</span> ({formatCurrency(billedGross)} brutto), ohne Entwürfe und Stornos
        </p>
      )}

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        {filtered.length === 0 ? (
          <Empty className="py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon />
              </EmptyMedia>
              <EmptyTitle>{emptyCopy.title}</EmptyTitle>
              <EmptyDescription>{emptyCopy.text}</EmptyDescription>
            </EmptyHeader>
            {rows.length === 0 && (
              <EmptyContent>
                <Button variant="outline" asChild>
                  <Link href={`${base}/neu`}>
                    <Plus /> {isInvoice ? "Erste Rechnung schreiben" : "Erstes Angebot erstellen"}
                  </Link>
                </Button>
              </EmptyContent>
            )}
          </Empty>
        ) : (
          groups.map((g) => {
            const meta = GROUP_META[kind][g.id];
            if (!meta) return null;
            return (
              <ListGroup
                key={`${g.id}-${filter}-${!!q}`}
                title={meta.title}
                count={g.rows.length}
                sum={g.sum !== null ? formatCurrency(g.sum) : undefined}
                tone={meta.tone}
                icon={meta.icon}
                // Steht nur eine Gruppe da, wäre zugeklappt eine leere Seite
                defaultOpen={!meta.collapsed || groups.length === 1 || filter !== "ALL" || !!q}
              >
                {g.rows.map((r) => (
                  <DocumentRow key={r.id} row={r} group={g.id} kind={kind} base={base} icon={Icon} onRemoved={(id) => setRemoved((prev) => new Set(prev).add(id))} />
                ))}
              </ListGroup>
            );
          })
        )}
      </Card>
    </div>
  );
}

/**
 * Eine Dokumentzeile. Was rechts steht, richtet sich nach der Gruppe: überfällig → nächster Mahnschritt, offen → als bezahlt buchen,
 * Entwurf → weiterbearbeiten. Angebote behalten die Status-Auswahl, weil sie mehrere Ausgänge haben.
 */
function DocumentRow({ row: r, group, kind, base, icon, onRemoved }: { row: DocumentListRow; group: GroupId; kind: DocumentKind; base: string; icon: React.ElementType; onRemoved: (id: string) => void }) {
  const isQuote = kind === "QUOTE";
  const href = `${base}/${r.id}`;
  const active = group === "overdue" || group === "open";
  // Angebote mit fälliger Erinnerung: Nachfass-Hinweis statt reiner Gültigkeit
  const follow = isQuote && active && r.followUp.due ? r.followUp : null;
  const due = follow
    ? { text: `${follow.text}, nachfassen`, tone: follow.reason === "expired" ? ("overdue" as const) : ("open" as const) }
    : active
      ? describeDue(r.dueDate, { quote: isQuote })
      : null;
  const cancelled = group === "cancelled";
  const partial = kind === "INVOICE" && active && r.paid > 0;

  const subtitle = (
    <span className="flex items-center gap-x-2 max-md:flex-wrap">
      <span className="md:truncate">{r.buyerName}</span>
      {r.eInvoice && <Landmark className="size-3.5 shrink-0" aria-label="E-Rechnung / Leitweg-ID" />}
      {r.cancelledBy && (
        <span className="num inline-flex shrink-0 items-center gap-1 text-xs">
          <ArrowRight className="size-3" /> storniert durch {r.cancelledBy.number}
        </span>
      )}
      {r.undispatched && <span className="shrink-0 text-xs text-status-open">nicht versendet</span>}
      {r.cancels && <span className="num shrink-0 text-xs">Storno zu {r.cancels}</span>}
      {r.supersededBy && (
        <span className="num inline-flex shrink-0 items-center gap-1 text-xs">
          <ArrowRight className="size-3" /> ersetzt durch {r.supersededBy.number ?? "Entwurf"}
        </span>
      )}
      {r.convertedTo && (
        <span className="num inline-flex shrink-0 items-center gap-1 text-xs">
          <ArrowRight className="size-3" /> {r.convertedTo.number ?? "Rechnungsentwurf"}
        </span>
      )}
    </span>
  );

  return (
    <ListRow
      href={href}
      title={
        r.number ? (
          <>
            {r.number}
            {r.legacy && <span className="ml-2 rounded-md border px-1.5 py-0.5 align-middle text-xs font-normal text-muted-foreground">Altbeleg</span>}
          </>
        ) : (
          <span className="font-normal text-muted-foreground italic">Entwurf</span>
        )
      }
      subtitle={subtitle}
      meta={due?.text ?? (group === "paid" || cancelled ? `vom ${formatDate(r.issueDate)}` : null)}
      metaTone={due?.tone ?? "neutral"}
      status={isQuote || cancelled ? <RowStatus row={r} kind={kind} /> : undefined}
      amount={formatCurrency(partial ? r.open : r.gross)}
      amountNote={partial ? `von ${formatCurrency(r.gross)}` : undefined}
      amountClassName={cn(group === "overdue" && "text-status-overdue", cancelled && "text-muted-foreground line-through", (group === "paid" || group === "rejected" || group === "superseded") && "font-semibold text-muted-foreground")}
      action={<RowAction row={r} group={group} href={href} />}
      menu={<RowActions row={r} base={base} icon={icon} onRemoved={onRemoved} />}
    />
  );
}

/** Die eine passende Aktion je Zeile: Outline, nie gefüllt (DESIGN_PRINCIPLES §1). */
function RowAction({ row, group, href }: { row: DocumentListRow; group: GroupId; href: string }) {
  if (group === "overdue" && row.type === "INVOICE")
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href={href}>{row.nextDunning === 1 ? DUNNING_LEVELS[1].title : row.nextDunning ? DUNNING_LEVELS[row.nextDunning].short : "Mahnwesen"}</Link>
      </Button>
    );
  if (group === "draft")
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href={href}>Weiterbearbeiten</Link>
      </Button>
    );
  if (group === "open" && row.type === "QUOTE" && row.followUp.due)
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href={`${href}?nachfassen=1`}>Nachfassen</Link>
      </Button>
    );
  // Derselbe Dialog wie in der Rechnung: Betrag und Datum stehen drin, gebucht wird erst nach dem Bestätigen
  if (group === "open" && row.type === "INVOICE")
    return (
      <RecordPaymentDialog
        documentId={row.id}
        gross={row.gross}
        paid={row.paid}
        open={row.open}
        issueDate={row.issueDate.slice(0, 10)}
        trigger={
          <Button variant="outline" size="sm">
            Zahlung erfassen
          </Button>
        }
      />
    );
  return null;
}

/**
 * Aktionsmenü je Zeile. Entwürfe lassen sich löschen (nach Rückfrage) – sie haben noch keine Nummer, es entsteht
 * keine Lücke. Versendete Angebote werden nicht gelöscht, sondern als abgelehnt markiert (GoBD).
 */
function RowActions({ row, base, icon: Icon, onRemoved }: { row: DocumentListRow; base: string; icon: React.ElementType; onRemoved: (id: string) => void }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, startTransition] = useTransition();
  const isDraft = row.status === "DRAFT";
  const isQuote = row.type === "QUOTE";
  const what = isQuote ? "Angebots-Entwurf" : "Rechnungsentwurf";

  const remove = () =>
    startTransition(async () => {
      const res = await deleteDraft(row.id);
      if (res.ok) {
        onRemoved(row.id);
        setConfirm(false);
        toast.success(`${what} gelöscht`);
        router.refresh();
      } else toast.error(res.message);
    });
  const reject = () =>
    startTransition(async () => {
      const res = await setDocumentStatus(row.id, "REJECTED");
      if (res.ok) toast.success("Angebot als abgelehnt markiert");
      else toast.error(res.message);
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Aktionen für ${row.number ?? "Entwurf"}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem asChild>
            <Link href={`${base}/${row.id}`}>
              {isDraft ? <Pencil /> : <Icon />} {isDraft ? "Weiterbearbeiten" : "Öffnen"}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href={`/api/dokumente/${row.id}/pdf`}>
              <FileDown /> PDF herunterladen
            </a>
          </DropdownMenuItem>
          {isQuote && (row.status === "OPEN" || row.status === "ACCEPTED") && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={reject} disabled={pending}>
                <ThumbsDown /> Als abgelehnt markieren
              </DropdownMenuItem>
            </>
          )}
          {isDraft && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirm(true)}>
                <Trash2 /> Entwurf löschen
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{what} wirklich löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              {row.buyerName !== "—" ? `Der Entwurf für ${row.buyerName} ` : "Der Entwurf "}
              wird endgültig entfernt. Er hat noch keine Nummer, es entsteht also keine Lücke im Nummernkreis.
              {!isQuote && " Übernommene Zeiteinträge werden wieder als offen geführt."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault(); // Dialog erst nach erfolgreichem Löschen schließen
                remove();
              }}
            >
              {pending && <Spinner />} Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/**
 * Status direkt in der Zeile ändern (DESIGN_PRINCIPLES §3/§4): ein Klick statt Umweg über die Detailseite,
 * die Anzeige springt sofort um (optimistisch) und fällt bei einem Fehler zurück.
 */
function RowStatus({ row, kind }: { row: DocumentListRow; kind: DocumentKind }) {
  const [status, setOptimistic] = useOptimistic(row.effectiveStatus);
  const [, startTransition] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [acceptOpen, setAcceptOpen] = useState(false);
  const badgeKind = row.type === "CANCELLATION" ? "CANCELLATION" : kind;

  const options: { status: DocumentStatusValue; label: string; icon: React.ElementType }[] =
    row.type === "QUOTE"
      ? [
          { status: "ACCEPTED", label: "Angenommen", icon: ThumbsUp },
          { status: "REJECTED", label: "Abgelehnt …", icon: ThumbsDown },
          { status: "OPEN", label: "Gesendet (offen)", icon: Send },
        ]
      : row.type === "INVOICE" && row.open > 0
        ? [{ status: "PAID", label: row.paid > 0 ? "Restbetrag als Zahlung erfassen" : "Zahlung über den ganzen Betrag erfassen", icon: CheckCircle2 }]
        : [];
  // Ersetzte Angebote ändern ihren Status nur über „Verknüpfung lösen“ auf der Detailseite
  const editable = row.status !== "DRAFT" && row.status !== "CANCELLED" && row.status !== "SUPERSEDED" && options.length > 0;
  if (!editable) return <StatusBadge status={status} kind={badgeKind} undispatched={row.undispatched} />;

  const change = (next: DocumentStatusValue) => {
    // Absagen fragen nach dem Grund (Annahmequote)
    if (row.type === "QUOTE" && next === "REJECTED") return setRejectOpen(true);
    // Mit Optionen: fragen, welche der Kunde mit beauftragt hat
    if (row.type === "QUOTE" && next === "ACCEPTED" && row.options.length > 0) return setAcceptOpen(true);
    startTransition(async () => {
      setOptimistic(next);
      const res = await setDocumentStatus(row.id, next);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  };

  return (
    <>
      {row.type === "QUOTE" && <RejectDialog open={rejectOpen} onOpenChange={setRejectOpen} documentId={row.id} number={row.number ?? ""} />}
      {row.type === "QUOTE" && row.options.length > 0 && (
        <AcceptQuoteDialog open={acceptOpen} onOpenChange={setAcceptOpen} documentId={row.id} number={row.number ?? ""} options={row.options} initial={row.acceptedOptions} />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger className="group/status -m-1 inline-flex items-center gap-0.5 rounded-lg p-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" aria-label={`${statusLabel(status, badgeKind)}: Status ändern (${row.number ?? "Entwurf"})`}>
          <StatusBadge status={status} kind={badgeKind} undispatched={row.undispatched} />
          <ChevronDown className="size-3 text-muted-foreground opacity-0 transition-opacity group-hover/status:opacity-100 group-focus-visible/status:opacity-100 group-aria-expanded/status:opacity-100" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          {options.map((o) => (
            <DropdownMenuItem key={o.status} disabled={row.status === o.status} onSelect={() => change(o.status)}>
              <o.icon /> {o.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
