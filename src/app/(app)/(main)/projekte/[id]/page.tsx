import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Reveal } from "@/components/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { loadProjectDetail } from "@/features/projects/detail";
import { ProjectDetailView } from "@/features/projects/project-detail";
import { getCompanySettings } from "@/features/settings/queries";
import { getTrackerContext, listTimeEntries } from "@/features/time/queries";

export const metadata: Metadata = { title: "Projekt" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Content({ params, searchParams }: Props) {
  await connection();
  const { id } = await params;
  // „?abrechnen“ kommt von der Projektkarte und öffnet gleich den Abrechnungsdialog
  const openBilling = "abrechnen" in (await searchParams);
  const [data, rows, ctx, company] = await Promise.all([loadProjectDetail(id), listTimeEntries({ projectId: id }), getTrackerContext(), getCompanySettings()]);
  if (!data) notFound();
  return <ProjectDetailView data={data} rows={rows} ctx={ctx} smallBusiness={!!company?.isSmallBusiness} openBilling={openBilling} />;
}

export default function Page({ params, searchParams }: Props) {
  return (
    <Reveal
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <Content params={params} searchParams={searchParams} />
    </Reveal>
  );
}
