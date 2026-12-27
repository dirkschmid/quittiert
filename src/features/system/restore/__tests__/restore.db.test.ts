import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Eigene Datenbank und eigener Speicherordner: Der Tausch ersetzt beides und darf die gemeinsame Testdatenbank nicht anfassen
const T = vi.hoisted(() => {
  const previous = { dir: process.env.STORAGE_DIR, url: process.env.DATABASE_URL };
  const dir = "./storage/test-zurueckspielen";
  // Im eigenen Ordner: safe-migrate.js legt Kopien neben die Datenbank und löscht dort alte, in storage/db/backups wären es echte
  const url = `file:${dir}/db/test.db`;
  process.env.STORAGE_DIR = dir;
  process.env.DATABASE_URL = url;
  // db.ts merkt sich die Verbindung außerhalb des Produktivbetriebs am Prozess, den sich alle Datenbanktests teilen
  const shared = globalThis as { prisma?: unknown };
  const client = shared.prisma;
  delete shared.prisma;
  return { url, dir, previous, shared, client };
});
vi.mock("next/cache", () => ({ refresh: () => {} }));

import { db } from "@/lib/db";
import { createZip } from "@/lib/zip";
import { encryptChunks } from "@/lib/server/backup-crypto";
import { writeArchiveFile } from "@/lib/server/document-archive";
import { sqliteFilePath, STORAGE_PATHS } from "@/lib/server/storage-root";
import { storeReceiptFile } from "@/lib/server/receipt-storage";
import { SAMPLE_MARKER } from "@/features/sample-data/sample-data";
import { createBackup } from "@/features/system/backup";
import { freshTestDatabase, removeTestDatabase } from "@/test/test-db";
import { streamToBytes, unzip } from "@/test/unzip";
import { bringUpToDate } from "../database";
import { applyRestore, deletePreviousState, discardRestore, prepareRestore, previousStates, receiveChunk, recoverInterruptedRestore, undoRestore, type RestorePreview } from "../restore";

const MIGRATIONS = path.resolve("prisma/migrations");
const pdf = new TextEncoder().encode("%PDF-1.4 Beispielbeleg für das Zurückspielen, äöüß €");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
let tmp = "";
let n = 0;

async function send(bytes: Uint8Array, size = 1000) {
  const id = `test-${String(++n).padStart(8, "0")}`;
  for (let i = 0; i < bytes.length; i += size) await receiveChunk(id, i, bytes.length, bytes.subarray(i, i + size));
  return id;
}
async function ready(bytes: Uint8Array, passphrase?: string): Promise<RestorePreview> {
  const r = await prepareRestore(await send(bytes, 500_000), passphrase);
  if (r.state !== "ready") throw new Error("Passwort erwartet");
  return r.preview;
}
const backup = async () => streamToBytes((await createBackup()).stream);
const invoice = async (number: string) => {
  const d = await db.document.create({ data: { type: "INVOICE", number, grossTotal: 119 } });
  await db.document.update({ where: { id: d.id }, data: { finalizedAt: new Date() } });
  return d.id;
};
const numbers = async () => (await db.document.findMany({ orderBy: { number: "asc" } })).map((d) => d.number);

beforeAll(async () => {
  tmp = mkdtempSync(path.join(tmpdir(), "mb-zurueck-"));
  freshTestDatabase(T.url, T.dir);
  await db.companySettings.create({ data: { id: 1, companyName: "Testfirma", street: "Weg 1", zip: "10115", city: "Berlin" } });
  const id = await invoice("R-1");
  const a = await writeArchiveFile(2031, "R-1", "pdf", pdf);
  await db.document.update({ where: { id }, data: { archivedPdfPath: a.rel, archivedPdfSha256: a.sha256 } });
});
beforeEach(() => rmSync(path.join(T.dir, "wiederherstellung"), { recursive: true, force: true }));
afterAll(async () => {
  await db.$disconnect();
  removeTestDatabase(T.url, T.dir);
  rmSync(tmp, { recursive: true, force: true });
  if (T.client) T.shared.prisma = T.client;
  else delete T.shared.prisma;
  process.env.STORAGE_DIR = T.previous.dir;
  process.env.DATABASE_URL = T.previous.url;
});

describe("Sicherung zurückspielen", () => {
  it("zeigt, was verloren ginge, tauscht die Daten und geht wieder rückgängig zu machen", async () => {
    const zip = await backup();
    await invoice("R-2");
    const rel = await storeReceiptFile(pdf, "application/pdf");
    await db.receipt.create({ data: { fileName: "b.pdf", filePath: rel, fileSha256: sha(pdf), mimeType: "application/pdf", fileSize: pdf.length } });

    const p = await ready(zip);
    expect(p.missing).toEqual({ documents: ["R-2"], receipts: 1 });
    expect(p).toMatchObject({ brokenFiles: 0, migrated: 0, backup: { company: "Testfirma", invoices: 1, receipts: 0, lastInvoice: "R-1" }, now: { invoices: 2, receipts: 1, lastInvoice: "R-2" } });
    // Geprüft ist noch nicht getauscht
    expect(await numbers()).toEqual(["R-1", "R-2"]);

    await applyRestore(p.id);
    expect(await numbers()).toEqual(["R-1"]);
    expect(existsSync(path.join(STORAGE_PATHS.receipts, rel))).toBe(false);
    expect(readFileSync(path.join(STORAGE_PATHS.archive, "2031/R-1.pdf")).equals(Buffer.from(pdf))).toBe(true);
    expect(existsSync(path.join(T.dir, "wiederherstellung"))).toBe(false);
    expect(await db.changeLog.findFirst({ where: { action: "restore" } })).toMatchObject({ entity: "system", channel: "Datensicherung" });
    // Schreiben geht, der GoBD-Schutz gilt weiter
    await db.customer.create({ data: { customerNumber: "K-1", companyName: "Nach dem Zurückspielen" } });
    await expect(db.document.updateMany({ data: { grossTotal: 1 } })).rejects.toThrow();

    const [before] = previousStates();
    expect(before).toMatchObject({ company: "Testfirma", invoices: 2, receipts: 1 });
    await undoRestore(before.id);
    expect(await numbers()).toEqual(["R-1", "R-2"]);
    expect(existsSync(path.join(STORAGE_PATHS.receipts, rel))).toBe(true);
    expect(await db.customer.count()).toBe(0);
    expect(previousStates()).toHaveLength(1);
  });

  it("nimmt die Markierung der Beispieldaten mit, damit echte Daten nicht als Beispiel gelten", async () => {
    const zip = await backup();
    mkdirSync(path.dirname(SAMPLE_MARKER), { recursive: true });
    writeFileSync(SAMPLE_MARKER, "{}");
    await applyRestore((await ready(zip)).id);
    expect(existsSync(SAMPLE_MARKER)).toBe(false);
    await undoRestore(previousStates()[0].id);
    expect(existsSync(SAMPLE_MARKER)).toBe(true);
    rmSync(SAMPLE_MARKER);
  });

  it("löscht aufgehobene Stände nie von selbst, nur auf Wunsch", async () => {
    const zip = await backup();
    const before = previousStates().length;
    for (let i = 0; i < 3; i++) await applyRestore((await ready(zip)).id);
    expect(previousStates()).toHaveLength(before + 3);
    for (const s of previousStates()) await deletePreviousState(s.id);
    expect(previousStates()).toEqual([]);
    await expect(deletePreviousState("../../db")).rejects.toThrow(/nicht mehr da/);
  });

  it("fragt neu nach, wenn seit der Prüfung etwas dazugekommen ist", async () => {
    const p = await ready(await backup());
    await invoice("R-3");
    expect((await applyRestore(p.id)).changed?.missing.documents).toEqual(["R-3"]);
    expect(await numbers()).toContain("R-3");
    expect((await applyRestore(p.id)).changed).toBeNull();
    expect(await numbers()).not.toContain("R-3");
    await undoRestore(previousStates()[0].id);
    expect(await numbers()).toContain("R-3");
  });

  it("wartet, solange eine Sicherung läuft", async () => {
    const p = await ready(await backup());
    const running = await createBackup();
    await expect(applyRestore(p.id)).rejects.toThrow(/läuft eine Sicherung/);
    await running.stream.cancel();
    await applyRestore(p.id);
  });

  it.each([
    ["nach dem Wegstellen der alten Daten", 0, "safe-migrate"],
    ["mit halb eingesetzten neuen Daten", 2, "safe-migrate"],
    ["ohne safe-migrate, durch die App selbst", 2, "app"],
  ])("nimmt einen Absturz mitten im Tausch beim nächsten Start zurück: %s", async (_label, inserted, by) => {
    const before = await numbers();
    const realCopies = () => (existsSync("storage/db/backups") ? readdirSync("storage/db/backups") : []);
    const copiesBefore = realCopies();
    const file = sqliteFilePath()!;
    const root = path.resolve(T.dir);
    const old = path.join(root, "vorher", "absturz");
    const stage = path.join(root, "wiederherstellung", "neu");
    await ready(await backup());
    await db.$disconnect();
    const away = [[file, path.join(old, "db/database.db")], [STORAGE_PATHS.uploads, path.join(old, "uploads")], [STORAGE_PATHS.archive, path.join(old, "archive")]];
    const into = [[path.join(stage, "db/database.db"), file], [path.join(stage, "uploads"), STORAGE_PATHS.uploads], [path.join(stage, "archive"), STORAGE_PATHS.archive]];
    writeFileSync(path.join(root, "tausch.json"), JSON.stringify({ old, away, into }));
    mkdirSync(path.join(old, "db"), { recursive: true });
    for (const [from, to] of [...away, ...into.slice(0, inserted)]) renameSync(from, to);
    if (by === "app") recoverInterruptedRestore();
    else execFileSync("node", ["scripts/safe-migrate.js"], { env: { ...process.env, STORAGE_DIR: T.dir, DATABASE_URL: T.url }, stdio: "pipe" });
    expect(await numbers()).toEqual(before);
    expect(readFileSync(path.join(STORAGE_PATHS.archive, "2031/R-1.pdf")).equals(Buffer.from(pdf))).toBe(true);
    expect(existsSync(path.join(root, "tausch.json"))).toBe(false);
    expect(existsSync(old)).toBe(false);
    expect(realCopies()).toEqual(copiesBefore);
  });

  it("fragt bei verschlüsselten Sicherungen nach dem Passwort und lässt es noch einmal versuchen", async () => {
    const parts: Uint8Array[] = [];
    const zip = await backup();
    for await (const c of encryptChunks((async function* () { yield zip; })(), "geheim-geheim")) parts.push(c);
    const id = await send(Buffer.concat(parts), 500_000);
    expect(await prepareRestore(id)).toEqual({ state: "password" });
    expect(await prepareRestore(id, "falsch")).toEqual({ state: "password", wrong: true });
    expect(await prepareRestore(id, "geheim-geheim")).toMatchObject({ state: "ready", preview: { brokenFiles: 0 } });
  });

  it("nimmt auch eine neu gepackte Sicherung (Ordner davor, komprimiert, Beifang vom Mac)", async () => {
    const root = path.join(tmp, "gepackt", "buchhaltung-backup-2026-12-27");
    for (const [name, data] of unzip(await backup())) {
      mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      writeFileSync(path.join(root, name), data);
    }
    mkdirSync(path.join(tmp, "gepackt", "__MACOSX/storage/db"), { recursive: true });
    writeFileSync(path.join(tmp, "gepackt", "__MACOSX/storage/db/database.db"), "Beifang");
    execFileSync("zip", ["-q", "-r", "../neu.zip", "."], { cwd: path.join(tmp, "gepackt") });
    const p = await ready(new Uint8Array(readFileSync(path.join(tmp, "neu.zip"))));
    expect(p).toMatchObject({ brokenFiles: 0, backup: { company: "Testfirma" } });
    await applyRestore(p.id);
    expect((await numbers())[0]).toBe("R-1");
  });

  it("meldet fehlende und veränderte Dateien", async () => {
    const files = [...unzip(await backup())].filter(([name]) => !name.includes("uploads/")).map(([name, data]) => ({ name, data: name.endsWith("R-1.pdf") ? new TextEncoder().encode("verändert") : data }));
    expect((await ready(createZip(files))).brokenFiles).toBe(2);
  });

  it("lehnt Fremdes, Beschädigtes und gefährliche Dateinamen ab, ohne etwas zu ändern", async () => {
    const before = await numbers();
    const zip = await backup();
    const broken = zip.slice();
    broken[200] ^= 0xff;
    const files = [...unzip(zip)].map(([name, data]) => ({ name, data }));
    const outside = "storage/uploads/../../../../entkommen.txt";
    // Bliebe im Ordner, würde echte Daten aber als Beispieldaten markieren
    const marker = "storage/uploads/../beispieldaten.json";
    for (const [bytes, message] of [
      [new TextEncoder().encode("Urlaubsfoto"), /keine Sicherung von quittiert/],
      [createZip([{ name: "foto.jpg", data: pdf }]), /keine Sicherung von quittiert/],
      [createZip([{ name: "storage/db/database.db", data: pdf }]), /beschädigt/],
      [broken, /beschädigt/],
      [zip.slice(0, zip.length - 500), /beschädigt|unvollständig/],
      [createZip([...files, { name: outside, data: pdf }]), /unzulässige Dateinamen/],
      [createZip([...files, { name: marker, data: pdf }]), /unzulässige Dateinamen/],
    ] as [Uint8Array, RegExp][]) {
      await expect(ready(bytes)).rejects.toThrow(message);
      expect(existsSync(path.join(T.dir, "wiederherstellung"))).toBe(false);
    }
    expect(await numbers()).toEqual(before);
  });

  it("nimmt alles zurück, wenn der Tausch mittendrin scheitert", async () => {
    const before = await numbers();
    const states = previousStates().length;
    const p = await ready(await backup());
    const stage = path.join(T.dir, "wiederherstellung", "neu");
    chmodSync(stage, 0o500); // Belege lassen sich nicht mehr herausbewegen, die Datenbank ist da schon getauscht
    try {
      await expect(applyRestore(p.id)).rejects.toThrow(/bisherigen Daten sind unverändert/);
    } finally {
      chmodSync(stage, 0o700);
    }
    expect(await numbers()).toEqual(before);
    expect(existsSync(path.join(STORAGE_PATHS.archive, "2031/R-1.pdf"))).toBe(true);
    expect(previousStates()).toHaveLength(states);
  });

  it("räumt Reste eines abgebrochenen Vorgangs weg", async () => {
    await ready(await backup());
    await discardRestore();
    expect(existsSync(path.join(T.dir, "wiederherstellung"))).toBe(false);
  });

  it("bemerkt Lücken in der Übertragung", async () => {
    await receiveChunk("test-luecke", 0, 10, new Uint8Array(4));
    await expect(receiveChunk("test-luecke", 6, 10, new Uint8Array(4))).rejects.toThrow(/unterbrochen/);
    await expect(receiveChunk("../../weg-damit", 0, 4, new Uint8Array(4))).rejects.toThrow(/fehlerhaft/);
  });
});

describe("Sicherung aus einer anderen Version", () => {
  /** Datenbank, wie sie eine ältere Version mit den ersten `count` Migrationen hatte, angelegt von Prisma selbst */
  function oldDatabase(count: number) {
    const dir = mkdtempSync(path.join(tmp, "alt-"));
    const file = path.join(dir, "alt.db");
    for (const m of readdirSync(MIGRATIONS).filter((d) => /^\d/.test(d)).sort().slice(0, count)) cpSync(path.join(MIGRATIONS, m), path.join(dir, "migrations", m), { recursive: true });
    cpSync(path.join(MIGRATIONS, "migration_lock.toml"), path.join(dir, "migrations", "migration_lock.toml"));
    writeFileSync(path.join(dir, "prisma.config.mjs"), `export default { schema: ${JSON.stringify(path.resolve("prisma/schema.prisma"))}, migrations: { path: ${JSON.stringify(path.join(dir, "migrations"))} }, datasource: { url: ${JSON.stringify(`file:${file}`)} } };`);
    execFileSync("npx", ["prisma", "migrate", "deploy", "--config", path.join(dir, "prisma.config.mjs")], { stdio: "pipe" });
    return file;
  }
  const schema = (file: string) => {
    const d = new Database(file, { readonly: true });
    try {
      return d.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name").all();
    } finally {
      d.close();
    }
  };

  it("bringt sie auf denselben Stand wie `prisma migrate deploy`", () => {
    const file = oldDatabase(36);
    const { migrated } = bringUpToDate(file, sqliteFilePath()!);
    expect(migrated).toBe(readdirSync(MIGRATIONS).filter((d) => /^\d/.test(d)).length - 36);
    expect(schema(file)).toEqual(schema(sqliteFilePath()!));
    const out = execFileSync("npx", ["prisma", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: `file:${file}` }, encoding: "utf8" });
    expect(out).toMatch(/No pending migrations/);
  }, 60_000);

  it("stellt fehlenden GoBD-Schutz wieder her", () => {
    const file = path.join(tmp, "ohne-schutz.db");
    cpSync(sqliteFilePath()!, file);
    const d = new Database(file);
    const { name } = d.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' LIMIT 1").get() as { name: string };
    d.exec(`DROP TRIGGER "${name}"`);
    d.close();
    bringUpToDate(file, sqliteFilePath()!);
    expect(schema(file)).toEqual(schema(sqliteFilePath()!));
  });

  it("verweist bei einer neueren Version aufs Aktualisieren", () => {
    const file = path.join(tmp, "neuer.db");
    cpSync(sqliteFilePath()!, file);
    const d = new Database(file);
    d.exec(`UPDATE "_prisma_migrations" SET migration_name = '20990101000000_zukunft' WHERE rowid = 1`);
    d.close();
    expect(() => bringUpToDate(file, sqliteFilePath()!)).toThrow(/neueren Version/);
  });
});
