import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Eigene Datenbank und eigener Speicherordner: Entfernen leert alles und darf die gemeinsame Testdatenbank nicht anfassen
const T = vi.hoisted(() => {
  const url = "file:./storage/db/test-beispieldaten.db";
  const dir = "./storage/test-beispieldaten";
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
import { CHECKLIST_FILE } from "@/features/setup/checklist";
import { canLoadSampleData, hasSampleData, loadSampleData, removeSampleData, SAMPLE_MARKER } from "../sample-data";
import { convertQuoteToInvoice } from "@/features/documents/actions";
import { listProjects } from "@/features/projects/queries";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

beforeAll(() => {
  freshTestDatabase(T.url, T.dir);
});
afterAll(async () => {
  await db.$disconnect();
  removeTestDatabase(T.url, T.dir);
  process.env.STORAGE_DIR = T.previous;
});

describe("Beispieldaten in der eigenen Installation", () => {
  it("gehen nicht, sobald es echte Daten gibt, und löschen dann nichts", async () => {
    await db.companySettings.create({ data: { id: 1, companyName: "Echte Firma", street: "", zip: "", city: "" } });
    expect(await canLoadSampleData()).toBe(false);
    await expect(loadSampleData()).rejects.toThrow(/leeren Installation/);
    await db.companySettings.deleteMany();

    await db.customer.create({ data: { customerNumber: "K-12345", companyName: "Echte Kundin GmbH" } });
    expect(await canLoadSampleData()).toBe(false);
    await expect(removeSampleData()).rejects.toThrow(/keine Beispieldaten/);
    expect(await db.customer.count()).toBe(1);
    await db.customer.deleteMany();
  });

  it("lassen sich in eine leere Installation laden, auch wenn leere Firmendaten gespeichert sind", async () => {
    await db.companySettings.create({ data: { id: 1, companyName: "", street: "", zip: "", city: "" } });
    expect(await canLoadSampleData()).toBe(true);
    await loadSampleData();
    expect(hasSampleData()).toBe(true);
    expect((await db.companySettings.findUniqueOrThrow({ where: { id: 1 } })).companyName).toBe("Muster Digital GmbH");
    expect(await db.document.count({ where: { finalizedAt: { not: null } } })).toBeGreaterThan(0);
    expect(await canLoadSampleData()).toBe(false);
  });

  it("enthalten ein mehrteiliges Angebot am Projekt, das sich über mehrere Teile umwandeln lässt", async () => {
    // Gliederung aus complex-quote.ts: drei Teile, Stunden, Tagessatz, Pauschale, Richtwert, Option, laufende Kosten
    const quote = await db.document.findFirstOrThrow({ where: { type: "QUOTE", subject: "Bürgerportal Konzeption" }, include: { items: true, project: true } });
    expect(quote).toMatchObject({ status: "ACCEPTED", project: { name: "Bürgerportal Konzeption" } });
    expect(JSON.parse(quote.structure!).parts.map((p: { key: string }) => p.key)).toEqual(["A", "B", "C"]);
    expect(new Set(quote.items.map((it) => it.section))).toEqual(new Set(["A1", "A2", "B1", "B2", "B3", "C1", "C2"]));

    const project = (await listProjects()).find((p) => p.id === quote.projectId)!;
    expect(project).toMatchObject({ budgetType: "HOURS", budget: 104 });

    const res = await convertQuoteToInvoice(quote.id, ["A1", "B2"]);
    expect(res.ok, res.message).toBe(true);
    const invoice = await db.document.findUniqueOrThrow({ where: { id: res.ok ? res.data!.id : "" }, include: { items: true } });
    expect(invoice.projectId).toBe(quote.projectId);
    expect(invoice.items.map((it) => it.section).sort()).toEqual(["A1", "A1", "B2"]);
  });

  it("entfernen alles, auch Festgeschriebenes, behalten aber Passwort und Sicherungseinstellungen", async () => {
    mkdirSync(CONFIG_DIR, { recursive: true });
    writeFileSync(path.join(CONFIG_DIR, "zugang.json"), "{}");
    writeFileSync(path.join(CONFIG_DIR, "sicherung.json"), "{}");
    writeFileSync(CHECKLIST_FILE, JSON.stringify({ hiddenAt: "2026-12-01" }));
    mkdirSync(STORAGE_PATHS.receipts, { recursive: true });
    writeFileSync(path.join(STORAGE_PATHS.receipts, "beleg.pdf"), "x");

    await removeSampleData();

    expect(await db.document.count()).toBe(0);
    expect(await db.customer.count()).toBe(0);
    expect(await db.companySettings.count()).toBe(0);
    expect(readdirSync(STORAGE_PATHS.receipts)).toEqual([]);
    expect(existsSync(path.join(CONFIG_DIR, "zugang.json"))).toBe(true);
    expect(existsSync(path.join(CONFIG_DIR, "sicherung.json"))).toBe(true);
    expect(existsSync(SAMPLE_MARKER)).toBe(false);
    expect(existsSync(CHECKLIST_FILE)).toBe(false);
    expect(hasSampleData()).toBe(false);
    // Danach wieder eine leere Installation, und der GoBD-Schutz greift wieder
    expect(await canLoadSampleData()).toBe(true);
    const triggers = await db.$queryRawUnsafe<{ n: number }[]>("SELECT count(*) AS n FROM sqlite_master WHERE type = 'trigger'");
    expect(Number(triggers[0].n)).toBeGreaterThan(0);
  });
});
