import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import Link from "next/link";
import { connection } from "next/server";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { RECEIPT_SECTIONS, RECEIPT_SECTIONS_LABEL } from "@/config/navigation";
import { listReceipts } from "@/features/receipts/queries";
import { ReceiptsList } from "@/features/receipts/receipts-list";
import { getCompanySettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Belege" };

async function Content() {
  await connection();
  const [rows, company] = await Promise.all([listReceipts(), getCompanySettings()]);
  return (
    <ReceiptsList
      rows={rows}
      datevConfigured={!!(company?.datevConsultantNumber && company?.datevClientNumber)}
      smallBusiness={!!company?.isSmallBusiness}
    />
  );
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="Belege"
        sections={{ label: RECEIPT_SECTIONS_LABEL, items: RECEIPT_SECTIONS }}
        description="Reinziehen, kurz prüfen, fertig. Das Original wird sicher archiviert."
        actions={
          <Button asChild>
            <Link href="/belege/neu">
              <Upload /> Beleg hochladen
            </Link>
          </Button>
        }
      />
      <Reveal
        fallback={
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[7.25rem] rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-9 w-full max-w-2xl rounded-lg" />
            <Skeleton className="h-[420px] rounded-xl" />
          </div>
        }
      >
        <Content />
      </Reveal>
    </>
  );
}
