import { mkdirSync } from "node:fs";
import path from "node:path";
import { STORAGE_PATHS, sqliteFilePath } from "./storage-root";

let done = false;

/**
 * Legt die storage/-Ordner an, falls sie fehlen (frischer Klon, gelöschter Ordner, neues Volume).
 * Synchron und idempotent: läuft beim Serverstart (instrumentation.ts), vor der ersten
 * Datenbankverbindung (db.ts) und in `npm run setup`.
 */
export function ensureStorage() {
  if (done) return;
  const dbFile = sqliteFilePath();
  const dirs = [...Object.values(STORAGE_PATHS), ...(dbFile ? [path.dirname(dbFile)] : [])];
  for (const dir of dirs) mkdirSync(/* turbopackIgnore: true */ dir, { recursive: true });
  done = true;
}
