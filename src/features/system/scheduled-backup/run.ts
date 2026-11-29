import "server-only";
import { createWriteStream } from "node:fs";
import { rename, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { encryptChunks } from "@/lib/server/backup-crypto";
import { createBackup } from "../backup";
import { recordScheduledBackup } from "../backup-status";
import { readBackupSchedule } from "./config";
import { checkFolder, pruneBackups } from "./target";

export type RunResult = { ok: true; file: string; bytes: number; removed: number } | { ok: false; error: string };

const stampFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function stamp(d: Date) {
  const p = Object.fromEntries(stampFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}_${p.hour}${p.minute}`;
}

let running: Promise<RunResult> | null = null;

/** Eine Sicherung ins eingestellte Ziel; läuft nie doppelt (zweiter Aufruf wartet auf den ersten) */
export function runScheduledBackup(now: Date = new Date()): Promise<RunResult> {
  running ??= run(now).finally(() => {
    running = null;
  });
  return running;
}

async function run(now: Date): Promise<RunResult> {
  const s = readBackupSchedule();
  let tmp: string | null = null;
  try {
    const check = await checkFolder(s.folder);
    if (!check.ok) throw new Error(check.error);
    const folder = path.resolve(s.folder.trim());
    const name = `quittiert-backup-${stamp(now)}.zip${s.passphrase ? ".enc" : ""}`;
    tmp = path.join(folder, `.${name}.tmp`);
    const backup = await createBackup();
    const zip = backup.stream as unknown as AsyncIterable<Uint8Array>;
    await pipeline(Readable.from(s.passphrase ? encryptChunks(zip, s.passphrase) : zip), createWriteStream(tmp, { mode: 0o600 }));
    const final = path.join(folder, name);
    await rename(tmp, final); // erst vollständig, dann sichtbar
    tmp = null;
    const { size } = await stat(final);
    const removed = await pruneBackups(folder, s.keep);
    await recordScheduledBackup(null, now);
    return { ok: true, file: name, bytes: size, removed: removed.length };
  } catch (e) {
    if (tmp) await unlink(tmp).catch(() => {});
    const error = e instanceof Error ? e.message : String(e);
    await recordScheduledBackup(error, now).catch((err) => console.error("Status der Sicherung nicht gespeichert", err));
    console.error("Sicherung nach Zeitplan fehlgeschlagen:", error);
    return { ok: false, error };
  }
}
