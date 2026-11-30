import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decryptBuffer } from "@/lib/server/backup-crypto";
import { fakeS3, fakeSftp, fakeWebdav } from "@/test/fake-backup-servers";
import { unzip } from "@/test/unzip";
import { readBackupSchedule, scheduleView, writeBackupSchedule, type TargetConfig } from "../scheduled-backup/config";
import { runScheduledBackup } from "../scheduled-backup/run";
import { createTarget } from "../scheduled-backup/targets";

/**
 * Sicherung nach Zeitplan in Ziele im Netz, jeweils gegen eine kleine Gegenstelle im Test: komplette Sicherung,
 * entschlüsselbar, Aufräumen lässt fremde Dateien stehen, Zugangsdaten bleiben aus der Oberfläche heraus.
 */
const PASS = "Netz-Passwort-2026";
const schedule = (target: TargetConfig, keep = 2) => writeBackupSchedule({ enabled: true, frequency: "daily", hour: 3, keep, target, passphrase: PASS });
const day = (d: number) => new Date(`2026-11-${String(d).padStart(2, "0")}T02:00:00Z`);
const hasDb = async (bytes: Uint8Array) => [...unzip(await decryptBuffer(bytes, PASS)).keys()].includes("storage/db/database.db");

afterAll(() => writeBackupSchedule({ enabled: false, frequency: "daily", hour: 3, keep: 14, target: { type: "folder", folder: "" }, passphrase: null }));

describe("WebDAV", () => {
  let dav: Awaited<ReturnType<typeof fakeWebdav>>;
  beforeAll(async () => (dav = await fakeWebdav()));
  afterAll(() => dav.close());

  it("legt den Ordner an, sichert, räumt auf", async () => {
    expect(await createTarget({ type: "webdav", url: dav.url, username: "user", password: "falsch" }).check()).toMatchObject({ ok: false, error: /Anmeldung abgelehnt/ });
    schedule({ type: "webdav", url: dav.url, username: "user", password: "pass" });
    expect(scheduleView(readBackupSchedule()).target).toEqual({ type: "webdav", url: dav.url, username: "user", hasPassword: true });
    dav.files.set("notiz.txt", Buffer.from("bleibt"));
    for (const d of [1, 2, 3]) expect(await runScheduledBackup(day(d))).toMatchObject({ ok: true });
    expect([...dav.files.keys()].sort()).toEqual(["notiz.txt", "quittiert-backup-2026-11-02_0300.zip.enc", "quittiert-backup-2026-11-03_0300.zip.enc"]);
    expect(await hasDb(dav.files.get("quittiert-backup-2026-11-03_0300.zip.enc")!)).toBe(true);
  });
});

describe("S3", () => {
  let s3: Awaited<ReturnType<typeof fakeS3>>;
  beforeAll(async () => (s3 = await fakeS3()));
  afterAll(() => s3.close());

  it("sichert in den Ordner im Bucket und räumt dort auf", async () => {
    const base = { type: "s3" as const, endpoint: s3.endpoint, region: "eu-central-1", prefix: "quittiert", accessKeyId: "AKIDTEST", secretAccessKey: "geheim", pathStyle: true };
    expect(await createTarget({ ...base, bucket: "gibtsnicht" }).check()).toMatchObject({ ok: false, error: /Bucket/ });
    schedule({ ...base, bucket: s3.bucket });
    expect(JSON.stringify(scheduleView(readBackupSchedule()))).not.toContain("geheim");
    s3.objects.set("anderes/datei.txt", Buffer.from("bleibt"));
    for (const d of [4, 5, 6]) expect(await runScheduledBackup(day(d))).toMatchObject({ ok: true });
    expect([...s3.objects.keys()].sort()).toEqual(["anderes/datei.txt", "quittiert/quittiert-backup-2026-11-05_0300.zip.enc", "quittiert/quittiert-backup-2026-11-06_0300.zip.enc"]);
    expect(await hasDb(s3.objects.get("quittiert/quittiert-backup-2026-11-06_0300.zip.enc")!)).toBe(true);
  });
});

describe("SFTP", () => {
  const root = mkdtempSync(path.join(tmpdir(), "mb-sftp-"));
  let sftp: Awaited<ReturnType<typeof fakeSftp>>;
  beforeAll(async () => (sftp = await fakeSftp(root)));
  afterAll(async () => {
    await sftp.close();
    rmSync(root, { recursive: true, force: true });
  });

  it("merkt sich den Server-Schlüssel, sichert und lehnt einen fremden Schlüssel ab", async () => {
    const base = { type: "sftp" as const, host: "127.0.0.1", port: sftp.port, username: "user", privateKey: null, path: "sicherungen/quittiert", hostKey: null };
    expect(await createTarget({ ...base, password: "falsch" }).check()).toMatchObject({ ok: false, error: /Anmeldung abgelehnt/ });
    const check = await createTarget({ ...base, password: "pass" }).check();
    expect(check).toMatchObject({ ok: true, hostKey: expect.stringMatching(/^SHA256:/) });
    const hostKey = check.ok ? check.hostKey! : null;

    schedule({ ...base, password: "pass", hostKey });
    for (const d of [7, 8, 9]) expect(await runScheduledBackup(day(d))).toMatchObject({ ok: true });
    const dir = path.join(root, "sicherungen", "quittiert");
    const files = (await import("node:fs")).readdirSync(dir).sort();
    expect(files).toEqual(["quittiert-backup-2026-11-08_0300.zip.enc", "quittiert-backup-2026-11-09_0300.zip.enc"]);
    expect(await hasDb(readFileSync(path.join(dir, files[1])))).toBe(true);

    schedule({ ...base, password: "pass", hostKey: "SHA256:einanderer" });
    const r = await runScheduledBackup(day(10));
    expect(r).toMatchObject({ ok: false, error: /anderen Schlüssel/ });
  });
});
