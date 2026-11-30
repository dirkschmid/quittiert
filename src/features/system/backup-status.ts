import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ROOT } from "@/lib/server/storage-root";
import type { BackupStatus } from "./backup-alarm";

/**
 * Merkt sich, wann die Daten zuletzt gesichert wurden. Eine kleine Datei im Daten-Ordner
 * (nicht in der Datenbank, dann braucht es keine Migration). Sie gehört bewusst nicht in die Sicherung:
 * nach einer Wiederherstellung soll die App wieder auf eine frische Sicherung dringen.
 */
const FILE = path.join(/* turbopackIgnore: true */ STORAGE_ROOT, "backup-status.json");

const iso = (v: unknown) => (typeof v === "string" && Number.isFinite(new Date(v).getTime()) ? v : null);

export async function readBackupStatus(): Promise<Required<BackupStatus>> {
  try {
    const raw = JSON.parse(await readFile(FILE, "utf8")) as Record<string, unknown>;
    return {
      lastPullAt: iso(raw.lastPullAt),
      lastDownloadAt: iso(raw.lastDownloadAt),
      lastScheduledAt: iso(raw.lastScheduledAt),
      lastScheduledAttemptAt: iso(raw.lastScheduledAttemptAt),
      lastScheduledError: typeof raw.lastScheduledError === "string" ? raw.lastScheduledError : null,
    };
  } catch {
    return { lastPullAt: null, lastDownloadAt: null, lastScheduledAt: null, lastScheduledAttemptAt: null, lastScheduledError: null };
  }
}

async function writeStatus(status: BackupStatus) {
  await mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(status));
  await rename(tmp, FILE); // atomar: nie eine halb geschriebene Datei
}

/** pull = automatischer Abruf mit Backup-Schlüssel, download = von Hand in der angemeldeten App */
export async function recordBackup(kind: "pull" | "download", now: Date = new Date()): Promise<void> {
  const status = await readBackupStatus();
  if (kind === "pull") status.lastPullAt = now.toISOString();
  else status.lastDownloadAt = now.toISOString();
  await writeStatus(status);
}

/** Ergebnis einer Sicherung nach Zeitplan: error null heißt gelungen */
export async function recordScheduledBackup(error: string | null, now: Date = new Date()): Promise<void> {
  const status = await readBackupStatus();
  status.lastScheduledAttemptAt = now.toISOString();
  status.lastScheduledError = error;
  if (!error) status.lastScheduledAt = now.toISOString();
  await writeStatus(status);
}
