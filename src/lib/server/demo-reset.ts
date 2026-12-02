import "server-only";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { CONFIG_DIR } from "@/lib/auth/local-auth";
import { STORAGE_ROOT } from "@/lib/server/storage-root";
import { clearFiles, wipeDatabase } from "@/lib/server/wipe-data";
import { seedAll } from "../../../prisma/seed-data";
import { berlinDay, berlinHour, DEMO_RESET_HOUR, demoResetDue } from "@/lib/demo";

/**
 * Demo-Modus: alles löschen, was Besucher angelegt haben, und die Beispieldaten neu anlegen (Datum relativ zu heute).
 * Leert jede Tabelle außer der Migrationsliste, dazu Uploads, Archiv und Einstellungsdateien. Der OCR-Cache bleibt.
 */
/** Markiert den Speicherordner als Demo. Fehlt sie und es gibt schon Daten, wird nichts gelöscht. */
export const DEMO_MARKER = () => path.join(STORAGE_ROOT, "DEMO");

export async function resetDemo() {
  // Schutz gegen DEMO=1 an der echten Installation: Daten ohne Demo-Markierung bleiben unangetastet
  if (!existsSync(DEMO_MARKER())) {
    const used = (await db.companySettings.count()) + (await db.customer.count()) + (await db.document.count()) + (await db.receipt.count());
    if (used > 0)
      throw new Error(
        `DEMO=1 ist gesetzt, aber die Datenbank enthält schon Daten und ${DEMO_MARKER()} fehlt. Abbruch, nichts gelöscht. Den Demo-Modus nur mit einer leeren Datenbank starten.`,
      );
  }
  await wipeDatabase();
  rmSync(CONFIG_DIR, { recursive: true, force: true });
  clearFiles();
  await seedAll(db);
  writeFileSync(DEMO_MARKER(), "Dieser Speicherordner gehört zu einer Demo und wird jede Nacht geleert.\n");
}

let started = false;

/** Beim Start zurücksetzen, danach alle 10 Minuten prüfen, ob die nächtliche Runde fällig ist. */
export async function startDemo() {
  if (started) return;
  started = true;
  await resetDemo();
  // Beim Start vor 3 Uhr zählt der Start als Runde des Vortags, damit um 3 Uhr trotzdem zurückgesetzt wird
  const now = new Date();
  let last: string | null = berlinHour(now) >= DEMO_RESET_HOUR ? berlinDay(now) : null;
  console.log("  Demo-Modus: Beispieldaten angelegt, Zurücksetzen jede Nacht um 3 Uhr.");
  const timer = setInterval(async () => {
    const t = new Date();
    if (!demoResetDue(last, t)) return;
    last = berlinDay(t);
    await resetDemo().catch((e) => console.error("Demo zurücksetzen fehlgeschlagen", e));
  }, 10 * 60_000);
  timer.unref();
}
