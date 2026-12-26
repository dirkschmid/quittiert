import type { Metadata } from "next";
import { Suspense } from "react";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { INVOICE_SECTIONS } from "@/config/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { RecurringDueBanner } from "@/features/recurring/due-banner";
import { NewRecurringDialog } from "@/features/recurring/new-recurring-dialog";
import { countDueRecurring, listRecurring, listRecurringSources } from "@/features/recurring/queries";
import { RecurringView } from "@/features/recurring/recurring-view";

export const metadata: Metadata = { title: "Abos" };

async function Content() {
  await connection();
  const [rows, due] = await Promise.all([listRecurring(), countDueRecurring()]);
  const create = rows.length === 0 ? <NewRecurringDialog first sources={await listRecurringSources()} /> : undefined;
  return (
    <div className="space-y-6">
      <RecurringDueBanner count={due} showLink={false} />
      <RecurringView rows={rows} create={create} />
    </div>
  );
}

async function NewRecurring() {
  await connection();
  return <NewRecurringDialog sources={await listRecurringSources()} />;
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="Abos"
        sections={{ label: "Rechnungen und Abos", items: INVOICE_SECTIONS }}
        actions={
          <Suspense fallback={<Skeleton className="h-9 w-32 rounded-full" />}>
            <NewRecurring />
          </Suspense>
        }
        description="Rechnungen, die regelmäßig entstehen: Zum Stichtag gibt es die Rechnung mit eigener Nummer, als Entwurf oder direkt festgeschrieben."
      />
      <Reveal fallback={<Skeleton className="h-72 rounded-xl" />}>
        <Content />
      </Reveal>
    </>
  );
}
