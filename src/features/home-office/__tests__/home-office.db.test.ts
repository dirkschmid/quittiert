import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { fromDateInput } from "@/lib/dates";
import { assertTestDatabase } from "@/test/test-db";
import { loadHomeOffice } from "@/features/reports/queries";
import { buildTaxPackage } from "@/features/reports/tax-package";
import { unzip } from "@/test/unzip";
import { saveOtherJobDays, setHomeOfficeDays } from "../actions";
import { loadHomeOfficeYear, suggestedDays } from "../queries";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
assertTestDatabase(process.env.DATABASE_URL!);

/** Ein Jahr, das kein anderer Test nutzt */
const YEAR = 2023;
let customerId = "";
const clean = async () => {
  await db.homeOfficeDay.deleteMany({ where: { date: { startsWith: `${YEAR}-` } } });
  await db.homeOfficeYear.deleteMany({ where: { year: YEAR } });
};

beforeAll(async () => {
  await clean();
  const c = await db.customer.create({ data: { customerNumber: `HO-${Date.now()}`, companyName: "Homeoffice Test" } });
  customerId = c.id;
  for (const d of ["2023-05-02", "2023-05-02", "2023-05-03"])
    await db.timeEntry.create({ data: { customerId, description: "Arbeit", date: fromDateInput(d)!, durationMinutes: 60, hourlyRate: 100 } });
});
afterAll(async () => {
  await clean();
  await db.timeEntry.deleteMany({ where: { customerId } });
  await db.customer.deleteMany({ where: { id: customerId } });
});

describe("Homeoffice-Tage", () => {
  it("schlägt Tage mit Zeiten einmal vor, bis sie entschieden sind", async () => {
    expect(await suggestedDays(YEAR)).toEqual(["2023-05-02", "2023-05-03"]);
    expect((await setHomeOfficeDays(["2023-05-02"], true)).ok).toBe(true);
    expect((await setHomeOfficeDays(["2023-05-03"], false)).ok).toBe(true);
    expect(await suggestedDays(YEAR)).toEqual([]);
    expect((await loadHomeOffice()).days.filter((d) => d.startsWith("2023"))).toEqual(["2023-05-02"]);
    await setHomeOfficeDays(["2023-05-03"], null);
    expect(await suggestedDays(YEAR)).toEqual(["2023-05-03"]);
  });

  it("doppeltes Eintragen zählt einmal, ein Tag ohne Zeiten geht auch", async () => {
    await setHomeOfficeDays(["2023-06-01", "2023-06-01"], true);
    await setHomeOfficeDays(["2023-06-01"], true);
    expect((await loadHomeOfficeYear(YEAR)).days.filter((d) => d === "2023-06-01")).toHaveLength(1);
  });

  it("die Liste der Tage liegt im Steuer-Paket", async () => {
    const csv = [...unzip((await buildTaxPackage(YEAR, "J")).zip)].find(([name]) => name.includes("Homeoffice-Tage_2023"))?.[1];
    const text = new TextDecoder().decode(csv);
    expect(text).toContain("02.05.2023");
    expect(text).toContain("01.06.2023");
    expect(text).toContain("12,00");
  });

  it("lehnt Zukunft, falsche und zu alte Daten ab", async () => {
    for (const d of ["2999-01-01", "2023-02-30", "2022-12-31", "x"]) expect((await setHomeOfficeDays([d], true)).ok, d).toBe(false);
  });

  it("merkt sich die Tage im Hauptjob", async () => {
    expect((await saveOtherJobDays(YEAR, "40")).ok).toBe(true);
    expect((await loadHomeOffice()).otherJobDays[YEAR]).toBe(40);
    for (const v of ["-1", "4,5", "400"]) expect((await saveOtherJobDays(YEAR, v)).ok, v).toBe(false);
    expect((await saveOtherJobDays(YEAR, "")).ok).toBe(true);
    expect((await loadHomeOfficeYear(YEAR)).otherJobDays).toBe(0);
  });
});
