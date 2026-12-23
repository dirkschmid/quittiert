import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Spinner } from "@/components/ui/spinner";
import { db } from "@/lib/db";
import { DocumentViewer } from "@/features/receipts/document-viewer";
import { EInvoicePane } from "@/features/receipts/einvoice-view";
import { findPossibleDuplicate, getReceipt, getSupplierIndex } from "@/features/receipts/queries";
import { invoicesForReceipts } from "@/features/documents/receipt-billing";
import { ReceiptForm } from "@/features/receipts/receipt-form";
import { getCompanySettings } from "@/features/settings/queries";
import { tripForReceipt } from "@/features/mileage/queries";
import { changeLogFor } from "@/lib/server/change-log-query";
import { STATEMENT_FILE_NAME } from "@/features/bank/constants";
import { MileageReceiptPanel } from "@/features/mileage/mileage-receipt-panel";

export const metadata: Metadata = { title: "Beleg erfassen" };

async function Workspace({ params }: { params: PageProps<"/belege/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  const [receipt, next, company, duplicate, trip, tripCount, supplierIndex, changeLog, [billedIn]] = await Promise.all([
    getReceipt(id),
    db.receipt.findFirst({ where: { status: "INBOX", id: { not: id } }, orderBy: { createdAt: "asc" }, select: { id: true } }),
    getCompanySettings(),
    findPossibleDuplicate(id),
    tripForReceipt(id),
    db.mileageTrip.count(),
    getSupplierIndex(id),
    changeLogFor(id),
    invoicesForReceipts([id]),
  ]);
  if (!receipt) notFound();
  // Ohne Datei (Kontoauszug genügt, Demo) wäre auf dem Handy der ganze erste Bildschirm ein leeres Feld
  const noFile = !receipt.einvoice && !receipt.file.available;
  return (
    // Handy: normale, scrollende Seite (Beleg oben, Formular darunter), die Aktionsleiste klebt über der Tab-Leiste.
    // Feste Höhen gingen hier schief: Safari-Leisten, kleine iPhones oder ein Hinweisband schoben die Aktionen unter die Tab-Leiste.
    <div className={cn("grid h-[calc(100svh-3.5rem)] min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(320px,45svh)_1fr] max-md:h-auto lg:grid-cols-[minmax(0,1fr)_460px] lg:grid-rows-1", noFile ? "max-md:grid-rows-[auto]" : "max-md:grid-rows-[minmax(240px,36svh)_auto]")}>
      <div className={cn("min-h-0 min-w-0 border-b lg:border-r lg:border-b-0", noFile && "max-md:hidden")}>
        {receipt.einvoice ? (
          <EInvoicePane src={`/api/belege/${receipt.id}/datei`} mime={receipt.file.mime} available={receipt.file.available} format={receipt.einvoiceFormat ?? "E-Rechnung"} einvoice={receipt.einvoice} />
        ) : (
          <DocumentViewer
            src={`/api/belege/${receipt.id}/datei`}
            mime={receipt.file.mime}
            available={receipt.file.available}
            emptyNote={receipt.file.name === STATEMENT_FILE_NAME ? { title: "Kein eigener Beleg", text: "Nachweis ist der Kontoauszug. Angelegt im Bankabgleich." } : undefined}
          />
        )}
      </div>
      <div className="min-h-0">
        {trip ? (
          <MileageReceiptPanel trip={trip} number={receipt.draft.receiptNumber} sha256={receipt.file.sha256} />
        ) : (
          /* key: nach erneuter Analyse frische Formularwerte */
          <ReceiptForm key={`${receipt.id}-${receipt.ocr.text?.length ?? 0}`} receipt={receipt} nextInboxId={next?.id ?? null} smallBusiness={!!company?.isSmallBusiness} duplicateOf={duplicate?.id ?? null} hasTrips={tripCount > 0} supplierIndex={supplierIndex} changeLog={changeLog} billedIn={billedIn ?? null} />
        )}
      </div>
    </div>
  );
}

export default function Page({ params }: PageProps<"/belege/[id]">) {
  return (
    <Reveal
      fallback={
        <div className="flex h-[calc(100svh-3.5rem)] items-center justify-center text-muted-foreground">
          <Spinner className="size-5" />
        </div>
      }
    >
      <Workspace params={params} />
    </Reveal>
  );
}
