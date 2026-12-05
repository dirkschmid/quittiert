import { connection } from "next/server";
import Script from "next/script";
import { SOURCE_URL } from "@/lib/brand";
import { isDemo } from "@/lib/demo";
import { demoAnalytics } from "@/lib/demo-analytics";
import { DemoBannerFold } from "./demo-banner-fold";
import { DemoExits } from "./demo-exits";

const link = "font-medium whitespace-nowrap underline underline-offset-2";

/** Hinweisband im Demo-Modus, zur Laufzeit geprüft (das Image ist dasselbe wie für den Betrieb). In <Suspense> verwenden. */
export async function DemoBanner() {
  await connection();
  if (!isDemo()) return null;
  const stats = demoAnalytics();
  return (
    <div role="note" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b bg-info-bg px-4 py-2 text-sm text-info md:px-6">
      <DemoBannerFold headline={<strong className="font-semibold">Demo mit ausgedachten Daten.</strong>}>
      <p>
        Alle sehen dieselbe Demo, nachts wird sie zurückgesetzt. Bitte keine echten Belege hochladen.
        {stats && (
          <>
            {" "}
            Anonyme Nutzungsstatistik, ohne Cookies,{" "}
            <a href={stats.privacyUrl} className="underline underline-offset-2" data-umami-event="demo-datenschutz">
              mehr dazu
            </a>
            .
          </>
        )}
      </p>
      <p className="flex flex-wrap gap-x-4">
        <a href={`${SOURCE_URL}/tree/main/docs/beispielbelege`} className={link} data-umami-event="demo-beispielbelege">
          Beispielbelege
        </a>
        <a href={`${SOURCE_URL}/tree/main/docs/beispielumsaetze`} className={link} data-umami-event="demo-beispiel-kontoauszuege">
          Beispiel-Kontoauszüge
        </a>
        <a href={`${SOURCE_URL}/issues/new?template=demo-feedback.yml`} className={link} data-umami-event="demo-rueckmeldung">
          Rückmeldung geben
        </a>
        <a href={SOURCE_URL} className={link} data-umami-event="demo-selbst-installieren">
          Selbst installieren
        </a>
      </p>
      </DemoBannerFold>
      {stats && <DemoExits />}
      {stats && <Script src={stats.src} data-website-id={stats.websiteId} data-do-not-track="true" strategy="afterInteractive" />}
    </div>
  );
}
