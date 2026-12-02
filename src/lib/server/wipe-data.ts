import "server-only";
import { mkdirSync, rmSync } from "node:fs";
import { db } from "@/lib/db";
import { STORAGE_PATHS } from "@/lib/server/storage-root";

/**
 * Leert jede Tabelle außer der Migrationsliste, auch festgeschriebene Dokumente. Nur für den Demo-Modus und für
 * Beispieldaten, nie für echte Buchhaltung: Die Aufrufer prüfen vorher eine Markierung.
 *
 * Die GoBD-Trigger verbieten das Löschen festgeschriebener Dokumente. Sie werden in einer Transaktion kurz entfernt und
 * mit derselben Definition wieder angelegt; schlägt etwas fehl, rollt SQLite alles zurück, auch die Trigger.
 */
export async function wipeDatabase() {
  const tables = await db.$queryRawUnsafe<{ name: string }[]>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> '_prisma_migrations'");
  const triggers = await db.$queryRawUnsafe<{ name: string; sql: string }[]>("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND sql IS NOT NULL");
  const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;
  await db.$executeRawUnsafe("PRAGMA foreign_keys = OFF");
  try {
    await db.$transaction(async (tx) => {
      for (const t of triggers) await tx.$executeRawUnsafe(`DROP TRIGGER ${quote(t.name)}`);
      for (const { name } of tables) await tx.$executeRawUnsafe(`DELETE FROM ${quote(name)}`);
      for (const t of triggers) await tx.$executeRawUnsafe(t.sql);
    });
  } finally {
    await db.$executeRawUnsafe("PRAGMA foreign_keys = ON");
  }
}

/** Uploads und Archiv löschen und die leeren Ordner neu anlegen */
export function clearFiles() {
  for (const dir of [STORAGE_PATHS.uploads, STORAGE_PATHS.archive]) rmSync(dir, { recursive: true, force: true });
  ensureFileDirs();
}

export function ensureFileDirs() {
  for (const dir of [STORAGE_PATHS.receipts, STORAGE_PATHS.logos, STORAGE_PATHS.archive]) mkdirSync(dir, { recursive: true });
}
