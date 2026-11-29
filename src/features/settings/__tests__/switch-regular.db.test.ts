import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { switchToRegularTaxation } from "../actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Schnellweg aus dem Festschreiben-Dialog: von Kleinunternehmer auf Regelbesteuerung. */
assertTestDatabase(process.env.DATABASE_URL!);

let restore: (() => Promise<unknown>) | null = null;
afterAll(async () => {
  await restore?.();
});

describe("switchToRegularTaxation", () => {
  it("stellt um und behält Ist/Soll und Zeitraum", async () => {
    const before = await db.companySettings.findUnique({ where: { id: 1 } });
    if (before) {
      restore = () => db.companySettings.update({ where: { id: 1 }, data: { isSmallBusiness: before.isSmallBusiness, taxationMethod: before.taxationMethod, vatPeriod: before.vatPeriod } });
      await db.companySettings.update({ where: { id: 1 }, data: { isSmallBusiness: true, taxationMethod: "IST", vatPeriod: "QUARTERLY" } });
    } else {
      restore = () => db.companySettings.delete({ where: { id: 1 } });
      await db.companySettings.create({ data: { id: 1, companyName: "Test", street: "Teststr. 1", zip: "10115", city: "Berlin", isSmallBusiness: true, vatPeriod: "QUARTERLY" } });
    }
    const r = await switchToRegularTaxation();
    expect(r.ok, r.message).toBe(true);
    if (r.ok) expect(r.data).toEqual({ method: "IST", vatPeriod: "QUARTERLY" });
    expect((await db.companySettings.findUniqueOrThrow({ where: { id: 1 } })).isSmallBusiness).toBe(false);
  });
});
