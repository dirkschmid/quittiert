import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Reveal } from "@/components/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { RECEIPT_SECTIONS, RECEIPT_SECTIONS_LABEL } from "@/config/navigation";
import { berlinToday } from "@/lib/dates";
import { FIRST_YEAR } from "@/lib/home-office";
import { HomeOfficeView } from "@/features/home-office/home-office-view";
import { loadHomeOfficeYear } from "@/features/home-office/queries";

export const metadata: Metadata = { title: "Homeoffice" };

type Search = { jahr?: string };

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const current = berlinToday().getFullYear();
  const asked = Number((await searchParams).jahr);
  const year = Number.isInteger(asked) && asked >= FIRST_YEAR && asked <= current ? asked : current;
  const years = Array.from({ length: Math.max(1, current - FIRST_YEAR + 1) }, (_, i) => current - i);
  return <HomeOfficeView key={year} data={await loadHomeOfficeYear(year)} years={years} />;
}

export default function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <>
      <PageHeader title="Homeoffice" sections={{ label: RECEIPT_SECTIONS_LABEL, items: RECEIPT_SECTIONS }} description="Tage, an denen du zu Hause für deine Selbständigkeit gearbeitet hast. Jeder zählt mit 6 € als Ausgabe." />
      <Reveal
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        }
      >
        <Content searchParams={searchParams} />
      </Reveal>
    </>
  );
}
