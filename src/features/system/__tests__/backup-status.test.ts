import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { STORAGE_ROOT } from "@/lib/server/storage-root";
import { readBackupStatus, recordBackup } from "../backup-status";

/** Die Status-Datei liegt im Test-Speicherordner (STORAGE_DIR aus der Vitest-Konfiguration), nie im echten storage/. */
const FILE = path.join(STORAGE_ROOT, "backup-status.json");
const reset = () => rmSync(FILE, { force: true });
beforeEach(reset);
afterEach(reset);

const NO_SCHEDULE = { lastScheduledAt: null, lastScheduledAttemptAt: null, lastScheduledError: null };

describe("Backup-Status", () => {
  it("liegt im Test-Ordner und nicht im echten storage/", () => {
    expect(path.basename(STORAGE_ROOT)).toMatch(/^test/);
  });

  it("ohne Datei: noch nie gesichert", async () => {
    expect(await readBackupStatus()).toEqual({ lastPullAt: null, lastDownloadAt: null, ...NO_SCHEDULE });
  });

  it("merkt sich Abruf und Download getrennt", async () => {
    await recordBackup("pull", new Date("2026-11-14T02:17:00Z"));
    await recordBackup("download", new Date("2026-11-15T09:00:00Z"));
    expect(await readBackupStatus()).toEqual({ lastPullAt: "2026-11-14T02:17:00.000Z", lastDownloadAt: "2026-11-15T09:00:00.000Z", ...NO_SCHEDULE });
  });

  it("ein neuer Abruf überschreibt nur den Abruf", async () => {
    await recordBackup("download", new Date("2026-11-10T08:00:00Z"));
    await recordBackup("pull", new Date("2026-11-11T02:17:00Z"));
    await recordBackup("pull", new Date("2026-11-12T02:17:00Z"));
    expect(await readBackupStatus()).toEqual({ lastPullAt: "2026-11-12T02:17:00.000Z", lastDownloadAt: "2026-11-10T08:00:00.000Z", ...NO_SCHEDULE });
  });

  it("eine beschädigte Datei gilt als „noch nie“ und wird beim nächsten Speichern ersetzt", async () => {
    mkdirSync(STORAGE_ROOT, { recursive: true });
    writeFileSync(FILE, "{ das ist kein json");
    expect(await readBackupStatus()).toEqual({ lastPullAt: null, lastDownloadAt: null, ...NO_SCHEDULE });
    await recordBackup("pull", new Date("2026-11-15T02:17:00Z"));
    expect((await readBackupStatus()).lastPullAt).toBe("2026-11-15T02:17:00.000Z");
  });

  it("unsinnige Werte in der Datei werden verworfen", async () => {
    mkdirSync(STORAGE_ROOT, { recursive: true });
    writeFileSync(FILE, JSON.stringify({ lastPullAt: 42, lastDownloadAt: "gestern" }));
    expect(await readBackupStatus()).toEqual({ lastPullAt: null, lastDownloadAt: null, ...NO_SCHEDULE });
  });
});
