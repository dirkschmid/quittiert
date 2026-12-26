import { afterAll, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { loadTaxForms } from "../tax-forms";

const company = vi.hoisted(() => ({ isSmallBusiness: false, taxationMethod: "IST", vatPeriod: "QUARTERLY", taxReservePercent: 0, companyName: "Testfirma" }));
vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/features/settings/queries", async (orig) => ({ ...(await orig<typeof import("@/features/settings/queries")>()), getCompanySettings: async () => company }));

assertTestDatabase(process.env.DATABASE_URL!);
const RUN = `sf-${Date.now()}`;
const at = new Date(2026, 4, 5, 12);
const file = (tag: string) => ({ fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-${tag}` });

afterAll(() => db.receipt.deleteMany({ where: { fileSha256: { startsWith: RUN } } }).then(() => {}));

it("bringt Belege in die Zeilen und nennt, was fehlt", async () => {
  const row = async (n: number) => (await loadTaxForms(2026)).euer!.groups[1].rows.find((r) => r.row === n)?.fields[0].amount ?? 0;
  const before = await row(55);
  const booked = { status: "BOOKED" as const, supplierName: RUN, receiptDate: at, skr03Account: "4600", netAmount: 100, taxAmount: 19, taxRate: 19, grossAmount: 119 };
  await db.receipt.create({ data: { ...booked, paidAt: at, ...file("a") } });
  await db.receipt.create({ data: { ...booked, ...file("b") } });
  await db.receipt.create({ data: { status: "INBOX", receiptDate: at, ...file("c") } });
  expect(await row(55)).toBeCloseTo(before + 100, 2);

  const data = await loadTaxForms(2026, new Date(2027, 0, 5));
  expect(data.notices.map((x) => x.id)).toEqual(expect.arrayContaining(["pending", "unpaid"]));
  expect(data.notices.map((x) => x.id)).not.toContain("running");
  expect(data.vat!.result.map((r) => r.row)).toEqual([124, 125, 126]);
});

it("warnt bei Wechsel der Besteuerung, verkaufter Anlage und offenem Reverse Charge", async () => {
  // Der GoBD-Trigger lässt festgeschriebene Rechnungen stehen: ein Jahr, das kein anderer Test auswertet
  const year = 2031;
  const day = new Date(year, 2, 1, 12);
  const doc = await db.document.create({ data: { type: "INVOICE", status: "DRAFT", issueDate: day, buyerName: RUN, netTotal: 0, taxTotal: 0, grossTotal: 0, smallBusiness: true } });
  await db.document.update({ where: { id: doc.id }, data: { status: "OPEN", number: RUN, finalizedAt: day } });
  const asset = await db.asset.create({ data: { name: RUN, acquiredAt: day, cost: 900, usefulLifeMonths: 12, disposedAt: day, disposalKind: "SALE" } });
  await db.receipt.create({ data: { status: "BOOKED", supplierName: RUN, description: "Reverse Charge", receiptDate: at, paidAt: at, netAmount: 10, taxAmount: 0, grossAmount: 10, skr03Account: "4964", ...file("rc") } });
  try {
    expect((await loadTaxForms(year)).notices.map((x) => x.id)).toEqual(expect.arrayContaining(["regime", "sales"]));
    expect((await loadTaxForms(2026)).notices.map((x) => x.id)).toContain("reverse-charge");
  } finally {
    await db.asset.delete({ where: { id: asset.id } });
  }
});

it("ohne hinterlegten Vordruck und als Kleinunternehmer keine Umsatzsteuererklärung", async () => {
  expect(await loadTaxForms(2024)).toMatchObject({ euer: null, vat: null });
  const y25 = await loadTaxForms(2025);
  expect(y25.euer).not.toBeNull();
  expect(y25.vat).toBeNull();
  company.isSmallBusiness = true;
  expect((await loadTaxForms(2026)).vat).toBeNull();
  company.isSmallBusiness = false;
});
