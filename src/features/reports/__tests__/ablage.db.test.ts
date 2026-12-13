import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { deleteReceiptFile, storeReceiptFile } from "@/lib/server/receipt-storage";
import { createFiling, fileExpenses } from "../ablage";

/** Ablage: Belege je Monat, Dateiname Datum_Nummer_Lieferant_Brutto, Übersicht und Fehlendes. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const ids: string[] = [];
const files: string[] = [];
afterAll(async () => {
  await db.receipt.deleteMany({ where: { id: { in: ids } } });
  for (const f of files) await deleteReceiptFile(f).catch(() => {});
});

const receipt = async (filePath: string, day: number, supplier: string, receiptNumber: string | null, gross: number) => {
  const r = await db.receipt.create({
    data: {
      status: "BOOKED", supplierName: supplier, receiptNumber, receiptDate: new Date(2031, 2, day, 12), grossAmount: gross, netAmount: gross / 1.19, taxRate: 19, taxAmount: gross - gross / 1.19,
      fileName: "x.pdf", filePath, mimeType: "application/pdf", fileSize: 4, fileSha256: `${RUN}-${day}-${Math.random()}`,
    },
  });
  ids.push(r.id);
  return r;
};

describe("Ablage", () => {
  it("legt Belege je Monat ab, mit Nummer im Namen, und nennt Belege ohne Datei", async () => {
    const rel = await storeReceiptFile(new TextEncoder().encode("%PDF"), "application/pdf");
    files.push(rel);
    await receipt(rel, 14, `Hetzner ${RUN}`, "R-4711", 23.8);
    await receipt(rel, 20, `Telekom ${RUN}`, null, 39.95);
    await receipt("", 21, `Ohne Datei ${RUN}`, null, 10);

    const filing = createFiling();
    await fileExpenses(filing, { gte: new Date(2031, 2, 1), lte: new Date(2031, 2, 31, 23, 59) });
    const paths = filing.entries.map((e) => e.name).filter((n) => n.includes(String(RUN)));
    expect(paths).toEqual([`02_Ausgaben/2031-03/2031-03-14_R-4711_Hetzner_${RUN}_23,80EUR.pdf`, `02_Ausgaben/2031-03/2031-03-20_Telekom_${RUN}_39,95EUR.pdf`]);
    expect(filing.missing.some((m) => m.includes(`Ohne Datei ${RUN}`))).toBe(true);
    expect(filing.overview()).toContain(`2031-03-14;Beleg;R-4711;Hetzner ${RUN};23,80;02_Ausgaben/2031-03/2031-03-14_R-4711_Hetzner_${RUN}_23,80EUR.pdf`);
  });
});
