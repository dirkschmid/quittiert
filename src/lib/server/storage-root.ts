import path from "node:path";

/**
 * Zentrale Ablage aller Laufzeitdaten. Nichts davon gehört ins Repository (siehe .gitignore),
 * nur die Ordnerstruktur ist über .gitkeep versioniert.
 *
 *   storage/db/                SQLite-Datenbank (DATABASE_URL)
 *   storage/uploads/receipts/  Original-Belege (GoBD: unverändert, SHA-256 in der DB)
 *   storage/uploads/logos/     Logos der Dokumentvorlagen
 *   storage/archive/           festgeschriebene Rechnungen als PDF/XML (GoBD-Archiv)
 *   storage/cache/             wiederherstellbare Daten, z. B. OCR-Sprachpakete
 *
 * STORAGE_DIR verlegt alles außer der Datenbank woandershin (Volume, Tests).
 * Ohne Server-only-Guard, damit auch `npm run setup` die Pfade nutzen kann.
 */
export const STORAGE_ROOT = path.resolve(process.env.STORAGE_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "storage"));

export const STORAGE_PATHS = {
  uploads: path.join(STORAGE_ROOT, "uploads"),
  receipts: path.join(STORAGE_ROOT, "uploads", "receipts"),
  logos: path.join(STORAGE_ROOT, "uploads", "logos"),
  archive: path.join(STORAGE_ROOT, "archive"),
  cache: path.join(STORAGE_ROOT, "cache"),
} as const;

/** Standard-Datenbank, wenn DATABASE_URL fehlt. Relativ zum Projektordner, wie bei der Prisma-CLI. */
export const DEFAULT_DATABASE_URL = "file:./storage/db/database.db";

/** Absoluter Pfad der SQLite-Datei aus einer `file:`-URL, sonst null (z. B. PostgreSQL). */
export function sqliteFilePath(url = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL): string | null {
  if (!url.startsWith("file:")) return null;
  const file = url.slice("file:".length).split("?")[0];
  return file ? path.resolve(/* turbopackIgnore: true */ process.cwd(), file) : null;
}
