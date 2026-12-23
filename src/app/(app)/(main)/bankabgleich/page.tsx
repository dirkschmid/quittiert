import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { History } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { bankConnectionView } from "@/features/bank/connection/config";
import { SyncStatus } from "@/features/bank/connection/sync-status";
import { API_IMPORT_FORMAT } from "@/features/bank/constants";
import { ImportDropzone } from "@/features/bank/import-dropzone";
import { UndoImportButton } from "@/features/bank/undo-import-button";
import { getReconciliationData } from "@/features/bank/queries";
import { ReconciliationView } from "@/features/bank/reconciliation-view";
import { formatDate, formatDateTimeShort } from "@/lib/format";

export const metadata: Metadata = { title: "Bankabgleich" };

async function Content() {
  await connection();
  const data = await getReconciliationData();
  const bank = bankConnectionView();
  const usesVivid = data.imports.some((i) => i.format.startsWith("Vivid"));
  return (
    <div className="space-y-6">
      {bank && <SyncStatus connection={bank} />}
      <ImportDropzone compact={data.transactions.length > 0} />
      {!bank && usesVivid && (
        <p className="text-sm text-muted-foreground">
          Umsätze von Vivid kann quittiert auch selbst holen.{" "}
          <Link href="/einstellungen/bankprofile" className="font-medium text-foreground underline underline-offset-2">
            Vivid verbinden
          </Link>
        </p>
      )}
      {/* Ohne Umsätze nur die Einladung zum Import – keine leeren Kennzahlen */}
      {data.transactions.length > 0 && <ReconciliationView data={data} />}
      {data.imports.length > 0 && (
        <details className="rounded-xl border bg-card text-sm">
          <summary className="flex cursor-pointer items-center gap-2 rounded-xl px-6 py-3.5 font-medium">
            <History className="size-4 text-muted-foreground" /> Bisherige Importe <span className="num font-normal text-muted-foreground">{data.imports.length}</span>
          </summary>
          <ul className="divide-y border-t">
            {data.imports.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-3 text-xs">
                <span className="font-medium">{i.fileName}</span>
                <span className="text-muted-foreground">{i.format}</span>
                {i.periodFrom && i.periodTo && (
                  <span className="num text-muted-foreground">
                    {formatDate(i.periodFrom)} – {formatDate(i.periodTo)}
                  </span>
                )}
                <span className="num">
                  {i.imported} neu{i.duplicates ? ` · ${i.duplicates} Duplikate` : ""}
                </span>
                <span className="num ml-auto text-muted-foreground">{formatDateTimeShort(i.createdAt)}</span>
                {i.imported > 0 && i.format !== API_IMPORT_FORMAT && <UndoImportButton importId={i.id} fileName={i.fileName} count={i.imported} />}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title="Bankabgleich" description="Kontoauszug rein, Zahlungen finden ihre Rechnung fast von allein." />
      <Reveal
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-[4.5rem] rounded-xl" />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[7.25rem] rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-80 rounded-xl" />
          </div>
        }
      >
        <Content />
      </Reveal>
    </>
  );
}
