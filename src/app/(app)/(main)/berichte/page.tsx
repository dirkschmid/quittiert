import type { Metadata } from "next";
import { loadAnalytics } from "@/features/reports/analytics";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getCompanySettings } from "@/features/settings/queries";
import { berlinToday } from "@/lib/dates";
import { recentPeriods } from "@/lib/periods";
import { periodCode } from "@/lib/reports";
import { loadReports } from "@/features/reports/queries";
import { ReportsView, type ReportTab } from "@/features/reports/reports-view";

export const metadata: Metadata = { title: "Berichte" };

type Search = { bericht?: string; jahr?: string; zeitraum?: string };

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const sp = await searchParams;
  const tab: ReportTab = sp.bericht === "euer" ? "euer" : sp.bericht === "auswertungen" ? "auswertungen" : "ustva";
  let year = Number(sp.jahr) || new Date().getFullYear();
  let code = sp.zeitraum ?? "J";
  // Ohne Angabe öffnet die Voranmeldung den zuletzt abgeschlossenen Zeitraum (Monat oder Quartal laut Einstellungen)
  if (tab === "ustva" && !sp.zeitraum && !sp.jahr) {
    const company = await getCompanySettings();
    // Berliner Datum, nicht Serverzeit: sonst springt der Zeitraum auf einem UTC-Server kurz nach Mitternacht falsch
    const last = recentPeriods(company?.vatPeriod === "QUARTERLY" ? "quarter" : "month", 2, berlinToday())[1];
    year = Number(last.from.slice(0, 4));
    code = periodCode(last);
  }
  const data = await loadReports(year, code);
  const analytics = tab === "auswertungen" ? await loadAnalytics(data.period, data.profile.smallBusiness) : null;
  return <ReportsView data={data} tab={tab} analytics={analytics} />;
}

export default function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <>
      <PageHeader title="Berichte" description="Umsatzsteuer, Einnahmenüberschussrechnung und Auswertungen aus deinen Rechnungen, Zahlungen und Belegen." />
      <Reveal
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-9 w-full max-w-xl rounded-lg" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-36 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-80 rounded-xl" />
          </div>
        }
      >
        <Content searchParams={searchParams} />
      </Reveal>
    </>
  );
}
