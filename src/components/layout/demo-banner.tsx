import { connection } from "next/server";
import { SOURCE_URL } from "@/lib/brand";
import { isDemo } from "@/lib/demo";

const link = "font-medium whitespace-nowrap underline underline-offset-2";

/** Hinweisband im Demo-Modus, zur Laufzeit geprüft (das Image ist dasselbe wie für den Betrieb). In <Suspense> verwenden. */
export async function DemoBanner() {
  await connection();
  if (!isDemo()) return null;
  return (
    <div role="note" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b bg-info-bg px-4 py-2 text-sm text-info md:px-6">
      <p>
        <strong className="font-semibold">Demo mit ausgedachten Daten.</strong> Alle sehen dieselbe Demo, nachts wird sie zurückgesetzt.
      </p>
      <p className="flex flex-wrap gap-x-4">
        <a href={`${SOURCE_URL}/tree/main/docs/beispielbelege`} className={link}>
          Beispielbelege
        </a>
        <a href={`${SOURCE_URL}/tree/main/docs/beispielumsaetze`} className={link}>
          Beispiel-Kontoauszüge
        </a>
        <a href={SOURCE_URL} className={link}>
          Selbst installieren
        </a>
      </p>
    </div>
  );
}
