import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn(), updateTag: vi.fn() }));

import { db } from "@/lib/db";
import { setReceiptPaid } from "../actions";

/** Der Zahlungstag entscheidet über das Jahr in der EÜR: Er kommt vom Nutzer, nie still aus dem Belegdatum. */
describe("Zahlung am Beleg", () => {
  let id = "";
  beforeAll(async () => {
    const r = await db.receipt.create({
      data: { status: "BOOKED", supplierName: "Zahltag GmbH", receiptDate: new Date("2026-12-20T12:00:00Z"), grossAmount: 119, netAmount: 100, taxAmount: 19, taxRate: 19, skr03Account: "4930", fileName: "z.pdf", filePath: "", mimeType: "application/pdf", fileSize: 0, fileSha256: "zahltag-test" },
    });
    id = r.id;
  });
  const paidAt = async () => (await db.receipt.findUniqueOrThrow({ where: { id } })).paidAt;

  it("lehnt fehlende und ungültige Tage ab", async () => {
    expect((await setReceiptPaid(id, true)).ok).toBe(false);
    expect((await setReceiptPaid(id, true, "quatsch")).ok).toBe(false);
    expect((await setReceiptPaid(id, true, "2026-02-31")).ok).toBe(false);
    expect(await paidAt()).toBeNull();
  });

  it("bucht den angegebenen Tag, protokolliert ihn und nimmt ihn zurück", async () => {
    expect((await setReceiptPaid(id, true, "2027-01-04")).ok).toBe(true);
    expect((await paidAt())?.toISOString()).toContain("2027-01-04");
    expect(await db.changeLog.count({ where: { refId: id } })).toBe(1);
    expect((await setReceiptPaid(id, false)).ok).toBe(true);
    expect(await paidAt()).toBeNull();
  });
});
