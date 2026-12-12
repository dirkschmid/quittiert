import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { isDemo } from "@/lib/demo";
import { getCompanySettings } from "@/features/settings/queries";
import { canLoadSampleData } from "@/features/sample-data/sample-data";
import { SetupWizard } from "@/features/setup/setup-wizard";
import { setupIncomplete } from "@/features/setup/setup-gate";

export const metadata: Metadata = { title: "Einrichten" };

/** Einrichtungsassistent nach dem Passwort (Entscheidung E5). Ohne Seitenleiste, wie die Passwort-Seite davor. */
export default function Page() {
  return (
    <main className="flex min-h-svh justify-center bg-background px-4 py-10 sm:py-16">
      <div className="w-full max-w-2xl space-y-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark className="size-10" />
          <Wordmark className="-mt-1" />
          <div>
            <h1 className="font-heading text-3xl font-medium tracking-[-0.04em]">Einrichten</h1>
            <p className="mt-1 text-sm text-muted-foreground">Vier kurze Schritte, dann kannst du die erste Rechnung schreiben.</p>
          </div>
        </div>
        <Suspense fallback={<div className="h-96 rounded-xl border bg-card" />}>
          <Wizard />
        </Suspense>
      </div>
    </main>
  );
}

async function Wizard() {
  await connection();
  if (isDemo()) redirect("/");
  const settings = await getCompanySettings();
  // Fertig eingerichtet: nichts mehr zu tun
  if (settings?.setupCompletedAt || (settings && !setupIncomplete(settings) && settings.workProfileAt)) redirect("/");
  // Mit Firmendaten geht es bei den Steuern weiter (abgebrochen oder ältere Installation)
  const initialStep = settings && !setupIncomplete(settings) ? 1 : 0;
  return <SetupWizard settings={settings} initialStep={initialStep} sampleOffer={await canLoadSampleData()} />;
}
