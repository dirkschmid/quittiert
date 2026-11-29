import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { supplierHistoryFor } from "../queries";

/** Lieferanten-Gedächtnis gegen die Testdatenbank (eigene, eindeutige Lieferantennamen). */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
async function receipt(supplierName: string, status: "BOOKED" | "CLARIFY", account: string | null, date: string, extra: { taxRate?: number; occasion?: string } = {}) {
  const r = await db.receipt.create({
    data: {
      status, supplierName, skr03Account: account, receiptDate: new Date(`${date}T12:00:00`), taxRate: extra.taxRate ?? 19, entertainmentOccasion: extra.occasion ?? null,
      fileName: "x.pdf", filePath: "", mimeType: "application/pdf", fileSize: 1, fileSha256: `${RUN}-${Math.random()}`,
    },
  });
  return r.id;
}

describe("supplierHistoryFor", () => {
  it("findet OCR-Varianten, zählt nur verbuchte Belege und lässt den aktuellen aus", async () => {
    const name = `Betahaus ${RUN}`;
    await receipt(`${name} GmbH`, "BOOKED", "4210", "2026-08-01");
    await receipt(name.toUpperCase(), "BOOKED", "4210", "2026-09-01");
    await receipt(name, "BOOKED", "4930", "2026-07-01");
    await receipt(name, "CLARIFY", "4964", "2026-10-01"); // nicht verbucht: zählt nicht
    const current = await receipt(name, "BOOKED", "4900", "2026-11-01"); // der Beleg selbst
    const h = await supplierHistoryFor(`${name} GmbH`, current);
    expect(h).toMatchObject({ code: "4210", count: 2, total: 3 });
  });

  it("unbekannter Lieferant: kein Vorschlag aus der Historie", async () => {
    expect(await supplierHistoryFor(`Unbekannt ${RUN}`)).toBeNull();
  });

  it("Geschäftsessen: üblicher Satz und letzter Anlass", async () => {
    const name = `Trattoria ${RUN}`;
    await receipt(name, "BOOKED", "4650", "2026-09-01", { taxRate: 7, occasion: "Kickoff Relaunch" });
    await receipt(name, "BOOKED", "4650", "2026-10-01", { taxRate: 7, occasion: "Projektbesprechung" });
    expect(await supplierHistoryFor(name)).toMatchObject({ code: "4650", taxRate: 7, lastOccasion: "Projektbesprechung" });
  });
});
