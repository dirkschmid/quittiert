import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createTimeEntry, updateTimeEntry } from "../actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Zeiten runden: die Regel aus den Einstellungen gilt beim Speichern, für neue und geänderte Einträge. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const entries: string[] = [];
let before: { timeRoundingStep: number; timeRoundingMode: string } | null = null;
let createdCompany = false;
afterAll(async () => {
  await db.timeEntry.deleteMany({ where: { id: { in: entries } } });
  if (createdCompany) await db.companySettings.delete({ where: { id: 1 } });
  else if (before) await db.companySettings.update({ where: { id: 1 }, data: before });
});

describe("Zeiten runden beim Speichern", () => {
  it("rundet nach der Einstellung, das Ende rückt mit", async () => {
    // Allein ausgeführt hat die Testdatenbank noch keine Firmendaten: dann anlegen und danach wieder entfernen
    let company = await db.companySettings.findUnique({ where: { id: 1 }, select: { timeRoundingStep: true, timeRoundingMode: true } });
    if (!company) {
      company = await db.companySettings.create({ data: { id: 1, companyName: "Test", street: "Teststraße 1", zip: "12345", city: "Teststadt" }, select: { timeRoundingStep: true, timeRoundingMode: true } });
      createdCompany = true;
    }
    before = company;
    const customer = await db.customer.create({ data: { customerNumber: `RND-${RUN}`, companyName: `Runden ${RUN}` } });
    const base = { customerId: customer.id, date: "2026-12-16", description: "Konzept" };

    await db.companySettings.update({ where: { id: 1 }, data: { timeRoundingStep: 1, timeRoundingMode: "nearest" } });
    const plain = await createTimeEntry({ ...base, durationMinutes: 127 });
    if (!plain.ok) throw new Error(plain.message);
    entries.push(plain.data!.id);
    expect((await db.timeEntry.findUniqueOrThrow({ where: { id: plain.data!.id } })).durationMinutes).toBe(127);

    await db.companySettings.update({ where: { id: 1 }, data: { timeRoundingStep: 15, timeRoundingMode: "up" } });
    const start = new Date(2026, 11, 16, 9, 0).toISOString();
    const end = new Date(2026, 11, 16, 11, 7).toISOString();
    const up = await createTimeEntry({ ...base, durationMinutes: 127, startTime: start, endTime: end });
    if (!up.ok) throw new Error(up.message);
    entries.push(up.data!.id);
    const saved = await db.timeEntry.findUniqueOrThrow({ where: { id: up.data!.id } });
    expect(saved.durationMinutes).toBe(135);
    // Eine Wahrheit je Eintrag: Das Ende rückt mit der gerundeten Dauer (09:00–11:15), der Start bleibt
    expect(saved.startTime?.toISOString()).toBe(start);
    expect(saved.endTime?.toISOString()).toBe(new Date(2026, 11, 16, 11, 15).toISOString());

    // Auch beim Ändern
    await db.companySettings.update({ where: { id: 1 }, data: { timeRoundingStep: 15, timeRoundingMode: "down" } });
    expect((await updateTimeEntry(plain.data!.id, { ...base, durationMinutes: 127 })).ok).toBe(true);
    expect((await db.timeEntry.findUniqueOrThrow({ where: { id: plain.data!.id } })).durationMinutes).toBe(120);
  });
});
