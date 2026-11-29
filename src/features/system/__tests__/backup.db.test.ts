import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { STORAGE_PATHS } from "@/lib/server/storage-root";
import { writeArchiveFile } from "@/lib/server/document-archive";
import { assertTestDatabase } from "@/test/test-db";
import { streamToBytes, unzip } from "@/test/unzip";
import { createBackup } from "../backup";

/**
 * Restore-Test: Eine Sicherung wird erzeugt, in einen leeren Ordner „zurückgespielt“ und geprüft:
 * Datenbank lesbar und unversehrt, Belege und Archiv byte-genau da, Prüfsummen stimmen.
 * Alles gegen die Testdatenbank und den Test-Speicherordner, nie gegen echte Daten.
 */
assertTestDatabase(process.env.DATABASE_URL!);

const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const MARKER = `Restore-Test ${Date.now()}`;
const pdf = new TextEncoder().encode("%PDF-1.4 Beispielrechnung für den Restore-Test, Umlaute äöüß €");
const receipt = new TextEncoder().encode("Beispielbeleg: Büromaterial 23,80 €");
let docId = "";
let archiveRel = "";
let archiveHash = "";
let tmp = "";
const receiptFile = path.join(STORAGE_PATHS.receipts, "restore-test-beleg.pdf");

beforeAll(async () => {
  tmp = mkdtempSync(path.join(tmpdir(), "mb-restore-"));
  const doc = await db.document.create({ data: { type: "INVOICE", subject: MARKER, grossTotal: 119 } });
  docId = doc.id;
  const a = await writeArchiveFile(2031, `RESTORE-${Date.now()}`, "pdf", pdf);
  archiveRel = a.rel;
  archiveHash = a.sha256;
  mkdirSync(STORAGE_PATHS.receipts, { recursive: true });
  writeFileSync(receiptFile, receipt);
});

afterAll(async () => {
  await db.document.deleteMany({ where: { id: docId, finalizedAt: null } });
  rmSync(receiptFile, { force: true });
  rmSync(path.join(STORAGE_PATHS.archive, archiveRel), { force: true });
  rmSync(tmp, { recursive: true, force: true });
});

describe("Datensicherung und Wiederherstellung", () => {
  it("enthält Datenbank, Belege, Archiv und Anleitung, aber keine Zwischenstände", async () => {
    const b = await createBackup();
    expect(b.fileName).toMatch(/^buchhaltung-backup-\d{4}-\d{2}-\d{2}\.zip$/);
    const files = unzip(await streamToBytes(b.stream));
    const names = [...files.keys()];
    expect(names).toContain("storage/db/database.db");
    expect(names).toContain("LIESMICH.txt");
    expect(names).toContain("storage/uploads/receipts/restore-test-beleg.pdf");
    expect(names).toContain(`storage/archive/${archiveRel}`);
    // Weder Auto-Backups noch Cache noch die Status-Datei gehören in die Sicherung
    expect(names.filter((n) => /backups|cache|backup-status/.test(n))).toEqual([]);
    expect(b.counts.uploads).toBeGreaterThanOrEqual(1);
    expect(b.counts.archive).toBeGreaterThanOrEqual(1);
  });

  it("lässt sich zurückspielen: Datenbank unversehrt, Daten und Dateien identisch", async () => {
    const files = unzip(await streamToBytes((await createBackup()).stream));

    // „Entpacken“ in einen leeren Ordner
    const restored = path.join(tmp, "storage", "db", "database.db");
    mkdirSync(path.dirname(restored), { recursive: true });
    writeFileSync(restored, files.get("storage/db/database.db")!);

    const copy = new Database(restored, { readonly: true });
    try {
      expect(copy.pragma("integrity_check", { simple: true })).toBe("ok");
      expect(copy.prepare("SELECT count(*) AS n FROM Document WHERE subject = ?").get(MARKER)).toEqual({ n: 1 });
      expect(copy.prepare("SELECT grossTotal FROM Document WHERE id = ?").get(docId)).toEqual({ grossTotal: 119 });
      // Dasselbe Schema wie das laufende System: alle Tabellen sind mit drin
      const tables = "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name";
      const live = await db.$queryRawUnsafe<{ name: string }[]>(tables);
      expect(copy.prepare(tables).all()).toEqual(live.map((t) => ({ name: t.name })));
      expect(live.length).toBeGreaterThan(10);
    } finally {
      copy.close();
    }

    // Archivierte Rechnung: gleiche Bytes, Prüfsumme wie beim Festschreiben
    const archived = files.get(`storage/archive/${archiveRel}`)!;
    expect(Buffer.from(archived).equals(Buffer.from(pdf))).toBe(true);
    expect(sha(archived)).toBe(archiveHash);
    // Beleg: gleiche Bytes
    expect(Buffer.from(files.get("storage/uploads/receipts/restore-test-beleg.pdf")!).equals(Buffer.from(receipt))).toBe(true);
  });

  it("Umlaute in Dateinamen und Inhalten überstehen die Sicherung", async () => {
    const name = `Müller-Größe-${Date.now()}.pdf`;
    const file = path.join(STORAGE_PATHS.receipts, name);
    writeFileSync(file, receipt);
    try {
      const files = unzip(await streamToBytes((await createBackup()).stream));
      expect(files.has(`storage/uploads/receipts/${name}`)).toBe(true);
    } finally {
      rmSync(file, { force: true });
    }
  });

  it("ein beschädigtes ZIP fällt beim Prüfen auf", async () => {
    const zip = new Uint8Array(await streamToBytes((await createBackup()).stream));
    // Ein Byte mitten in den Daten der ersten Datei kippen
    zip[100] = zip[100] ^ 0xff;
    expect(() => unzip(zip)).toThrow(/Prüfsumme|beschädigt/);
  });
});

describe("Datensicherung als Strom", () => {
  it("räumt den Zwischenordner auf, auch wenn der Abruf abgebrochen wird", async () => {
    const before = new Set(readdirSync(tmpdir()).filter((n) => n.startsWith("mb-backup-")));
    const b = await createBackup();
    const reader = b.stream.getReader();
    await reader.read();
    await reader.cancel();
    const leftover = readdirSync(tmpdir()).filter((n) => n.startsWith("mb-backup-") && !before.has(n));
    expect(leftover).toEqual([]);
  });

  it("räumt nach vollständigem Abruf auf", async () => {
    const before = new Set(readdirSync(tmpdir()).filter((n) => n.startsWith("mb-backup-")));
    await streamToBytes((await createBackup()).stream);
    expect(readdirSync(tmpdir()).filter((n) => n.startsWith("mb-backup-") && !before.has(n))).toEqual([]);
  });
});
