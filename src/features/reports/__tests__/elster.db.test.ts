import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { parseReportPeriod } from "@/lib/reports";
import { markVatReturnFiled } from "../actions";
import { buildUstvaFile } from "../elster";

const company = vi.hoisted(() => ({ isSmallBusiness: false, taxationMethod: "IST", vatPeriod: "MONTHLY", taxReservePercent: 0, companyName: "Testfirma „Süd“", street: "Teststraße 1", zip: "80331", city: "München", taxNumber: "198/815/08152", taxState: "BY" as string | null }));
vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => company,
}));

/** Datei für Mein ELSTER aus der Testdatenbank (eigenes, leeres Jahr); Erstmeldung und Berichtigung. */
assertTestDatabase(process.env.DATABASE_URL!);

const YEAR = 3100 + (Date.now() % 300);
const RUN = Date.now();
const text = (b: Uint8Array) => new TextDecoder("iso-8859-15").decode(b);

describe("Voranmeldung als Datei für Mein ELSTER", () => {
  it("schreibt Vorsteuer und Zahllast, nach der Abgabe als Berichtigung", async () => {
    await db.receipt.create({
      data: {
        status: "BOOKED", supplierName: `Hoster ${RUN}`, receiptDate: new Date(YEAR, 4, 5, 12), grossAmount: 119, netAmount: 100, taxAmount: 19, taxRate: 19, skr03Account: "4920",
        paidAt: new Date(YEAR, 4, 6, 12), fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-elster`,
      },
    });

    const first = await buildUstvaFile(YEAR, "M05");
    if (!first.ok) throw new Error(first.message);
    expect(first.fileName).toBe(`UStVA_${YEAR}-05.xml`);
    const xml = text(first.bytes);
    expect(xml).toContain(`<Jahr>${YEAR}</Jahr>\n<Zeitraum>05</Zeitraum>\n<Steuernummer>9198081508152</Steuernummer>`);
    expect(xml).toContain("<Kz66>19.00</Kz66>\n<Kz83>-19.00</Kz83>");
    expect(xml).toContain('<Name>Testfirma "Süd"</Name>');
    expect(xml).not.toContain("Kz10");
    expect(first.bytes).toContain(0xfc);

    // Die Datei ändert nichts; erst „Als abgegeben markieren“ hält die Abgabe fest
    expect(await db.vatFiling.count({ where: { periodKey: parseReportPeriod(YEAR, "M05").key } })).toBe(0);
    expect((await markVatReturnFiled(YEAR, "M05")).ok).toBe(true);
    const again = await buildUstvaFile(YEAR, "M05");
    if (!again.ok) throw new Error(again.message);
    expect(again.fileName).toBe(`UStVA_${YEAR}-05_Berichtigung.xml`);
    expect(text(again.bytes)).toContain("<Kz09>74931</Kz09>\n<Kz10>1</Kz10>");
  });

  it("Quartal und fehlende Angaben", async () => {
    const q = await buildUstvaFile(YEAR, "Q4");
    expect(q.ok && text(q.bytes)).toContain("<Zeitraum>44</Zeitraum>");
    expect((await buildUstvaFile(YEAR, "J")).ok).toBe(false);
    company.taxState = null;
    const r = await buildUstvaFile(YEAR, "M05");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/Bundesland/);
    company.taxState = "BY";
  });
});
