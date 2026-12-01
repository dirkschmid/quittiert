import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Eigene Datenbank und eigener Speicherordner: Das Zurücksetzen leert alles und darf die gemeinsame Testdatenbank nicht anfassen
const T = vi.hoisted(() => {
  const url = "file:./storage/db/test-demo.db";
  const dir = "./storage/test-demo";
  // Alle Datenbank-Tests laufen in einem Prozess: den Ordner nach diesem Test zurückstellen, sonst schreiben die folgenden hierher
  const previous = process.env.STORAGE_DIR;
  process.env.STORAGE_DIR = dir;
  return { url, dir, previous };
});

vi.mock("@/lib/db", async () => {
  const { PrismaBetterSqlite3 } = await import("@prisma/adapter-better-sqlite3");
  const { PrismaClient } = await import("@/generated/prisma/client");
  return { db: new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: T.url }) }) };
});

import { freshTestDatabase, removeTestDatabase } from "@/test/test-db";
import { db } from "@/lib/db";
import { CONFIG_DIR } from "@/lib/auth/local-auth";
import { STORAGE_PATHS } from "@/lib/server/storage-root";
import { DEMO_MARKER, resetDemo } from "../demo-reset";

beforeAll(() => {
  freshTestDatabase(T.url, T.dir);
});
afterAll(async () => {
  await db.$disconnect();
  removeTestDatabase(T.url, T.dir);
  process.env.STORAGE_DIR = T.previous;
});

const counts = async () => ({
  documents: await db.document.count(),
  customers: await db.customer.count(),
  receipts: await db.receipt.count(),
  finalized: await db.document.count({ where: { finalizedAt: { not: null } } }),
});

describe("Demo zurücksetzen", () => {
  it("löscht nichts, wenn schon Daten da sind und die Demo-Markierung fehlt (DEMO=1 an der echten Installation)", async () => {
    await db.customer.create({ data: { customerNumber: "K-12345", companyName: "Echte Kundin GmbH" } });
    await expect(resetDemo()).rejects.toThrow(/nichts gelöscht/);
    expect(await db.customer.count()).toBe(1);
    expect(existsSync(DEMO_MARKER())).toBe(false);
    await db.customer.deleteMany();
  });

  it("legt Beispieldaten an, auch mit festgeschriebenen Rechnungen", async () => {
    expect(path.resolve(STORAGE_PATHS.uploads)).toBe(path.resolve(T.dir, "uploads"));
    await resetDemo();
    const c = await counts();
    expect(c.documents).toBeGreaterThan(10);
    expect(c.customers).toBeGreaterThanOrEqual(3);
    expect(c.finalized).toBeGreaterThan(0);
    expect(existsSync(DEMO_MARKER())).toBe(true);
  });

  it("entfernt beim zweiten Mal alles von Besuchern, trotz GoBD-Schutz, und legt die Beispieldaten neu an", async () => {
    const before = await counts();
    await db.customer.create({ data: { customerNumber: "K-99999", companyName: "Besucher GmbH" } });
    mkdirSync(STORAGE_PATHS.receipts, { recursive: true });
    writeFileSync(path.join(STORAGE_PATHS.receipts, "fremd.pdf"), "x");
    mkdirSync(CONFIG_DIR, { recursive: true });
    writeFileSync(path.join(CONFIG_DIR, "sicherung.json"), "{}");

    await resetDemo();

    // Rechnungen und Belege entstehen per Zufall, Kunden sind fest
    const after = await counts();
    expect(after.customers).toBe(before.customers);
    expect(after.documents).toBeGreaterThan(10);
    expect(after.finalized).toBeGreaterThan(0);
    expect(await db.customer.findUnique({ where: { customerNumber: "K-99999" } })).toBeNull();
    expect(readdirSync(STORAGE_PATHS.receipts)).toEqual([]);
    expect(existsSync(path.join(CONFIG_DIR, "sicherung.json"))).toBe(false);
  });

  it("die GoBD-Trigger sind danach wieder aktiv", async () => {
    const finalized = await db.document.findFirstOrThrow({ where: { finalizedAt: { not: null } } });
    await expect(db.document.delete({ where: { id: finalized.id } })).rejects.toThrow();
    const triggers = await db.$queryRawUnsafe<{ n: number }[]>("SELECT count(*) AS n FROM sqlite_master WHERE type = 'trigger'");
    expect(Number(triggers[0].n)).toBeGreaterThan(0);
  });
});
