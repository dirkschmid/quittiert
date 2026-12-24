import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Reveal } from "@/components/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { yearCloseDue } from "@/lib/year-close";
import { loadYearClose } from "@/features/reports/year-close";
import { YearCloseView } from "@/features/reports/year-close-view";
import { reportSections } from "@/features/reports/report-sections";
import { getCompanySettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Jahresabschluss" };

type Search = { jahr?: string };

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const sp = await searchParams;
  const now = new Date();
  const fallback = yearCloseDue(now) ?? now.getFullYear() - 1;
  const asked = Number(sp.jahr);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= now.getFullYear() ? asked : fallback;
  const years = [now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2, now.getFullYear() - 3];
  const company = await getCompanySettings();
  return (
    <>
      <PageHeader
        title={`Jahresabschluss ${year}`}
        description="Einmal im Jahr: alles verbucht, alles abgegeben, alles für die Steuerberatung beisammen."
        sections={{ label: "Berichte", items: reportSections("jahresabschluss", { year, smallBusiness: !!company?.isSmallBusiness }) }}
      />
      <YearCloseView key={year} data={await loadYearClose(year)} years={years} />
    </>
  );
}

export default function Page({ searchParams }: PageProps<"/berichte/jahresabschluss">) {
  return (
    <Reveal fallback={<Skeleton className="h-[480px] w-full rounded-lg" />}>
      <Content searchParams={searchParams} />
    </Reveal>
  );
}
