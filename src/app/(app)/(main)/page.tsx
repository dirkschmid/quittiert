import { YearCloseCard } from "@/features/dashboard/year-close-card";
import { Reveal } from "@/components/reveal";
import Link from "next/link";
import { connection } from "next/server";
import { Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { ActionList } from "@/features/dashboard/action-list";
import { CashflowChart } from "@/features/dashboard/cashflow-chart";
import { KpiBar } from "@/features/dashboard/kpi-bar";
import { SmallBusinessLimits } from "@/features/dashboard/small-business-limits";
import { MonthCloseCard } from "@/features/dashboard/month-close-card";
import { ProjectWatchCard } from "@/features/dashboard/project-watch-card";
import { getDashboardData } from "@/features/dashboard/queries";
import { getCompanySettings } from "@/features/settings/queries";
import { checklistHidden, hasFinalizedInvoice, setupSteps } from "@/features/setup/checklist";
import { SetupChecklist } from "@/features/setup/setup-checklist";
import { canLoadSampleData, hasSampleData } from "@/features/sample-data/sample-data";
import { WorkProfileCard } from "@/features/setup/work-profile-card";
import { isDemo } from "@/lib/demo";

async function DashboardContent({ searchParams }: { searchParams: Promise<{ willkommen?: string }> }) {
  await connection();
  const [data, company, steps, hidden, invoiced, params, sampleOffer] = await Promise.all([getDashboardData(), getCompanySettings(), setupSteps(), checklistHidden(), hasFinalizedInvoice(), searchParams, canLoadSampleData()]);
  // Mit Beispieldaten gehören die Schritte zur ausgedachten Firma, nicht zu dir
  const showSetup = !hidden && !hasSampleData() && steps.some((s) => !s.done);
  const setup = showSetup && <SetupChecklist steps={steps} welcome={params.willkommen === "1"} sampleOffer={sampleOffer} />;
  const today = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date());
  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${company?.companyName || "Dein Unternehmen"} · ${today}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/belege/neu">
                <Upload /> Beleg hochladen
              </Link>
            </Button>
            <Button asChild>
              <Link href="/rechnungen/neu">
                <Plus /> Rechnung schreiben
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-8">
        {/* Bis zur ersten festgeschriebenen Rechnung ist die Einrichtung das Wichtigste, danach rückt sie hinter das Tagesgeschäft */}
        {!invoiced && setup}
        <KpiBar data={data} />
        <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {/* Handlungsbedarf steht im DOM und auf dem Smartphone gleich nach den Kennzahlen, ab xl rechts neben allem Übrigen */}
          {/* min-w-0: im einspaltigen Grid (Handy) sonst so breit wie der längste Text */}
          <div className="min-w-0 xl:col-start-2 xl:row-start-1">
            <ActionList todos={data.todos} />
          </div>
          <div className="min-w-0 space-y-8 xl:col-start-1 xl:row-start-1">
            {/* Installationen von vor dem Einrichtungsassistenten: einmal nach der Arbeitsweise fragen (E5), nach dem Tagesgeschäft */}
            {company && !company.workProfileAt && !isDemo() && !hasSampleData() && (
              <WorkProfileCard initial={{ usesTime: company.usesTime, usesProjects: company.usesProjects, usesTrips: company.usesTrips, usesRecurring: company.usesRecurring }} />
            )}
            {invoiced && setup}
            <ProjectWatchCard projects={data.projects} />
            {data.smallBusinessLimits && <SmallBusinessLimits limits={data.smallBusinessLimits} />}
            {data.monthClose && <MonthCloseCard close={data.monthClose} />}
            {data.yearClose && <YearCloseCard close={data.yearClose} />}
            <CashflowChart data={data.monthly} grossExpenses={data.available.smallBusiness} />
          </div>
        </div>
      </div>
    </>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ willkommen?: string }> }) {
  return (
    <Reveal
      fallback={
        <div className="space-y-8">
          <div className="mb-8 space-y-2">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className={i === 0 ? "h-36 rounded-xl max-lg:col-span-2" : "h-36 rounded-xl"} />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Skeleton className="h-96 rounded-xl" />
            <Skeleton className="h-96 rounded-xl" />
          </div>
        </div>
      }
    >
      <DashboardContent searchParams={searchParams} />
    </Reveal>
  );
}
