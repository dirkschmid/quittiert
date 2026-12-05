import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { getWeeklyLimitOverview } from "@/features/limits/queries";
import { WeeklyLimitCard } from "@/features/limits/weekly-limit-card";
import { getCompanySettings } from "@/features/settings/queries";
import { listProjects } from "@/features/projects/queries";
import { getTrackerContext, listTimeEntries } from "@/features/time/queries";
import { TimeTrackingView } from "@/features/time/time-tracking-view";

export const metadata: Metadata = { title: "Zeiterfassung" };

async function Content() {
  await connection();
  const [entries, ctx, company, limit, projects] = await Promise.all([listTimeEntries(), getTrackerContext(), getCompanySettings(), getWeeklyLimitOverview(), listProjects()]);
  return (
    <>
      {limit && <WeeklyLimitCard overview={limit} />}
      <TimeTrackingView entries={entries} ctx={ctx} smallBusiness={!!company?.isSmallBusiness} projects={projects} />
    </>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="Zeiterfassung"
        description="Starten. Stoppen. Abrechnen."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/kunden?tab=projekte" title="Projekte mit Stundensatz und Budget liegen unter Kunden">
              <FolderKanban /> Projekte und Budgets
            </Link>
          </Button>
        }
      />
      <Reveal
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-[4.25rem] rounded-xl" />
            <Skeleton className="h-9 w-80 rounded-lg" />
            <div className="grid grid-cols-7 gap-3">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-96 rounded-xl" />
          </div>
        }
      >
        <Content />
      </Reveal>
    </>
  );
}
