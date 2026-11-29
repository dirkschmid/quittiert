import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RecurringDueBanner } from "@/features/recurring/due-banner";
import { countDueRecurring, listRecurring } from "@/features/recurring/queries";
import { RecurringView } from "@/features/recurring/recurring-view";

export const metadata: Metadata = { title: "Wiederkehrende Rechnungen" };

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
        title="Wiederkehrende Rechnungen"
        description="Abos und Retainer: zum Stichtag entsteht die Rechnung mit eigener Nummer, als Entwurf oder direkt festgeschrieben."
        actions={
          <Button variant="ghost" asChild>
            <Link href="/rechnungen">
              <ArrowLeft /> Alle Rechnungen
            </Link>
          </Button>
        }
      />
      <Reveal fallback={<Skeleton className="h-72 rounded-xl" />}>
        <Content />
      </Reveal>
    </>
  );
}
