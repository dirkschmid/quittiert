import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { INVOICE_SECTIONS } from "@/config/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { RecurringDueBanner } from "@/features/recurring/due-banner";
import { countDueRecurring, listRecurring } from "@/features/recurring/queries";
import { RecurringView } from "@/features/recurring/recurring-view";

export const metadata: Metadata = { title: "Abos" };

async function Content() {
  await connection();
  const [rows, due] = await Promise.all([listRecurring(), countDueRecurring()]);
  return (
    <div className="space-y-6">
      <RecurringDueBanner count={due} showLink={false} />
      <RecurringView rows={rows} />
    </div>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="Abos"
        sections={{ label: "Rechnungen und Abos", items: INVOICE_SECTIONS }}
        description="Rechnungen, die regelmäßig entstehen: Zum Stichtag gibt es die Rechnung mit eigener Nummer, als Entwurf oder direkt festgeschrieben."
      />
      <Reveal fallback={<Skeleton className="h-72 rounded-xl" />}>
        <Content />
      </Reveal>
    </>
  );
}
