"use client";

import { CrumbName } from "@/components/layout/crumb-name";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BellRing, Repeat, ArrowRightLeft, Ban, Banknote, Check, CheckCircle2, ChevronDown, CircleAlert, Clock, FileCode2, FileDown, FilePen, Lock, Mail, MessageSquareReply, MoreHorizontal, Send, ShieldCheck, ThumbsDown, ThumbsUp, TriangleAlert, Undo2, CopyPlus, Replace, Unlink, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BackButton } from "@/components/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { Disclosure } from "@/components/disclosure";
import { StatusBadge } from "@/components/status-badge";
import { buildRenderModel, servicePeriodLabel } from "@/features/templates/render-model";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";
import { formatCurrency, formatDate, formatDateTimeShort } from "@/lib/format";
import { DEFAULT_RESERVE_PERCENT, invoiceReserve } from "@/lib/tax-reserve";
import { cn } from "@/lib/utils";
import { checkXRechnung, hasBlockingErrors } from "@/lib/xrechnung-check";
import type { ValidationReport } from "@/lib/xrechnung-validator";
import { convertQuoteToInvoice, createCancellation, createCorrectedInvoice, setDispatched, setDocumentStatus } from "./actions";
import { HelpHint } from "@/components/help/help-hint";
import { ChangeLogList } from "@/components/change-log-list";
import type { ChangeLogView } from "@/lib/server/change-log-query";
import { FitPreview } from "./editor/fit-preview";
import { documentExtra, draftToRenderInput, draftToXRechnungInput } from "./mappers";
import type { DocumentDetail, EditorContext } from "./queries";
import type { DocumentStatusValue } from "./types";
import { XRechnungCheckList } from "./xrechnung-check-list";
import { buildEmail } from "./email-text";
import { SendDialog } from "./send-dialog";
import { FollowUpDialog } from "./follow-up-dialog";
import { buildFollowUpEmail } from "./follow-up";
import { usesFirstPerson } from "@/features/conditions/blocks";
import { RejectDialog } from "./reject-dialog";
import { AcceptQuoteDialog, QuoteOptionsCard } from "./quote-options-ui";
import { optionSections } from "./accepted-options";
import { allBilled } from "./billing-progress";
import { ConvertDialog } from "./convert-dialog";
import { PaymentPlanCard } from "./payment-plan-card";
import { ReplaceDialog } from "./revision-dialog";
import { ProjectLinkDialog } from "@/features/projects/project-link-dialog";
import { createQuoteRevision, unlinkQuoteRevision } from "./revision-actions";
import { describeDue } from "@/components/list/due";
import { todayInput } from "@/lib/dates";
import { DUNNING_LEVELS } from "@/lib/dunning";
import { SaveAsRecurringDialog } from "@/features/recurring/save-as-recurring-dialog";
import { DunningCard } from "@/features/dunning/dunning-card";
import { PaymentsCard, RecordPaymentDialog } from "@/features/payments/payments-card";

/** Ergebnis der Strukturprüfung der XRechnung (serverseitig ermittelt) */
export type XmlReport = (ValidationReport & { source: "archive" | "generated" }) | { blocked: string[] } | null;

export function DocumentView({ doc, context, xmlReport = null, changeLog = [] }: { doc: DocumentDetail; context: Pick<EditorContext, "company" | "templates">; xmlReport?: XmlReport; changeLog?: ChangeLogView[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [stornoOpen, setStornoOpen] = useState(false);
  // Nach dem Storno: korrigierte Rechnung als Entwurf anbieten
  const [stornoDone, setStornoDone] = useState<{ id: string; number: string } | null>(null);
  // Angebote: Nachfassen (auch per Link aus dem Dashboard, ?nachfassen=1) und Absage mit Grund
  const searchParams = useSearchParams();
  const [followOpen, setFollowOpen] = useState(() => doc.type === "QUOTE" && doc.status === "OPEN" && searchParams.has("nachfassen"));
  const [rejectOpen, setRejectOpen] = useState(false);
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  // Aus „Neues Abo“ unter Abos: ?abo=1 öffnet den Dialog, auch wenn die Seite schon einmal offen war
  const [recurringOpen, setRecurringOpen] = useState(false);
  const closeRecurring = (open: boolean) => {
    setRecurringOpen(open);
    if (!open && searchParams.has("abo")) router.replace(`/rechnungen/${doc.id}`, { scroll: false });
  };
  const revision = doc.revision;
  const superseded = doc.status === "SUPERSEDED";
  // Entwurf einer neuen Fassung, der noch nicht abgeschlossen ist
  const revisionDraft = revision?.supersededBy?.status === "DRAFT" ? revision.supersededBy : null;
  const isInvoice = doc.type === "INVOICE";
  const isCancellation = doc.type === "CANCELLATION";
  const isCancelled = doc.status === "CANCELLED";
  const invoiceLike = doc.type !== "QUOTE";
  const extra = useMemo(() => documentExtra(doc), [doc]);
  const d = doc.draft;
  const company = context.company;
  const template = context.templates.find((t) => t.id === d.templateId)?.config ?? context.templates.find((t) => t.isDefault)?.config ?? TEMPLATE_DEFAULTS;
  const model = useMemo(() => buildRenderModel(template, company, draftToRenderInput(d, doc.number, extra)), [template, company, d, doc.number, extra]);
  const checks = useMemo(
    () => (invoiceLike ? checkXRechnung(draftToXRechnungInput(d, doc.number, company, doc.snapshot, extra)) : []),
    [d, doc.number, company, doc.snapshot, invoiceLike, extra],
  );
  const xmlBlocked = hasBlockingErrors(checks);
  const checkOpen = checks.filter((c) => !c.ok).length;
  // XRechnung ist nur mit Leitweg-ID Pflicht (Behörden); sonst bleibt der Check ruhig und zu
  const xrechnungRequired = !!doc.draft.leitwegId.trim();
  const convertedInvoice = doc.derived.find((x) => x.type === "INVOICE" && x.status !== "CANCELLED") ?? doc.derived.find((x) => x.type === "INVOICE");
  // Mehrteilige Angebote: Teilrechnungen je Abschnitt; stornierte Rechnungen zählen nicht als abgerechnet
  const partialInvoices = doc.derived.filter((x) => x.type === "INVOICE" && x.status !== "CANCELLED");
  const sectioned = !!d.structure?.parts.some((p) => p.sections.length > 0);
  // Zahlungsplan: Abschläge und Schlussrechnung statt freiem Abrechnen
  const plan = !invoiceLike && !isCancellation ? (d.structure?.paymentPlan ?? null) : null;
  const installments = partialInvoices.filter((x) => x.installmentKind);
  const ordinary = partialInvoices.filter((x) => !x.installmentKind);
  const finalInvoice = installments.find((x) => x.installmentKind === "FINAL");
  const fullyBilled = !invoiceLike && ordinary.length > 0 && allBilled(d.structure, d.items, ordinary, new Set(doc.acceptedOptions));
  const canIssue = !!doc.finalizedAt && !superseded && doc.status !== "REJECTED";
  const issueFinal = () =>
    startTransition(async () => {
      const res = await convertQuoteToInvoice(doc.id, undefined, { final: true });
      if (res.ok && res.data) {
        toast.success(res.message);
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });
  const quoteOptions = invoiceLike ? [] : optionSections(d.structure).map((s) => ({ key: s.key, title: s.title || s.key }));
  // Optionen beauftragen geht, sobald das Angebot verbindlich ist (angenommen oder schon abgerechnet)
  const quoteBinding = !invoiceLike && (doc.status === "ACCEPTED" || partialInvoices.length > 0);
  const report = xmlReport && "issues" in xmlReport ? xmlReport : null;
  const email = useMemo(
    () =>
      buildEmail({
        type: doc.type === "CANCELLATION" ? "CANCELLATION" : doc.type === "QUOTE" ? "QUOTE" : "INVOICE",
        number: doc.number ?? "",
        salutation: model.salutation,
        subject: d.subject,
        gross: doc.gross,
        open: doc.open,
        dueDate: d.dueDate || null,
        validUntil: d.validUntil || null,
        iban: doc.snapshot.sellerIban ?? company?.iban ?? null,
        sourceNumber: doc.source?.number ?? null,
        // ZUGFeRD-PDF ist schon die E-Rechnung; die XRechnung zusätzlich nur für Behörden (Leitweg-ID), sonst droht doppelte Erfassung
        withXml: invoiceLike && !xmlBlocked && (!doc.archive.zugferd || xrechnungRequired),
        zugferd: doc.archive.zugferd,
        senderName: company?.ownerName || company?.companyName || "",
        companyName: company?.companyName ?? "",
        language: d.language,
        informal: d.addressForm === "DU",
        firstPerson: usesFirstPerson(company?.legalForm),
      }),
    [doc, d, model.salutation, company, invoiceLike, xmlBlocked, xrechnungRequired],
  );

  const followUpEmail = useMemo(
    () =>
      buildFollowUpEmail({
        number: doc.number ?? "",
        subject: d.subject,
        salutation: model.salutation,
        issueDate: d.issueDate,
        validUntil: d.validUntil || null,
        gross: doc.gross,
        senderName: company?.ownerName || company?.companyName || "",
        companyName: company?.companyName ?? "",
        language: d.language,
        informal: d.addressForm === "DU",
        firstPerson: usesFirstPerson(company?.legalForm),
      }),
    [doc.number, doc.gross, d.subject, d.issueDate, d.validUntil, d.language, d.addressForm, model.salutation, company],
  );
  const closeFollowUp = (open: boolean) => {
    setFollowOpen(open);
    // Deep-Link-Parameter entfernen, damit ein Neuladen den Dialog nicht wieder öffnet
    if (!open && searchParams.has("nachfassen")) router.replace(`/angebote/${doc.id}`, { scroll: false });
  };

  const changeStatus = (status: DocumentStatusValue) => {
    if (!invoiceLike && status === "REJECTED") return setRejectOpen(true);
    // Angebot mit Optionen: beim Annehmen fragen, welche der Kunde mit beauftragt hat
    if (!invoiceLike && status === "ACCEPTED" && quoteOptions.length > 0) return setAcceptOpen(true);
    startTransition(async () => {
      const res = await setDocumentStatus(doc.id, status);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  };

  const markSent = () =>
    startTransition(async () => {
      const res = await setDispatched(doc.id, todayInput());
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });

  const cancel = () =>
    startTransition(async () => {
      const res = await createCancellation(doc.id);
      if (res.ok && res.data) {
        toast.success(res.message);
        setStornoOpen(false);
        setStornoDone(res.data);
        router.refresh();
      } else toast.error(res.message);
    });

  const correctedInvoice = doc.reissued;
  const correct = () =>
    startTransition(async () => {
      const res = await createCorrectedInvoice(doc.id);
      if (res.ok && res.data) {
        // Droht eine doppelte Abrechnung, bleibt der Hinweis über den Seitenwechsel hinweg länger stehen
        if (res.data.warn) toast.warning(res.message, { duration: 20_000 });
        else toast.success(res.message, { description: "Ändere, was falsch war, und schreib sie dann neu fest." });
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });

  const convert = () =>
    startTransition(async () => {
      const res = await convertQuoteToInvoice(doc.id);
      if (res.ok && res.data) {
        toast.success(res.message);
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });

  // Neue Fassung: Kopie als Entwurf, oder den vorhandenen Entwurf öffnen
  const createRevision = () =>
    startTransition(async () => {
      const res = await createQuoteRevision(doc.id);
      if (res.ok && res.data) {
        toast.success(res.message, { description: "Pass an, was sich geändert hat. Beim Festschreiben gilt dieses Angebot als ersetzt." });
        router.push(`/angebote/${res.data.id}`);
      } else toast.error(res.message);
    });

  const unlink = () =>
    startTransition(async () => {
      const res = await unlinkQuoteRevision(doc.id);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });

  const reservePercent = company?.taxReservePercent ?? DEFAULT_RESERVE_PERCENT;
  const reserve = isInvoice ? { percent: reservePercent, ...invoiceReserve(doc.net, doc.gross, doc.paid, reservePercent) } : null;
  // Nur Angebote: Der Status einer Rechnung folgt den Zahlungen und dem Fälligkeitsdatum
  const statusActions: { status: DocumentStatusValue; label: string; icon: React.ElementType }[] = [
    { status: "ACCEPTED", label: "Angenommen", icon: ThumbsUp },
    { status: "REJECTED", label: "Abgelehnt …", icon: ThumbsDown },
    { status: "OPEN", label: "Gesendet (offen)", icon: Send },
  ];
  // Von Hand auf überfällig gestellt, obwohl die Frist noch läuft: zurückstellen können
  const resetOverdue = isInvoice && doc.status === "OVERDUE" && doc.payments.length === 0 && (!d.dueDate || d.dueDate >= todayInput());
  const due = d.dueDate ? describeDue(d.dueDate) : null;
  const dueText = !due ? null : doc.open <= 0 ? `Fällig am ${formatDate(d.dueDate)}` : `Fällig am ${formatDate(d.dueDate)}, ${due.days < 0 ? `seit ${-due.days} ${due.days === -1 ? "Tag" : "Tagen"}` : due.days === 0 ? "heute" : `in ${due.days} ${due.days === 1 ? "Tag" : "Tagen"}`}`;
  const showPayments = isInvoice && (!isCancelled || doc.payments.length > 0);
  // Abschläge und Schlussrechnungen gehören zu einem Angebot, sie wiederholen sich nicht
  const canRecur = isInvoice && !isCancelled && !doc.legacy && !doc.installment && !!d.customerId && (company?.usesRecurring !== false || searchParams.has("abo"));
  const followUp = doc.followUp.state;

  const timeline = [
    doc.finalizedAt && { at: doc.finalizedAt, label: "Festgeschrieben", icon: Lock },
    doc.archive.at && { at: doc.archive.at, label: `Archiviert (${doc.archive.zugferd ? "PDF mit E-Rechnung" : "PDF"}${doc.archive.xmlSha256 ? " + XRechnung" : ""})`, icon: ShieldCheck },
    doc.dispatchedAt && !doc.legacy && { at: doc.dispatchedAt, label: "Versendet", icon: Send },
    doc.followUp.at && { at: doc.followUp.at, label: `Nachgefasst${doc.followUp.count > 1 ? ` (${doc.followUp.count}×)` : ""}`, icon: MessageSquareReply },
    doc.acceptedAt && {
      at: doc.acceptedAt,
      label: doc.status === "REJECTED" ? `Abgelehnt${doc.rejection ? `: ${doc.rejection.label}` : ""}` : "Angenommen",
      icon: doc.status === "REJECTED" ? ThumbsDown : ThumbsUp,
    },
    ...doc.payments.map((p, i) => ({
      at: p.paymentDate,
      label: `${i === doc.payments.length - 1 && doc.open <= 0 ? "Zahlung (vollständig)" : "Teilzahlung"} ${formatCurrency(p.amount)}`,
      icon: Banknote,
    })),
    ...doc.dunning.map((n) => ({ at: n.createdAt, label: `${DUNNING_LEVELS[n.level].title.split(" –")[0]} erstellt`, icon: BellRing })),
  ]
    .filter((x) => !!x)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()) as { at: string; label: string; icon: React.ElementType }[];

  const base = invoiceLike ? "/rechnungen" : "/angebote";

  return (
    <div className="space-y-6 max-md:pb-16">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton href={base} label={base === "/angebote" ? "Zurück zu den Angeboten" : "Zurück zu den Rechnungen"} />
        <div className="mr-auto min-w-0 flex-1 basis-72">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {/* Handy: Dokumentart klein darüber, die Nummer ganz und gut lesbar */}
            {doc.number && <CrumbName label={doc.number} />}
            <h1 className="font-heading text-2xl font-medium tracking-[-0.035em]">
              <span className="max-md:block max-md:text-sm max-md:font-medium max-md:tracking-normal max-md:text-muted-foreground">{isCancellation ? "Stornorechnung" : isInvoice ? "Rechnung" : "Angebot"}</span>{" "}
              <span className="num max-md:break-all md:inline-block">{doc.number}</span>
            </h1>
            <StatusBadge status={doc.effectiveStatus} kind={doc.type} undispatched={doc.undispatched} />
            {/* Teilbezahlt bleibt der Status, überfällig kann sie trotzdem sein: beides zeigen, nicht erst in der Mahnkarte */}
            {doc.overdue && doc.effectiveStatus === "PARTIALLY_PAID" && <StatusBadge status="OVERDUE" kind={doc.type} />}
            {doc.legacy && (
              <span className="inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground" title="Vor der App von Hand erstellt. Das Original-PDF ist archiviert, die Vorschau ist eine Nachbildung.">
                Altbeleg
              </span>
            )}
            {doc.createdVia && (
              <span className="inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground" title="Der Entwurf kam über den KI-Zugang (Einstellungen › KI-Assistenten).">
                von {doc.createdVia} angelegt
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground md:truncate">
            {d.customerId ? (
              <Link href={`/kunden/${d.customerId}`} className="font-medium text-foreground underline-offset-2 hover:underline">
                {d.buyer.name}
              </Link>
            ) : (
              d.buyer.name
            )}
            {!showPayments && (
              <>
                {" "}· <span className="num">{formatCurrency(doc.gross)}</span> brutto
              </>
            )}
          </p>
        </div>

        {/* Handy: feste Leiste über der Tab-Leiste, Hauptaktion breit, Nebenaktionen kompakt */}
        <div className="flex items-center gap-2 md:shrink-0 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:border-t max-md:bg-background/95 max-md:px-3 max-md:py-2 max-md:backdrop-blur max-md:[&>*:not([data-primary])]:shrink-0">
        {/* Aktionen (DESIGN_PRINCIPLES §1/§3): leise Aktionen links, die eine Hauptaktion rechts, Seltenes im Menü */}
        {!invoiceLike && !superseded && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={pending} className="max-md:px-2.5">
                Status <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Status ändern</DropdownMenuLabel>
              {statusActions.map((a) => (
                <DropdownMenuItem key={a.status} onSelect={() => changeStatus(a.status)} disabled={doc.status === a.status}>
                  <a.icon /> {a.label}
                  {doc.status === a.status && <Check className="ml-auto" />}
                </DropdownMenuItem>
              ))}
              {doc.status === "OPEN" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setFollowOpen(true)}>
                    <MessageSquareReply /> Nachfassen …
                  </DropdownMenuItem>
                </>
              )}
              {revision && (revision.replaceable || revisionDraft) && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground">Überarbeiten</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={createRevision}>
                    <CopyPlus /> {revisionDraft ? "Entwurf der neuen Fassung öffnen" : "Neue Fassung anlegen"}
                  </DropdownMenuItem>
                  {revision.replaceable && (
                    <DropdownMenuItem onSelect={() => setReplaceOpen(true)}>
                      <Replace /> Ersetzt durch …
                    </DropdownMenuItem>
                  )}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <SendDialog
          documentId={doc.id}
          number={doc.number ?? "Dokument"}
          recipient={d.buyer.email}
          email={email}
          dispatchedAt={doc.dispatchedAt}
          xml={invoiceLike ? { ready: !xmlBlocked, errors: report?.errors ?? 0, zugferd: doc.archive.zugferd, inPackage: !doc.archive.zugferd || xrechnungRequired } : null}
          trigger={
            <Button variant={doc.undispatched ? "default" : "outline"} className="max-md:px-3">
              <Mail /> Versenden
            </Button>
          }
        />

        {isInvoice && !isCancelled && doc.open > 0 && (
          <RecordPaymentDialog
            documentId={doc.id}
            gross={doc.gross}
            paid={doc.paid}
            open={doc.open}
            issueDate={d.issueDate}
            trigger={
              <Button data-primary variant={doc.undispatched ? "outline" : "default"} className="max-md:min-w-0 max-md:flex-1">
                <Banknote /> <span className="truncate">Zahlung erfassen</span>
              </Button>
            }
          />
        )}
        {(plan || (installments.length > 0 && !sectioned)) && canIssue && (
          <Button asChild data-primary variant={installments.length || doc.undispatched ? "outline" : "default"} className="max-md:min-w-0 max-md:flex-1">
            {finalInvoice ? (
              <Link href={`/rechnungen/${finalInvoice.id}`}>
                <ArrowRightLeft /> <span className="truncate">Zur Schlussrechnung</span>
              </Link>
            ) : (
              <a href={plan ? "#zahlungsplan" : "#abschlaege"}>
                <ArrowRightLeft /> <span className="truncate">Abrechnen</span>
              </a>
            )}
          </Button>
        )}
        {!plan && !isInvoice && !isCancellation && !superseded && sectioned && d.structure && (
          <ConvertDialog
            quoteId={doc.id}
            structure={d.structure}
            items={d.items}
            invoices={partialInvoices}
            acceptedOptions={doc.acceptedOptions}
            trigger={
              <Button data-primary variant={partialInvoices.length || doc.undispatched ? "outline" : "default"} className="max-md:min-w-0 max-md:flex-1">
                <ArrowRightLeft /> <span className="truncate">Abrechnen</span>
              </Button>
            }
          />
        )}
        {superseded && revision?.supersededBy && (
          <Button asChild data-primary className="max-md:min-w-0 max-md:flex-1">
            <Link href={`/angebote/${revision.supersededBy.id}`}>
              <Replace /> Zur neuen Fassung <span className="num max-md:hidden">{revision.supersededBy.number}</span>
            </Link>
          </Button>
        )}
        {!plan &&
          installments.length === 0 &&
          !isInvoice &&
          !isCancellation &&
          !superseded &&
          !sectioned &&
          (convertedInvoice ? (
            <Button variant="outline" asChild data-primary className="max-md:min-w-0 max-md:flex-1">
              <Link href={`/rechnungen/${convertedInvoice.id}`}>
                <ArrowRightLeft /> Zur Rechnung <span className="num max-md:hidden">{convertedInvoice.number ?? "(Entwurf)"}</span>
              </Link>
            </Button>
          ) : (
            <Button onClick={convert} disabled={pending} data-primary variant={doc.undispatched ? "outline" : "default"} className="max-md:min-w-0 max-md:flex-1">
              {pending ? <Spinner /> : <ArrowRightLeft />} <span className="truncate">Abrechnen</span>
            </Button>
          ))}

        {invoiceLike && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="max-md:ml-auto" aria-label="Weitere Aktionen" title="Weitere Aktionen">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem asChild>
                <a href={`/api/dokumente/${doc.id}/pdf`}>
                  <FileDown /> {doc.archive.zugferd ? "PDF herunterladen (ZUGFeRD)" : "PDF herunterladen"}
                </a>
              </DropdownMenuItem>
              {xmlBlocked ? (
                <DropdownMenuItem disabled>
                  <FileCode2 /> XRechnung noch nicht bereit
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem asChild>
                  <a href={`/api/dokumente/${doc.id}/xrechnung`}>
                    <FileCode2 /> XRechnung herunterladen (XML)
                  </a>
                </DropdownMenuItem>
              )}
              {xmlBlocked && <p className="px-2 pb-1.5 text-xs text-muted-foreground">Im E-Rechnung-Check steht, was noch fehlt.</p>}
              {(canRecur || resetOverdue) && <DropdownMenuSeparator />}
              {canRecur && (
                <DropdownMenuItem onSelect={() => setRecurringOpen(true)}>
                  <Repeat /> Als Abo speichern
                </DropdownMenuItem>
              )}
              {resetOverdue && (
                <DropdownMenuItem onSelect={() => changeStatus("OPEN")} disabled={pending}>
                  <Clock /> Als offen markieren
                </DropdownMenuItem>
              )}
              {isInvoice && !isCancelled && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setStornoOpen(true)} disabled={pending}>
                    <Undo2 /> Stornorechnung erstellen …
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        </div>
      </div>

      <AlertDialog open={!!stornoDone} onOpenChange={(o) => !o && setStornoDone(null)}>
        <AlertDialogContent className="data-[size=default]:sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Storno {stornoDone?.number} erstellt</AlertDialogTitle>
            <AlertDialogDescription>
              Die Rechnung {doc.number} ist damit ausgeglichen. Leg jetzt eine korrigierte Rechnung als Entwurf an: Kunde, Texte und alle Positionen sind schon drin, du änderst nur, was falsch war.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" onClick={() => stornoDone && router.push(`/rechnungen/${stornoDone.id}`)}>
                <ArrowRight /> Zur Stornorechnung
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                correct();
              }}
              disabled={pending}
            >
              {pending ? <Spinner /> : <FilePen />} Korrigierte Rechnung als Entwurf anlegen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={stornoOpen} onOpenChange={setStornoOpen}>
        <AlertDialogContent>
          <AlertDialogHeader className="place-items-start text-left">
            <AlertDialogTitle className="flex items-center gap-1">
              Rechnung {doc.number} stornieren? <HelpHint id="storno" />
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm text-pretty">
                <p>Eine festgeschriebene Rechnung lässt sich nicht ändern oder löschen. Stattdessen entsteht eine Stornorechnung, die sie vollständig ausgleicht:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    Stornobetrag <span className="num font-medium text-foreground">{formatCurrency(-doc.gross)}</span>, zusammen ergibt das 0,00 €
                  </li>
                  <li>Diese Rechnung wird als „Storniert“ markiert</li>
                  <li>Abgerechnete Zeiten sind danach wieder frei. Eine korrigierte Rechnung übernimmt sie wieder</li>
                </ul>
                {doc.paid > 0 && (
                  <p className="rounded-lg bg-status-open-bg px-3 py-2 text-status-open">
                    Es sind schon <span className="num font-medium">{formatCurrency(doc.paid)}</span> eingegangen. Diesen Betrag musst du erstatten oder verrechnen.
                  </p>
                )}
                <p>Das Storno bleibt bestehen, so ist es vorgesehen. Gleich danach kannst du eine korrigierte Rechnung als Entwurf anlegen, mit allen Positionen.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={cancel}>
              <Ban /> Stornorechnung erstellen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {canRecur && (recurringOpen || searchParams.has("abo")) && <SaveAsRecurringDialog open onOpenChange={closeRecurring} draft={d} customerName={d.buyer.name} />}

      <ProjectLinkDialog open={projectOpen} onOpenChange={setProjectOpen} documentId={doc.id} isQuote={!invoiceLike} current={doc.project?.id ?? null} projects={doc.customerProjects} />

      {!invoiceLike && (
        <>
          <FollowUpDialog open={followOpen} onOpenChange={closeFollowUp} documentId={doc.id} recipient={d.buyer.email} email={followUpEmail} last={{ at: doc.followUp.at, count: doc.followUp.count }} />
          <RejectDialog open={rejectOpen} onOpenChange={setRejectOpen} documentId={doc.id} number={doc.number ?? ""} />
          {quoteOptions.length > 0 && <AcceptQuoteDialog open={acceptOpen} onOpenChange={setAcceptOpen} documentId={doc.id} number={doc.number ?? ""} options={quoteOptions} initial={doc.acceptedOptions} />}
          {revision?.replaceable && (
            <ReplaceDialog open={replaceOpen} onOpenChange={setReplaceOpen} documentId={doc.id} number={doc.number ?? ""} candidates={revision.candidates} onCreateRevision={createRevision} />
          )}
        </>
      )}

      {doc.undispatched && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-info/20 bg-info-bg px-4 py-3 text-sm sm:px-6">
          <Send className="size-4 shrink-0 text-info" aria-hidden />
          <p className="min-w-0 flex-1 basis-56">Noch nicht als versendet markiert. {isInvoice ? "Die Rechnung" : "Das Angebot"} verschickst du über dein Mailprogramm.</p>
          <Button size="sm" variant="outline" className="bg-background" onClick={markSent} disabled={pending}>
            {pending ? <Spinner /> : <Check />} Als versendet markieren
          </Button>
        </div>
      )}

      {superseded && revision?.supersededBy && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 px-4 py-3 text-sm sm:px-6">
          <Replace className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1 basis-64">
            Ersetzt durch{" "}
            <Link href={`/angebote/${revision.supersededBy.id}`} className="num font-medium underline-offset-2 hover:underline">
              {revision.supersededBy.number}
            </Link>{" "}
            vom <span className="num">{formatDate(revision.supersededBy.issueDate)}</span>. Diese Fassung bleibt erhalten, zählt aber nicht in deine Annahmequote.
          </p>
          <Button variant="outline" size="sm" onClick={unlink} disabled={pending}>
            {pending ? <Spinner /> : <Unlink />} Verknüpfung lösen
          </Button>
        </div>
      )}

      {revisionDraft && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-info/20 bg-info-bg px-4 py-3 text-sm sm:px-6">
          <CopyPlus className="size-4 shrink-0 text-info" aria-hidden />
          <p className="min-w-0 flex-1 basis-64">Eine neue Fassung liegt als Entwurf bereit. Sobald du sie abschließt, gilt dieses Angebot als ersetzt.</p>
          <Button size="sm" variant="outline" className="bg-background" asChild>
            <Link href={`/angebote/${revisionDraft.id}`}>
              <FilePen /> Entwurf öffnen
            </Link>
          </Button>
        </div>
      )}

      {revision?.supersedes && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <CopyPlus className="size-4 shrink-0" aria-hidden />
          Neue Fassung von
          <Link href={`/angebote/${revision.supersedes.id}`} className="num font-medium text-foreground underline-offset-2 hover:underline">
            {revision.supersedes.number}
          </Link>
          vom <span className="num">{formatDate(revision.supersedes.issueDate)}</span>
        </p>
      )}

      {followUp.due && (
        <div className={cn("flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm sm:px-6", followUp.reason === "expired" ? "border-status-open/30 bg-status-open-bg" : "border-info/20 bg-info-bg")}>
          <MessageSquareReply className={cn("size-4 shrink-0", followUp.reason === "expired" ? "text-status-open" : "text-info")} aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium">Das Angebot {followUp.reason === "expired" ? `ist ${followUp.text}` : followUp.reason === "silent" ? `wurde ${followUp.text}` : followUp.text}.</span>{" "}
            {followUp.reason === "expired"
              ? "Frag nach, ob noch Interesse besteht, oder markiere es als abgelehnt."
              : followUp.reason === "silent"
                ? "Noch keine Antwort. Eine kurze Nachfrage hilft oft."
                : "Ein guter Moment für eine kurze Nachfrage."}
          </p>
          <Button size="sm" variant="outline" className="bg-background" onClick={() => setFollowOpen(true)}>
            <MessageSquareReply /> Nachfassen
          </Button>
        </div>
      )}

      {doc.status === "REJECTED" && doc.rejection && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border bg-muted/40 px-4 py-3 text-sm sm:px-6">
          <ThumbsDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="font-medium">Abgelehnt: {doc.rejection.label}</span>
          {doc.rejection.note && <span className="text-muted-foreground">· {doc.rejection.note}</span>}
        </p>
      )}

      {(isCancelled || isCancellation) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 px-6 py-3.5 text-sm">
          <Undo2 className="size-4 shrink-0 text-muted-foreground" />
          {isCancelled ? (
            <p className="min-w-0 flex-1">
              Diese Rechnung wurde storniert
              {doc.cancelledBy && (
                <>
                  {" "}durch{" "}
                  <Link href={`/rechnungen/${doc.cancelledBy.id}`} className="num font-medium underline-offset-2 hover:underline">
                    {doc.cancelledBy.number}
                  </Link>
                </>
              )}
              . Umsatz und Umsatzsteuer werden mit der Stornorechnung verrechnet (Saldo 0,00 €).
              {doc.paid > 0 && <> Bereits gezahlt: <span className="num font-medium">{formatCurrency(doc.paid)}</span>, Erstattung prüfen.</>}
            </p>
          ) : (
            <p>
              Stornorechnung zu{" "}
              {doc.source ? (
                <Link href={`/rechnungen/${doc.source.id}`} className="num font-medium underline-offset-2 hover:underline">
                  {doc.source.number}
                </Link>
              ) : (
                "einer Rechnung"
              )}
              {doc.source && <> vom <span className="num">{formatDate(doc.source.issueDate)}</span></>} · XRechnung Typ 384 (Rechnungskorrektur)
            </p>
          )}
          {isCancelled && isInvoice && (
            <div className="ml-auto shrink-0">
              {correctedInvoice ? (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/rechnungen/${correctedInvoice.id}`}>
                    <FilePen /> {correctedInvoice.number ? `Korrigiert: ${correctedInvoice.number}` : "Korrigierter Entwurf"}
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={correct} disabled={pending}>
                  {pending ? <Spinner /> : <FilePen />} Korrigierte Rechnung anlegen
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Das Geld zuerst: am großen Bildschirm rechts oben, darunter über dem Dokument statt unter dem ganzen Blatt */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:grid-rows-[auto_1fr]">
        {showPayments && (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 md:max-xl:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))] xl:col-start-2 xl:row-start-1">
            <PaymentsCard
              readOnly={isCancelled}
              gross={doc.gross}
              paid={doc.paid}
              open={doc.open}
              overpaid={doc.overpaid}
              overdue={doc.overdue}
              payments={doc.payments}
              due={dueText}
            />
          {isInvoice && !isCancelled && doc.number && (
            <DunningCard
              documentId={doc.id}
              invoiceNumber={doc.number}
              invoiceDate={d.issueDate}
              originalDueDate={d.dueDate || null}
              gross={doc.gross}
              paid={doc.paid}
              overdue={doc.overdue}
              notices={doc.dunning}
              settings={{ feeLevel2: company?.dunningFeeLevel2 ?? 5, feeLevel3: company?.dunningFeeLevel3 ?? 5, days: company?.dunningDays ?? 7 }}
              mail={{ salutation: model.salutation, iban: doc.snapshot.sellerIban ?? company?.iban ?? null, senderName: company?.ownerName || company?.companyName || "", companyName: company?.companyName ?? "", firstPerson: usesFirstPerson(company?.legalForm), informal: d.addressForm === "DU" }}
            />
          )}
          </div>
        )}
        <div className="min-w-0 max-md:hidden xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <div className="mx-auto max-w-[794px]">
            {doc.legacy ? (
              // Altbeleg: das archivierte Original, nicht eine Nachbildung aus den gespeicherten Daten
              <iframe src={`/api/dokumente/${doc.id}/pdf?inline`} title={`Original ${doc.number}`} className="aspect-[210/297] w-full rounded-md border bg-white" />
            ) : (
              <FitPreview template={template} model={model} label={`${model.title} ${doc.number}`} />
            )}
          </div>
        </div>

        <aside className={cn("space-y-6 xl:col-start-2", !showPayments && "xl:row-span-2 xl:row-start-1")}>
          {/* Handy: Das A4-Blatt wäre unlesbar klein; die PDF öffnet groß (vom Homescreen in der Datei-Ansicht) */}
          <Card className="shadow-none md:hidden">
            <CardContent className="flex items-center gap-3">
              <FileDown className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <p className="min-w-0 flex-1 text-sm">
                <span className="block font-medium">{model.title} als PDF</span>
                <span className="text-muted-foreground">So, wie dein Kunde es bekommt</span>
              </p>
              <Button variant="outline" asChild>
                <a href={`/api/dokumente/${doc.id}/pdf?inline`} target="_blank" rel="noreferrer">
                  PDF ansehen
                </a>
              </Button>
            </CardContent>
          </Card>
          {changeLog.length > 0 && <ChangeLogList entries={changeLog} title={invoiceLike ? "Protokoll der Zahlungen" : "Protokoll"} />}
          <Card className="gap-4 shadow-none">
            <CardHeader>
              <CardTitle>Übersicht</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {/* Am großen Bildschirm steht das im Dokument daneben */}
              <div className="space-y-2.5 md:hidden">
                {d.buyer.customerNumber && <Row label="Kundennr." value={d.buyer.customerNumber} num />}
                <Row label={isInvoice ? "Rechnungsdatum" : "Datum"} value={formatDate(d.issueDate)} num />
                {invoiceLike && d.serviceDateStart && <Row label="Leistung" value={servicePeriodLabel(d.serviceDateStart, d.serviceDateEnd)} num />}
                {isInvoice && !showPayments && d.dueDate && <Row label="Fällig am" value={formatDate(d.dueDate)} num />}
              </div>
              {!isInvoice && d.validUntil && <Row label="Gültig bis" value={formatDate(d.validUntil)} num />}
              <div className={cn(!isInvoice && d.validUntil ? "border-t pt-2.5" : "max-md:border-t max-md:pt-2.5")}>
                <Row label="Netto" value={formatCurrency(model.calc.net)} num />
                <Row label="USt." value={formatCurrency(model.calc.tax)} num />
                <Row label="Brutto" value={formatCurrency(model.calc.gross)} num strong />
              </div>
              {isInvoice && !isCancelled && doc.finalizedAt && reserve && reserve.percent > 0 && (
                <div className="space-y-2.5 border-t pt-2.5">
                  <Row label={`Steuer-Rücklage ${reserve.percent.toLocaleString("de-DE")} %`} value={formatCurrency(reserve.total)} num />
                  {reserve.due < reserve.total && <Row label="davon jetzt fällig" value={formatCurrency(reserve.due)} num />}
                </div>
              )}
              {/* Projekt: an festgeschriebenen Angeboten und Rechnungen änderbar, im Entwurf steht es im Editor */}
              {!isCancellation && d.customerId && doc.status !== "DRAFT" && (doc.project || doc.customerProjects.length > 0 || !invoiceLike) && (
                <div className="flex items-center gap-2 border-t pt-2.5">
                  <span className="text-muted-foreground">Projekt</span>
                  <span className="min-w-0 flex-1 truncate text-right">
                    {doc.project ? (
                      <Link className="font-medium hover:underline" href={`/projekte/${doc.project.id}`}>
                        {doc.project.name}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">keins</span>
                    )}
                  </span>
                  <Button variant="outline" size="sm" className="h-7" onClick={() => setProjectOpen(true)}>
                    {doc.project ? "Ändern" : "Zuordnen"}
                  </Button>
                </div>
              )}
              {(doc.source || doc.corrects || doc.derived.length > 0) && (
                <div className="space-y-1 border-t pt-2.5">
                  {doc.source && doc.source.id !== doc.corrects?.id && (
                    <p className="text-muted-foreground">
                      {isCancellation ? "Storno zu Rechnung" : "Aus Angebot"}{" "}
                      <Link className="num font-medium text-foreground hover:underline" href={`${doc.source.type === "QUOTE" ? "/angebote" : "/rechnungen"}/${doc.source.id}`}>
                        {doc.source.number}
                      </Link>
                    </p>
                  )}
                  {doc.corrects && (
                    <p className="text-muted-foreground">
                      Korrektur zu Rechnung{" "}
                      <Link className="num font-medium text-foreground hover:underline" href={`/rechnungen/${doc.corrects.id}`}>
                        {doc.corrects.number}
                      </Link>
                    </p>
                  )}
                  {doc.derived.map((x) => (
                    <p key={x.id} className="text-muted-foreground">
                      → {x.type === "CANCELLATION" ? "Stornorechnung" : "Rechnung"}{" "}
                      <Link className="num font-medium text-foreground hover:underline" href={`/rechnungen/${x.id}`}>
                        {x.number ?? "Entwurf"}
                      </Link>
                      {x.type === "INVOICE" && x.status === "CANCELLED" && " (storniert)"}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {isInvoice && (
            <Disclosure
              title="E-Rechnung-Check"
              icon={FileCode2}
              forceOpen={xmlBlocked && xrechnungRequired}
              summary={
                !xrechnungRequired && checkOpen > 0 ? (
                  <span className="text-muted-foreground">{xmlBlocked ? "sonst normale PDF" : `${checkOpen} ${checkOpen === 1 ? "Hinweis" : "Hinweise"}`}</span>
                ) : checkOpen > 0 ? (
                  <span className="text-status-open">{checkOpen} {checkOpen === 1 ? "Hinweis" : "Hinweise"}</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-status-paid">
                    <CheckCircle2 className="size-3.5" /> bereit · {checks.length}/{checks.length}
                  </span>
                )
              }
              className="[&>button]:px-6 [&>button]:py-4 [&>div]:px-6 [&>div]:pb-6"
            >
              <XRechnungCheckList results={checks} optional={!xrechnungRequired} />
              {report && <XmlValidation report={report} />}
            </Disclosure>
          )}

          {!invoiceLike && (plan || installments.length > 0 || (canIssue && !fullyBilled)) && (
            <PaymentPlanCard
              quoteId={doc.id}
              plan={plan}
              quoteNet={doc.net}
              billedNet={partialInvoices.reduce((s, x) => s + (x.installmentKind === "FINAL" ? 0 : x.net), 0)}
              installments={installments}
              canIssue={canIssue && !fullyBilled}
              finalAction={
                sectioned && d.structure ? (
                  <ConvertDialog
                    quoteId={doc.id}
                    structure={d.structure}
                    items={d.items}
                    invoices={partialInvoices}
                    acceptedOptions={doc.acceptedOptions}
                    final
                    trigger={
                      <Button size="sm" variant="outline">
                        <ArrowRightLeft /> Schlussrechnung stellen
                      </Button>
                    }
                  />
                ) : (
                  <Button size="sm" variant="outline" onClick={issueFinal} disabled={pending}>
                    {pending ? <Spinner /> : <ArrowRightLeft />} Schlussrechnung stellen
                  </Button>
                )
              }
            />
          )}

          {quoteBinding && quoteOptions.length > 0 && <QuoteOptionsCard documentId={doc.id} options={quoteOptions} accepted={doc.acceptedOptions} />}

          {timeline.length > 0 && (
            <Card className="gap-4 shadow-none">
              <CardHeader>
                <CardTitle>Verlauf</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3">
                  {timeline.map((t) => (
                    <li key={`${t.at}-${t.label}`} className="flex items-center gap-2.5 text-sm">
                      <t.icon className="size-4 text-muted-foreground" />
                      <span className="flex-1">{t.label}</span>
                      <time className="num text-xs text-muted-foreground">{formatDateTimeShort(t.at)}</time>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
                  {isInvoice
                    ? `Nummer, Positionen und Beträge ändern sich nicht mehr.${isCancelled ? "" : " Korrekturen laufen über eine Stornorechnung."}`
                    : `Nummer, Positionen und Beträge ändern sich nicht mehr.${revision?.replaceable ? " Für Änderungen legst du unter „Status“ eine neue Fassung an." : ""}`}
                </p>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value, num, strong }: { label: string; value: string; num?: boolean; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={`${num ? "num" : ""} ${strong ? "font-semibold" : ""} text-right`}>{value}</span>
    </div>
  );
}

/** Strukturprüfung der fertigen XML (EN 16931 / XRechnung 3.0): Feld, Regel, was zu tun ist. */
function XmlValidation({ report }: { report: ValidationReport & { source: "archive" | "generated" } }) {
  const [open, setOpen] = useState(!report.ok);
  return (
    <div className="mt-5 border-t pt-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 text-left text-sm font-medium" aria-expanded={open}>
        {report.ok ? <CheckCircle2 className="size-4 text-status-paid" /> : <CircleAlert className="size-4 text-status-overdue" />}
        <span className="flex-1">Strukturprüfung der XML</span>
        <span className={cn("num text-xs", report.ok ? "text-status-paid" : "text-status-overdue")}>
          {report.ok ? `${report.checked} Regeln bestanden` : `${report.errors} ${report.errors === 1 ? "Fehler" : "Fehler"}`}
          {report.warnings > 0 && <span className="text-status-open"> · {report.warnings} Hinweise</span>}
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-muted-foreground">
            {report.source === "archive" ? "Geprüft wird die archivierte XRechnung, genau die Datei, die dein Kunde bekommt." : "Geprüft wird die XRechnung, wie sie beim Download erzeugt wird."} EN 16931 und XRechnung 3.0 inklusive IBAN-Prüfsumme, Leitweg-ID, Einheitencodes und § 19 UStG.
          </p>
          {report.issues.length === 0 ? (
            <p className="text-sm text-status-paid">Keine Beanstandungen.</p>
          ) : (
            <ul className="space-y-2">
              {report.issues.map((i, n) => (
                <li key={`${i.rule}-${n}`} className="flex gap-2.5 text-sm">
                  {i.level === "error" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-status-overdue" aria-label="Fehler" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-open" aria-label="Hinweis" />}
                  <div className="min-w-0">
                    <p className="font-medium">{i.field}</p>
                    <p className="text-xs text-muted-foreground">
                      {i.message} <span className="num text-muted-foreground/70">{[i.bt, i.rule].filter(Boolean).join(" · ")}</span>
                      {i.fix === "settings" && (
                        <>
                          {" "}
                          <Link href="/einstellungen" className="font-medium text-foreground underline-offset-2 hover:underline">
                            Zu den Einstellungen
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
