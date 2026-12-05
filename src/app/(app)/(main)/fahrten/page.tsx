import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { RECEIPT_SECTIONS, SectionNav } from "@/components/section-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { listTrips } from "@/features/mileage/queries";
import { TripsManager } from "@/features/mileage/trips-manager";

export const metadata: Metadata = { title: "Fahrten" };

async function Content() {
  await connection();
  return <TripsManager trips={await listTrips()} />;
}

export default function Page() {
  return (
    <>
      <PageHeader title="Fahrten" description="Kilometerpauschale für betriebliche Fahrten: erfassen, als Eigenbeleg festschreiben, fertig für die EÜR." />
      <SectionNav items={RECEIPT_SECTIONS} label="Belege und Fahrten" />
      <Reveal
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        }
      >
        <Content />
      </Reveal>
    </>
  );
}
