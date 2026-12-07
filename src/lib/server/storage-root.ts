import path from "node:path";

/**
 * Zentrale Ablage aller Laufzeitdaten. Nichts davon gehört ins Repository (siehe .gitignore),
 * nur die Ordnerstruktur ist über .gitkeep versioniert.
 *
 *   storage/db/                SQLite-Datenbank (DATABASE_URL, sonst hier)
 *   storage/uploads/receipts/  Original-Belege (GoBD: unverändert, SHA-256 in der DB)
 *   storage/uploads/logos/     Logos der Dokumentvorlagen
 *   storage/archive/           festgeschriebene Rechnungen als PDF/XML (GoBD-Archiv)
 *   storage/cache/             wiederherstellbare Daten, z. B. OCR-Sprachpakete
 *
 * STORAGE_DIR verlegt alles woandershin (Volume, Tests); die Datenbank folgt, solange DATABASE_URL sie nicht woanders hinlegt.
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

type Env = Readonly<Record<string, string | undefined>>;

/** Standard-Datenbank: im Speicherordner, ohne STORAGE_DIR relativ zum Projektordner (wie bei der Prisma-CLI). */
export function defaultDatabaseUrl(env: Env = process.env): string {
  const dir = env.STORAGE_DIR?.trim();
  return dir ? `file:${path.join(path.resolve(dir), "db", "database.db")}` : "file:./storage/db/database.db";
}

/**
 * Die Datenbank, die quittiert nutzt. quittiert läuft nur mit SQLite: DATABASE_URL zählt, wenn sie auf eine Datei zeigt
 * (`file:`). Fehlt sie oder zeigt sie auf etwas anderes, etwa eine PostgreSQL-Datenbank, die ein Hosting-Anbieter von
 * selbst einträgt, gilt die Datei im Speicherordner. Dieselbe Regel steht in scripts/safe-migrate.js und
 * scripts/runtime/prisma.config.mjs, die ohne Build im Container laufen.
 */
export function databaseUrl(env: Env = process.env): string {
  const url = env.DATABASE_URL?.trim();
  return url?.startsWith("file:") ? url : defaultDatabaseUrl(env);
}

/** Absoluter Pfad der SQLite-Datei aus einer `file:`-URL, sonst null. */
export function sqliteFilePath(url = databaseUrl()): string | null {
  if (!url.startsWith("file:")) return null;
  const file = url.slice("file:".length).split("?")[0];
  return file ? path.resolve(/* turbopackIgnore: true */ process.cwd(), file) : null;
}
