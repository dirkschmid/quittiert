import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Reveal } from "@/components/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { loadTaxForms } from "@/features/reports/tax-forms";
import { TaxFormsView } from "@/features/reports/tax-forms-view";
import { yearCloseDue } from "@/lib/year-close";

export const metadata: Metadata = { title: "Steuererklärung" };

type Search = { jahr?: string };

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const sp = await searchParams;
  const now = new Date();
  const asked = Number(sp.jahr);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= now.getFullYear() ? asked : (yearCloseDue(now) ?? now.getFullYear() - 1);
  const years = [...new Set([year, ...[0, 1, 2, 3].map((i) => now.getFullYear() - i)])].sort((a, b) => b - a);
  return (
    <>
      <PageHeader
        title={`Steuererklärung ${year}`}
        description="Welche Zahl in welche Zeile gehört, zum Übertragen in Mein ELSTER."
        back={{ href: `/berichte/jahresabschluss?jahr=${year}`, label: "Zurück zum Jahresabschluss" }}
      />
      <TaxFormsView key={year} data={await loadTaxForms(year)} years={years} />
    </>
  );
}

export default function Page({ searchParams }: PageProps<"/berichte/steuererklaerung">) {
  return (
    <Reveal fallback={<Skeleton className="h-[480px] w-full rounded-lg" />}>
      <Content searchParams={searchParams} />
    </Reveal>
  );
}
