import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { RECEIPT_SECTIONS, RECEIPT_SECTIONS_LABEL } from "@/config/navigation";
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
      <PageHeader slot="fahrten" title="Fahrten" sections={{ label: RECEIPT_SECTIONS_LABEL, items: RECEIPT_SECTIONS }} description="Betriebliche Fahrten mit deinem privaten Auto, abgerechnet mit der Kilometerpauschale." />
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
