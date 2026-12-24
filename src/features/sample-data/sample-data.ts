import "server-only";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { CONFIG_DIR } from "@/lib/auth/local-auth";
import { isDemo } from "@/lib/demo";
import { clearFiles, ensureFileDirs, wipeDatabase } from "@/lib/server/wipe-data";
import { CHECKLIST_FILE } from "@/features/setup/checklist";
import { seedAll } from "../../../prisma/seed-data";

/**
 * Beispieldaten in der eigenen Installation: zum Kennenlernen die ausgedachte Muster Digital GmbH laden und später mit
 * einem Klick wieder entfernen. Laden geht nur in einer leeren Installation, Entfernen nur mit der Markierung, die
 * beim Laden entsteht. So kann echte Buchhaltung nie gelöscht werden, außer jemand hat sie in die Beispieldaten geschrieben.
 * Passwort und Einstellungsdateien (Sicherung nach Zeitplan) bleiben beim Entfernen erhalten.
 */
export const SAMPLE_MARKER = path.join(/* turbopackIgnore: true */ CONFIG_DIR, "beispieldaten.json");

export const hasSampleData = () => !isDemo() && existsSync(SAMPLE_MARKER);

/** Leer heißt: keine Firmendaten und nichts gebucht, erfasst oder angelegt */
export async function isEmptyInstallation(): Promise<boolean> {
  const company = await db.companySettings.findUnique({ where: { id: 1 }, select: { companyName: true } });
  if (company?.companyName?.trim()) return false;
  const counts = await Promise.all([
    db.customer.count(),
    db.document.count(),
    db.receipt.count(),
    db.timeEntry.count(),
    db.bankTransaction.count(),
    db.project.count(),
    db.mileageTrip.count(),
    db.asset.count(),
    db.homeOfficeDay.count(),
  ]);
  return counts.every((n) => n === 0);
}

export async function canLoadSampleData(): Promise<boolean> {
  return !isDemo() && !existsSync(SAMPLE_MARKER) && (await isEmptyInstallation());
}

export async function loadSampleData(): Promise<void> {
  if (!(await canLoadSampleData())) throw new Error("Beispieldaten gehen nur in einer leeren Installation.");
  // Leere Firmendaten (etwa nach einem Speichern ohne Namen) ersetzen, sonst blieben sie stehen
  await db.companySettings.deleteMany();
  ensureFileDirs();
  await seedAll(db);
  await mkdir(CONFIG_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(SAMPLE_MARKER, JSON.stringify({ loadedAt: new Date().toISOString() }));
}

export async function removeSampleData(): Promise<void> {
  if (!hasSampleData()) throw new Error("Es sind keine Beispieldaten geladen.");
  await wipeDatabase();
  clearFiles();
  rmSync(SAMPLE_MARKER, { force: true });
  // „Erste Schritte“ wieder zeigen, falls sie während der Beispieldaten ausgeblendet wurden
  rmSync(CHECKLIST_FILE, { force: true });
}
