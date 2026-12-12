import { connection } from "next/server";
import { redirect } from "next/navigation";
import { isDemo } from "@/lib/demo";
import { getCompanySettings } from "@/features/settings/queries";
import { hasSampleData } from "@/features/sample-data/sample-data";

/** Ohne Firmenname und Anschrift kann quittiert keine Rechnung schreiben: dann gilt die Einrichtung als offen. */
export const setupIncomplete = (s: { companyName: string; street: string; zip: string; city: string } | null) => !s || !s.companyName.trim() || !s.street.trim() || !s.zip.trim() || !s.city.trim();

/**
 * Führt eine neue Installation in den Einrichtungsassistenten, egal welche Seite aufgerufen wird (Entscheidung E5).
 * Nicht in der Demo und nicht mit Beispieldaten. Installationen mit Firmendaten werden nie umgeleitet.
 */
export async function SetupGate() {
  await connection();
  if (isDemo() || hasSampleData()) return null;
  if (setupIncomplete(await getCompanySettings())) redirect("/einrichten");
  return null;
}
