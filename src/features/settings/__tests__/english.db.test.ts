import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { saveCustomer } from "@/features/customers/actions";
import { saveService } from "@/features/services/actions";
import { listServices } from "@/features/services/queries";
import { createInvoiceFromTime } from "@/features/time/actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Englisch durchgehend: Schalter schaltet sich bei Nutzung ein, Leistungen und Zeitabrechnung auf Englisch. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = `en-${Date.now()}`;
let restore: () => Promise<unknown> = async () => {};
const customerIds: string[] = [];

beforeAll(async () => {
  const before = await db.companySettings.findUnique({ where: { id: 1 } });
  if (before) {
    restore = () => db.companySettings.update({ where: { id: 1 }, data: { documentsEnglish: before.documentsEnglish } });
    await db.companySettings.update({ where: { id: 1 }, data: { documentsEnglish: false } });
  } else {
    restore = () => db.companySettings.delete({ where: { id: 1 } });
    await db.companySettings.create({ data: { id: 1, companyName: "Test", street: "Teststr. 1", zip: "10115", city: "Berlin" } });
  }
});

afterAll(async () => {
  const docs = await db.document.findMany({ where: { customerId: { in: customerIds } }, select: { id: true } });
  await db.timeEntry.deleteMany({ where: { customerId: { in: customerIds } } });
  await db.documentItem.deleteMany({ where: { documentId: { in: docs.map((d) => d.id) } } });
  await db.document.deleteMany({ where: { id: { in: docs.map((d) => d.id) } } });
  await db.customer.deleteMany({ where: { id: { in: customerIds } } });
  await db.serviceItem.deleteMany({ where: { title: { endsWith: RUN } } });
  await restore();
});

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("Dokumente auch auf Englisch", () => {
  it("ein deutscher Kunde lässt den Schalter aus, ein englischer schaltet ihn ein", async () => {
    const de = await saveCustomer(null, form({ type: "COMPANY", companyName: `Muster ${RUN}`, countryCode: "DE", language: "DE" }));
    expect(de.ok, de.message).toBe(true);
    if (de.ok) customerIds.push(de.data!.id);
    expect((await db.companySettings.findUniqueOrThrow({ where: { id: 1 } })).documentsEnglish).toBe(false);

    const en = await saveCustomer(null, form({ type: "COMPANY", companyName: `Acme ${RUN}`, countryCode: "GB", language: "EN" }));
    expect(en.ok, en.message).toBe(true);
    if (en.ok) customerIds.push(en.data!.id);
    expect((await db.companySettings.findUniqueOrThrow({ where: { id: 1 } })).documentsEnglish).toBe(true);
  });

  it("Leistung mit englischer Fassung; Beschreibung ohne Bezeichnung wird abgelehnt", async () => {
    const base = { description: "Halbtag vor Ort", defaultRate: "120,00", unit: "HUR", taxRate: "19" as const, category: "" };
    expect((await saveService(null, { ...base, title: `Beratung ${RUN}`, titleEn: " Consulting ", descriptionEn: "Half day on site" })).ok).toBe(true);
    const s = (await listServices()).find((x) => x.title === `Beratung ${RUN}`)!;
    expect([s.titleEn, s.descriptionEn]).toEqual(["Consulting", "Half day on site"]);
    const bad = await saveService(null, { ...base, title: `Kaputt ${RUN}`, titleEn: "", descriptionEn: "Only a description" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.fieldErrors?.titleEn).toBeTruthy();
  });

  it("Rechnung aus der Zeiterfassung für einen englischen Kunden: Sprache und Leistung auf Englisch", async () => {
    const customerId = customerIds[1];
    const service = await db.serviceItem.findFirstOrThrow({ where: { title: `Beratung ${RUN}` } });
    const entry = await db.timeEntry.create({
      data: { customerId, serviceItemId: service.id, description: "", date: new Date("2026-11-03T12:00:00"), durationMinutes: 90, hourlyRate: 120, billable: true },
    });
    const r = await createInvoiceFromTime([entry.id], "service");
    expect(r.ok, r.message).toBe(true);
    const doc = await db.document.findUniqueOrThrow({ where: { id: r.ok ? r.data!.id : "" }, include: { items: true } });
    expect(doc.language).toBe("EN");
    expect(doc.items[0].title).toBe("Consulting");
    expect(doc.items[0].description).toMatch(/^Service period on 03\/11\/2026/);
  });
});
