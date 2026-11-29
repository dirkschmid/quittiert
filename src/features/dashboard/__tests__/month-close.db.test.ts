import { describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "@/test/test-db";
import { getDashboardData } from "../queries";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ isSmallBusiness: false, taxationMethod: "IST", vatPeriod: "QUARTERLY", taxReservePercent: 30, companyName: "Testfirma" }),
}));

/** Monatsabschluss im Dashboard gegen die Testdatenbank: Zeitfenster und Quartalslogik. */
assertTestDatabase(process.env.DATABASE_URL!);

describe("Monatsabschluss im Dashboard", () => {
  it("am 5. Januar: Karte für Dezember, Quartalsende → Voranmeldung Q4 gehört dazu", async () => {
    const d = await getDashboardData(new Date(2027, 0, 5, 12));
    expect(d.monthClose?.monthLabel).toBe("Dezember");
    expect(d.monthClose?.checks.map((c) => c.id)).toEqual(expect.arrayContaining(["receipts", "clarify", "vat", "reserve"]));
    expect(d.monthClose?.checks.find((c) => c.id === "vat")?.href).toBe("/berichte?jahr=2026&zeitraum=Q4");
    expect(d.monthClose?.reserveSheet?.year).toBe(2026);
  });

  it("am 5. November (Quartalszahler, Oktober ist kein Quartalsende): keine Voranmeldung im Abschluss", async () => {
    const d = await getDashboardData(new Date(2026, 10, 5, 12));
    expect(d.monthClose?.checks.map((c) => c.id)).not.toContain("vat");
  });

  it("ab dem 11. keine Karte", async () => {
    expect((await getDashboardData(new Date(2026, 10, 11, 12))).monthClose).toBeNull();
  });
});
