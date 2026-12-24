import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn() }));

import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { saveCompanySettings } from "../actions";
import type { SettingsSection } from "../schema";

assertTestDatabase(process.env.DATABASE_URL!);

const form = (values: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
};
const company = { companyName: "Muster GmbH", street: "Weg 1", zip: "10115", city: "Berlin", countryCode: "DE" };
const read = () => db.companySettings.findUniqueOrThrow({ where: { id: 1 } });

describe("Einstellungen je Bereich speichern", () => {
  // Andere Tests teilen sich die Datenbank: Stand vorher merken und zurückgeben
  let before: Awaited<ReturnType<typeof db.companySettings.findUnique>> = null;
  beforeAll(async () => {
    before = await db.companySettings.findUnique({ where: { id: 1 } });
  });
  afterAll(async () => {
    await db.companySettings.deleteMany();
    if (before) await db.companySettings.create({ data: before });
  });
  beforeEach(async () => {
    await db.companySettings.deleteMany();
    await db.companySettings.create({
      data: { id: 1, ...company, isSmallBusiness: true, advancedFeatures: true, usesTrips: true, documentsEnglish: true, iban: "DE89370400440532013000", datevConsultantNumber: 1234, weeklyHourLimit: 8, defaultHourlyRate: 110, paymentTermDays: 21, vatDeadlineExtension: true },
    });
  });

  it("Unternehmen lässt Besteuerung, Schalter und Sätze unberührt", async () => {
    const res = await saveCompanySettings("unternehmen", form({ ...company, city: "Hamburg", iban: "DE89370400440532013000" }));
    expect(res.ok).toBe(true);
    const s = await read();
    expect(s).toMatchObject({ city: "Hamburg", isSmallBusiness: true, advancedFeatures: true, usesTrips: true, documentsEnglish: true, datevConsultantNumber: 1234, paymentTermDays: 21, vatDeadlineExtension: true, workProfileAt: null });
    expect(s.defaultHourlyRate.toNumber()).toBe(110);
  });

  it("Arbeitsweise ändert nur ihre Felder und beantwortet die Frage im Dashboard", async () => {
    const res = await saveCompanySettings("arbeitsweise", form({ usesTime: "on", defaultHourlyRate: "120", timeRoundingStep: "15", timeRoundingMode: "up" }));
    expect(res.ok).toBe(true);
    const s = await read();
    expect(s).toMatchObject({ usesTime: true, usesTrips: false, advancedFeatures: false, timeRoundingStep: 15, iban: "DE89370400440532013000", isSmallBusiness: true, documentsEnglish: true });
    expect(s.workProfileAt).not.toBeNull();
  });

  it("Steuern ändert keine Firmendaten", async () => {
    const res = await saveCompanySettings("steuern", form({ taxationMethod: "SOLL", vatPeriod: "QUARTERLY", taxReservePercent: "25", datevConsultantNumber: "", datevClientNumber: "" }));
    expect(res.ok).toBe(true);
    expect(await read()).toMatchObject({ isSmallBusiness: false, taxationMethod: "SOLL", vatPeriod: "QUARTERLY", datevConsultantNumber: null, companyName: "Muster GmbH", documentsEnglish: true, paymentTermDays: 21 });
  });

  it("Dokumente: gleiche Nummernvorlagen werden abgelehnt", async () => {
    const same = "{COMPANY}-R-YYYYMMDD-{SEQ4}";
    const res = await saveCompanySettings("dokumente", form({ paymentTermDays: "14", quoteValidityDays: "30", dunningFeeLevel2: "5", dunningFeeLevel3: "5", dunningDays: "7", invoiceNumberTemplate: same, quoteNumberTemplate: same, cancellationNumberTemplate: "{COMPANY}-S-YYYYMMDD-{SEQ4}" }));
    expect(res.ok).toBe(false);
    expect((await read()).paymentTermDays).toBe(21);
  });

  it("allererstes Speichern verlangt die Besteuerung, andere Seiten die Firmendaten", async () => {
    await db.companySettings.deleteMany();
    expect((await saveCompanySettings("steuern", form({ taxationMethod: "IST", vatPeriod: "MONTHLY" }))).ok).toBe(false);
    expect((await saveCompanySettings("unternehmen", form(company))).ok).toBe(false);
    expect((await saveCompanySettings("unternehmen", form({ ...company, isSmallBusiness: "on", taxationMethod: "IST", vatPeriod: "MONTHLY" }))).ok).toBe(true);
    expect((await read()).isSmallBusiness).toBe(true);
  });

  it("lehnt unbekannte Bereiche ab", async () => {
    expect((await saveCompanySettings("egal" as SettingsSection, form(company))).ok).toBe(false);
  });
});
