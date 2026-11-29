import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * Test-Datenbanken: eigene SQLite-Dateien neben der echten, nie die echte selbst.
 *   Vitest      storage/db/test.db       (+ Dateien in storage/test-files)
 *   Playwright  storage/db/test-e2e.db   (+ Dateien in storage/test-e2e)
 * Getrennte Dateien, damit `npm test` und `npm run test:e2e` auch gleichzeitig laufen können.
 */
export const VITEST_DB_URL = "file:./storage/db/test.db";
export const VITEST_STORAGE_DIR = "./storage/test-files";
export const E2E_DB_URL = "file:./storage/db/test-e2e.db";
export const E2E_STORAGE_DIR = "./storage/test-e2e";
/** Frische Installation (erste zehn Minuten): leer, ohne Passwort und ohne Firmendaten */
export const E2E_FRESH_DB_URL = "file:./storage/db/test-e2e-frisch.db";
export const E2E_FRESH_STORAGE_DIR = "./storage/test-e2e-frisch";

const fileOf = (url: string) => path.resolve(process.cwd(), url.replace(/^file:/, "").split("?")[0]);

/** Bricht ab, wenn eine URL auf die echte Datenbank zeigt oder nicht nach Test-Datenbank aussieht. */
export function assertTestDatabase(url: string | undefined): string {
  if (!url?.startsWith("file:")) throw new Error(`Tests brauchen eine SQLite-Testdatenbank, nicht ${url ?? "(leer)"}`);
  const file = fileOf(url);
  if (path.basename(file) === "database.db" || !/^test[\w-]*\.db$/.test(path.basename(file)))
    throw new Error(`Abbruch: ${file} ist keine Test-Datenbank. Tests dürfen die echte Datenbank nie berühren.`);
  return file;
}

/** Testdatenbank löschen, Ordner anlegen und alle Migrationen frisch einspielen. */
export function freshTestDatabase(url: string, storageDir: string) {
  const file = assertTestDatabase(url);
  removeTestDatabase(url, storageDir);
  mkdirSync(path.dirname(file), { recursive: true });
  mkdirSync(path.resolve(storageDir), { recursive: true });
  execFileSync("npx", ["prisma", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
  return file;
}

export function removeTestDatabase(url: string, storageDir: string) {
  const file = assertTestDatabase(url);
  for (const suffix of ["", "-journal", "-wal", "-shm"]) rmSync(file + suffix, { force: true });
  const dir = path.resolve(storageDir);
  if (!/storage[\\/]test[\w-]*$/.test(dir)) throw new Error(`Abbruch: ${dir} ist kein Test-Speicherordner`);
  rmSync(dir, { recursive: true, force: true });
}
