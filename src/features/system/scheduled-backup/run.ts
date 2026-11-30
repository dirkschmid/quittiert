import "server-only";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { encryptChunks } from "@/lib/server/backup-crypto";
import { createBackup } from "../backup";
import { recordScheduledBackup } from "../backup-status";
import { hasTarget, readBackupSchedule } from "./config";
import { createTarget, pruneBackups } from "./targets";
import { failure } from "./targets/types";

export type RunResult = { ok: true; file: string; bytes: number; removed: number; target: string } | { ok: false; error: string };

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

/**
 * Erst die vollständige (verschlüsselte) Sicherung als Datei im Temp-Ordner, dann ins Ziel: So kennt jedes Ziel
 * die Größe, und ein Abbruch beim Hochladen hinterlässt im Ziel nichts Halbes.
 */
async function run(now: Date): Promise<RunResult> {
  const s = readBackupSchedule();
  const work = await mkdtemp(path.join(tmpdir(), "quittiert-sicherung-"));
  try {
    if (!hasTarget(s.target)) throw new Error("Kein Ziel eingestellt.");
    const target = createTarget(s.target);
    // Ziel vorab prüfen (legt den Ordner an, testet Anmeldung und Schreibrecht), damit nichts umsonst entsteht
    const check = await target.check();
    if (!check.ok) throw new Error(check.error);
    const name = `quittiert-backup-${stamp(now)}.zip${s.passphrase ? ".enc" : ""}`;
    const file = path.join(work, name);
    const backup = await createBackup();
    const zip = backup.stream as unknown as AsyncIterable<Uint8Array>;
    await pipeline(Readable.from(s.passphrase ? encryptChunks(zip, s.passphrase) : zip), createWriteStream(file, { mode: 0o600 }));
    const { size } = await stat(file);
    await target.put(file, name, size);
    const removed = await pruneBackups(target, s.keep);
    await recordScheduledBackup(null, now);
    return { ok: true, file: name, bytes: size, removed: removed.length, target: target.label };
  } catch (e) {
    const error = failure(e);
    await recordScheduledBackup(error, now).catch((err) => console.error("Status der Sicherung nicht gespeichert", err));
    console.error("Sicherung nach Zeitplan fehlgeschlagen:", error);
    return { ok: false, error };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
