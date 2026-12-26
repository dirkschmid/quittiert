import "server-only";
import { APP_NAME } from "@/lib/brand";
import { createReadStream } from "node:fs";
import { readdir, rm, mkdtemp, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { STORAGE_PATHS, sqliteFilePath } from "@/lib/server/storage-root";
import { startBackup } from "./backup-lock";
import { toReadableStream, zipChunks, type ZipStreamEntry } from "@/lib/zip";

const SKIP = new Set([".DS_Store", ".gitkeep", "Thumbs.db"]);

async function filesUnder(root: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (dir: string) => {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      if (SKIP.has(e.name)) continue;
      const abs = path.join(/* turbopackIgnore: true */ dir, e.name);
      if (e.isDirectory()) await walk(abs);
      else if (e.isFile()) out.push(abs);
    }
  };
  await walk(root);
  return out.sort();
}

const fileBlocks = (abs: string) => () => createReadStream(abs) as AsyncIterable<Uint8Array>;

/**
 * Vollständige Sicherung als ZIP-Strom: konsistente Kopie der SQLite-Datenbank (VACUUM INTO, auch bei laufendem
 * Betrieb), alle Uploads (Belege, Logos) und das GoBD-Archiv (festgeschriebene PDFs, XRechnungen, Mahnungen).
 * Die Dateien werden Block für Block gelesen und gleich weitergereicht, nichts davon liegt komplett im Speicher.
 * Pfade im ZIP entsprechen dem Projektordner, zurück geht es in der App (restore/restore.ts) oder von Hand durch Entpacken.
 * Der Zwischenordner mit der Datenbankkopie wird gelöscht, sobald der Strom zu Ende ist oder abgebrochen wird.
 */
export async function createBackup() {
  const dbFile = sqliteFilePath();
  if (!dbFile) throw new Error("Backup unterstützt nur SQLite");
  const finished = startBackup();
  const tmp = await mkdtemp(path.join(tmpdir(), "mb-backup-")).catch((e) => {
    finished();
    throw e;
  });
  try {
    const snapshot = path.join(tmp, "database.db");
    await db.$executeRawUnsafe(`VACUUM INTO '${snapshot.replace(/'/g, "''")}'`);
    const entries: ZipStreamEntry[] = [{ name: "storage/db/database.db", data: fileBlocks(snapshot) }];
    let uploads = 0;
    let archive = 0;
    for (const [root, prefix] of [
      [STORAGE_PATHS.uploads, "storage/uploads"],
      [STORAGE_PATHS.archive, "storage/archive"],
    ] as const) {
      for (const abs of await filesUnder(root)) {
        entries.push({ name: `${prefix}/${path.relative(root, abs).split(path.sep).join("/")}`, data: fileBlocks(abs), date: (await stat(abs)).mtime });
        if (prefix.endsWith("uploads")) uploads++;
        else archive++;
      }
    }
    const today = new Date();
    entries.push({
      name: "LIESMICH.txt",
      data: new TextEncoder().encode(
        [
          `Datensicherung von ${APP_NAME} vom ${formatDate(today)}, ${today.toLocaleTimeString("de-DE")}`,
          "",
          `storage/db/database.db   Datenbank (konsistente Kopie)`,
          `storage/uploads/         ${uploads} Dateien (Belege, Logos)`,
          `storage/archive/         ${archive} Dateien (festgeschriebene Rechnungen, XRechnungen, Mahnungen)`,
          "",
          "Zurückspielen (geht auf jedem Server, auch auf einem neuen):",
          "1. In quittiert Einstellungen öffnen, dann Datensicherung & System.",
          "   Bei einer neuen Installation steht der Knopf schon auf der Seite „Einrichten“.",
          "2. „Sicherung zurückspielen“ wählen und diese ZIP-Datei aussuchen. Nicht vorher entpacken.",
          "3. quittiert prüft die Datei und zeigt, was drinsteckt. Erst nach deiner Bestätigung werden die Daten getauscht.",
          "",
          "Von Hand, wenn du selbst Zugriff auf den Server hast:",
          "Server stoppen, den Ordner storage/ umbenennen, das ZIP im Projektordner entpacken, Server mit `npm start` starten.",
          "",
          "Aufbewahrung: Rechnungen und Belege 8 Jahre, Bücher und Aufzeichnungen 10 Jahre, Geschäftsbriefe 6 Jahre (§ 147 AO).",
        ].join("\r\n"),
      ),
    });
    async function* run() {
      try {
        yield* zipChunks(entries);
      } finally {
        finished();
        await rm(tmp, { recursive: true, force: true });
      }
    }
    return { stream: toReadableStream(run()), fileName: `buchhaltung-backup-${today.toISOString().slice(0, 10)}.zip`, counts: { uploads, archive } };
  } catch (e) {
    finished();
    await rm(tmp, { recursive: true, force: true });
    throw e;
  }
}
