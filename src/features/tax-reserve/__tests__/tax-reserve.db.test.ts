import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { recordPayment } from "@/features/payments/actions";
import { createLegacyDocument } from "@/features/documents/legacy-core";
import { addTaxReserveSaved, saveTaxReserveSaved } from "../actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({
    isSmallBusiness: true,
    companyName: "Testfirma",
    companyShortCode: "TF",
    iban: "DE00TEST",
    bic: "TESTBIC",
    accountHolder: "Testfirma",
    taxReservePercent: 35,
  }),
}));

/** Steuer-Rücklage gegen die Testdatenbank: Hinweis bei der Zahlung und der Jahresbetrag. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
const pdf = new TextEncoder().encode(`%PDF-1.4 Rücklage ${RUN}`);

async function invoice(suffix: string, hours: number) {
  const c = await db.customer.create({
    data: { customerNumber: `K-RL-${RUN}-${suffix}`, type: "COMPANY", companyName: `Rücklage-Kunde ${suffix}` },
  });
  const r = await createLegacyDocument(
    {
      type: "INVOICE",
      number: `RL${RUN}-${suffix}`,
      issueDate: "2026-11-02",
      serviceDate: "2026-11-01",
      dueDate: "2026-11-16",
      status: "OPEN",
      paidAt: "",
      subject: "",
      customerId: c.id,
      items: [{ title: "Beratung", description: "", quantity: String(hours), quantityMax: "", unitCode: "HUR", unitPrice: "100", taxRate: "19", estimate: false }],
      bankOnOriginal: true,
    },
    pdf,
  );
  if (!r.ok || !r.data) throw new Error(r.message);
  return r.data.id;
}
const pay = (id: string, amount: string) => recordPayment(id, { amount, paymentDate: "2026-11-10", method: "BANK_TRANSFER", note: "" });

describe("Steuer-Rücklage bei Zahlungen", () => {
  it("volle Zahlung von 200 €: 70 € beiseitelegen", async () => {
    const res = await pay(await invoice("a", 2), "200");
    expect(res.ok, res.message).toBe(true);
    expect(res.message).toMatch(/Lege jetzt 70,00\s*€ für die Steuer beiseite/);
  });

  it("Teilzahlung: nur der gezahlte Anteil zählt (100 von 400 € = 35 €)", async () => {
    const res = await pay(await invoice("b", 4), "100");
    expect(res.message).toMatch(/Teilzahlung/);
    expect(res.message).toMatch(/Lege jetzt 35,00\s*€/);
  });

  it("Überzahlung zählt nicht mit (500 € auf 200 € Rechnung = 70 €)", async () => {
    const res = await pay(await invoice("c", 2), "500");
    expect(res.message).toMatch(/Überzahlung/);
    expect(res.message).toMatch(/Lege jetzt 70,00\s*€/);
  });
});

describe("Zurückgelegt eintragen", () => {
  it("speichert den Betrag je Jahr und überschreibt beim nächsten Mal", async () => {
    const year = 2100 + (RUN % 90); // eigenes Jahr, kollidiert nicht mit echten Daten
    expect((await saveTaxReserveSaved(year, "1.234,50")).ok).toBe(true);
    expect((await db.taxReserveYear.findUniqueOrThrow({ where: { year } })).savedAmount.toNumber()).toBe(1234.5);
    expect((await saveTaxReserveSaved(year, "800")).ok).toBe(true);
    expect((await db.taxReserveYear.findUniqueOrThrow({ where: { year } })).savedAmount.toNumber()).toBe(800);
  });

  it("lehnt negative und unsinnige Beträge ab", async () => {
    expect((await saveTaxReserveSaved(2100, "-5")).ok).toBe(false);
    expect((await saveTaxReserveSaved(2100, "abc")).ok).toBe(false);
    expect((await saveTaxReserveSaved(1900, "5")).ok).toBe(false);
  });

  it("zählt neue Einzahlungen zur Summe hinzu, auch ohne bisherigen Eintrag", async () => {
    const year = 2100 + ((RUN + 45) % 90);
    await db.taxReserveYear.deleteMany({ where: { year } });
    const first = await addTaxReserveSaved(year, "1.000,00");
    expect(first.ok).toBe(true);
    expect((await db.taxReserveYear.findUniqueOrThrow({ where: { year } })).savedAmount.toNumber()).toBe(1000);
    const second = await addTaxReserveSaved(year, "250,50");
    expect(second.message).toMatch(/250,50\s*€ zurückgelegt, insgesamt 1\.250,50\s*€/);
    expect((await db.taxReserveYear.findUniqueOrThrow({ where: { year } })).savedAmount.toNumber()).toBe(1250.5);
  });

  it("lehnt beim Hinzufügen 0 und negative Beträge ab", async () => {
    expect((await addTaxReserveSaved(2100, "0")).ok).toBe(false);
    expect((await addTaxReserveSaved(2100, "-5")).ok).toBe(false);
  });
});
