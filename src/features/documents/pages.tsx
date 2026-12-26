import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FileUp, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { INVOICE_SECTIONS } from "@/config/navigation";
import { DatevExportDialog } from "@/features/export/datev-export-dialog";
import { getCompanySettings } from "@/features/settings/queries";
import { RecurringDueSlot } from "@/features/recurring/due-banner-slot";
import { DocumentView } from "./document-view";
import { validateDocumentXml } from "./files";
import { DocumentsList } from "./documents-list";
import { quoteStats } from "./follow-up";
import { QuoteStatsCard } from "./quote-stats-card";
import { DocumentEditor } from "./editor/document-editor";
import { NewDocumentEditor } from "./editor/new-document-editor";
import { applyCustomer, customerNotes } from "./draft-customer";
import { newDraft } from "./new-draft";
import { addReceiptItem, receiptToItem } from "./receipt-lines";
import { getDocument, getEditorContext, listDocuments } from "./queries";
import { changeLogFor } from "@/lib/server/change-log-query";
import type { DocumentKind } from "./types";

/** Gemeinsame Seiten-Bausteine für /angebote und /rechnungen (DB-Zugriffe in Suspense, s. docs/entwicklung.md). */

const META = {
  INVOICE: { title: "Rechnungen", desc: "Schreiben, festschreiben, bezahlt werden. PDF und XRechnung inklusive.", base: "/rechnungen", cta: "Rechnung schreiben" },
  QUOTE: { title: "Angebote", desc: "Angebot raus, Zusage rein, mit einem Klick zur Rechnung.", base: "/angebote", cta: "Angebot erstellen" },
} as const;

const EditorSkeleton = () => (
  <div className="space-y-6">
    <div className="flex items-center gap-3">
      <Skeleton className="size-8 rounded-lg" />
      <div className="space-y-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-80" />
      </div>
      <Skeleton className="ml-auto h-8 w-40 rounded-lg" />
    </div>
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
      <div className="space-y-6">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  </div>
);

async function ListContent({ kind }: { kind: DocumentKind }) {
  await connection();
  const [rows, company] = await Promise.all([listDocuments(kind), getCompanySettings()]);
  const exportSlot =
    // Nur wer Daten an eine Kanzlei gibt, braucht das hier (§2)
    kind === "INVOICE" && company?.datevConsultantNumber && company.datevClientNumber ? <DatevExportDialog art="rechnungen" /> : undefined;
  if (kind === "QUOTE")
    return (
      <>
        <QuoteStatsCard stats={quoteStats(rows.map((r) => ({ status: r.status, issueDate: r.issueDate, gross: r.gross, rejectionReason: r.rejectionReason })), new Date().getFullYear())} />
        <DocumentsList kind={kind} rows={rows} exportSlot={exportSlot} />
      </>
    );
  return <DocumentsList kind={kind} rows={rows} exportSlot={exportSlot} />;
}

/** Altbeleg-Import gehört zu den erweiterten Funktionen (Einstellungen). */
async function LegacyImportLink({ kind }: { kind: DocumentKind }) {
  await connection();
  const company = await getCompanySettings();
  if (!company?.advancedFeatures) return null;
  return (
    <Button variant="outline" asChild>
      <Link href={`/altbeleg?art=${kind === "QUOTE" ? "angebot" : "rechnung"}`}>
        <FileUp /> Altbeleg
      </Link>
    </Button>
  );
}

export function DocumentListPage({ kind }: { kind: DocumentKind }) {
  const m = META[kind];
  return (
    <>
      <PageHeader
        title={m.title}
        description={m.desc}
        sections={kind === "INVOICE" ? { label: "Rechnungen und Abos", items: INVOICE_SECTIONS } : undefined}
        actions={
          <>
            <Suspense fallback={null}>
              <LegacyImportLink kind={kind} />
            </Suspense>
            <Button asChild>
              <Link href={`${m.base}/neu`}>
                <Plus /> {m.cta}
              </Link>
            </Button>
          </>
        }
      />
      {kind === "INVOICE" && (
        <Suspense fallback={null}>
          <div className="mb-6 empty:hidden">
            <RecurringDueSlot />
          </div>
        </Suspense>
      )}
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-9 w-full max-w-xl rounded-lg" />
            <Skeleton className="h-[420px] rounded-xl" />
          </div>
        }
      >
        <ListContent kind={kind} />
      </Suspense>
    </>
  );
}

type NewParams = Promise<{ beleg?: string | string[]; kunde?: string | string[] }>;

/** `?beleg=<id>`: neue Rechnung mit diesem Beleg als erster Position (Knopf am Beleg). `?kunde=<id>`: Kunde schon gewählt (Knöpfe am Kunden) */
async function NewContent({ kind, searchParams }: { kind: DocumentKind; searchParams?: NewParams }) {
  await connection();
  const [ctx, params] = await Promise.all([getEditorContext(kind), searchParams]);
  const customer = ctx.customers.find((c) => c.id === params?.kunde);
  const blank = newDraft(kind, ctx);
  const initial = customer ? applyCustomer(blank, customer, ctx) : blank;
  const receipt = kind === "INVOICE" ? ctx.billableReceipts.find((r) => r.id === params?.beleg) : undefined;
  if (receipt)
    initial.items = addReceiptItem(
      initial.items,
      receiptToItem(receipt, { items: [], smallBusiness: !!ctx.company?.isSmallBusiness, reverseCharge: false, defaultRate: ctx.company?.defaultTaxRate, language: initial.language }),
    );
  return <NewDocumentEditor key={receipt?.id ?? customer?.id ?? "neu"} initial={initial} context={ctx} notes={customer ? customerNotes(customer) : []} />;
}

export function NewDocumentPage({ kind, searchParams }: { kind: DocumentKind; searchParams?: NewParams }) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <NewContent kind={kind} searchParams={searchParams} />
    </Suspense>
  );
}

async function DetailContent({ kind, params }: { kind: DocumentKind; params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [doc, ctx] = await Promise.all([getDocument(id), getEditorContext(kind, id)]);
  // Stornorechnungen leben unter /rechnungen
  if (!doc || (doc.type !== kind && !(kind === "INVOICE" && doc.type === "CANCELLATION"))) notFound();
  if (doc.status === "DRAFT") {
    return <DocumentEditor key={`${doc.id}-${doc.updatedAt}`} id={doc.id} initial={doc.draft} context={ctx} source={doc.source} corrects={doc.corrects} createdVia={doc.createdVia} revisionOf={doc.revision?.supersedes ?? null} />;
  }
  // Strukturprüfung der XRechnung, die der Kunde bekommt (nur festgeschriebene Rechnungen und Stornos)
  const [xmlReport, changeLog] = await Promise.all([doc.type !== "QUOTE" ? validateDocumentXml(doc.id, doc.smallBusiness) : null, doc.type === "INVOICE" || doc.type === "QUOTE" ? changeLogFor(doc.id) : []]);
  return <DocumentView key={doc.id} doc={doc} context={ctx} xmlReport={xmlReport} changeLog={changeLog} />;
}

export function DocumentDetailPage({ kind, params }: { kind: DocumentKind; params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <DetailContent kind={kind} params={params} />
    </Suspense>
  );
}
