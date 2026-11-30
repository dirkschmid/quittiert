import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { decryptBuffer } from "@/lib/server/backup-crypto";
import { STORAGE_PATHS } from "@/lib/server/storage-root";
import { unzip } from "@/test/unzip";
import { readBackupStatus } from "../backup-status";
import { readBackupSchedule, scheduleView, writeBackupSchedule } from "../scheduled-backup/config";
import { runScheduledBackup } from "../scheduled-backup/run";
import { checkFolder } from "../scheduled-backup/targets/folder";

/** Sicherung nach Zeitplan gegen die Testdatenbank in einen Wegwerf-Ordner */
const target = mkdtempSync(path.join(tmpdir(), "mb-ziel-"));
afterAll(() => rmSync(target, { recursive: true, force: true }));
const PASS = "Test-Passwort-2026";

describe("Sicherung nach Zeitplan", () => {
  it("prüft das Ziel", async () => {
    expect((await checkFolder("relativ/ordner")).ok).toBe(false);
    expect((await checkFolder(STORAGE_PATHS.uploads)).ok).toBe(false);
    expect(await checkFolder(path.join(target, "neu"))).toMatchObject({ ok: true });
  });

  it("legt eine verschlüsselte, vollständige Sicherung ab und merkt sich das", async () => {
    writeBackupSchedule({ enabled: true, frequency: "daily", hour: 3, keep: 2, target: { type: "folder", folder: target }, passphrase: PASS });
    expect(scheduleView(readBackupSchedule())).not.toHaveProperty("passphrase");
    const r = await runScheduledBackup(new Date("2026-11-19T02:00:00Z"));
    expect(r).toMatchObject({ ok: true, file: "quittiert-backup-2026-11-19_0300.zip.enc" });
    const zip = await decryptBuffer(readFileSync(path.join(target, "quittiert-backup-2026-11-19_0300.zip.enc")), PASS);
    expect([...unzip(zip).keys()]).toContain("storage/db/database.db");
    expect(readdirSync(target).filter((f) => f.endsWith(".tmp"))).toEqual([]);
    const s = await readBackupStatus();
    expect(s.lastScheduledAt).toBe("2026-11-19T02:00:00.000Z");
    expect(s.lastScheduledError).toBeNull();
  });

  it("behält nur die neuesten und lässt fremde Dateien in Ruhe", async () => {
    writeFileSync(path.join(target, "eigene-notiz.txt"), "bleibt");
    await runScheduledBackup(new Date("2026-11-20T02:00:00Z"));
    await runScheduledBackup(new Date("2026-11-21T02:00:00Z"));
    const files = readdirSync(target).sort();
    expect(files).toEqual(["eigene-notiz.txt", "neu", "quittiert-backup-2026-11-20_0300.zip.enc", "quittiert-backup-2026-11-21_0300.zip.enc"]);
  });

  it("ohne Passwort als ZIP, Fehler landen im Status", async () => {
    writeBackupSchedule({ enabled: true, frequency: "daily", hour: 3, keep: 5, target: { type: "folder", folder: target }, passphrase: null });
    const r = await runScheduledBackup(new Date("2026-11-22T02:00:00Z"));
    expect(r).toMatchObject({ ok: true, file: "quittiert-backup-2026-11-22_0300.zip" });
    expect(readFileSync(path.join(target, "quittiert-backup-2026-11-22_0300.zip")).subarray(0, 2).toString()).toBe("PK");

    writeBackupSchedule({ enabled: true, frequency: "daily", hour: 3, keep: 5, target: { type: "folder", folder: "nicht/absolut" }, passphrase: null });
    const bad = await runScheduledBackup(new Date("2026-11-23T02:00:00Z"));
    expect(bad.ok).toBe(false);
    const s = await readBackupStatus();
    expect(s.lastScheduledAttemptAt).toBe("2026-11-23T02:00:00.000Z");
    expect(s.lastScheduledError).toMatch(/vollständigen Pfad/);
    expect(s.lastScheduledAt).toBe("2026-11-22T02:00:00.000Z");
    expect(existsSync(path.join(target, "nicht"))).toBe(false);
    writeBackupSchedule({ enabled: false, frequency: "daily", hour: 3, keep: 14, target: { type: "folder", folder: "" }, passphrase: null });
  });
});
