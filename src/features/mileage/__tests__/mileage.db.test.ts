import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { readReceiptFile, sha256 } from "@/lib/server/receipt-storage";
import { computeIncomeStatement, computeVatReturn, type ReportReceipt } from "@/lib/reports";
import { yearPeriod } from "@/lib/periods";
import { saveReceipt, setReceiptPaid } from "@/features/receipts/actions";
import { getReceipt } from "@/features/receipts/queries";
import { createAllMileageReceipts, createMileageReceipt, deleteTrip, saveTrip } from "../actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ companyName: "Testfirma", ownerName: "Alex Muster", street: "Teststraße 1", zip: "12345", city: "Musterstadt", taxNumber: "12/345/67890" }),
}));

/** Fahrten gegen die Testdatenbank: Eigenbeleg als PDF im Archiv, verbucht, festgeschrieben. */
assertTestDatabase(process.env.DATABASE_URL!);

// Eigenes Jahr je Lauf: eigener Nummernzähler, kollidiert nicht mit anderen Tests
const YEAR = 2100 + (Date.now() % 800);
const input = (day: string, km = "42,5") => ({ date: `${YEAR}-${day}`, startLocation: "Büro Musterstadt", endLocation: "Muster GmbH, Beispielstadt", purpose: "Workshop Konzeption", kilometers: km, ratePerKm: "0,30" });
/** Der SQLite-Adapter meldet Trigger-Abbrüche als Fremdschlüsselfehler; die Trigger-Meldung steht im Original. */
async function blockedByGoBD(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e, "Datenbank hat die Änderung nicht verhindert").not.toBeNull();
  const original = (e as { meta?: { driverAdapterError?: { cause?: { originalMessage?: string } } } }).meta?.driverAdapterError?.cause?.originalMessage;
  expect(original ?? String(e)).toMatch(/GoBD/);
}
const tripsOfYear = () => db.mileageTrip.findMany({ where: { date: { gte: new Date(YEAR, 0, 1), lt: new Date(YEAR + 1, 0, 1) } }, orderBy: { date: "asc" } });

describe("Fahrten und Eigenbeleg", () => {
  it("erfasst eine Fahrt und rechnet den Betrag", async () => {
    expect((await saveTrip(null, input("03-10"))).ok).toBe(true);
    const [t] = await tripsOfYear();
    expect(t.kilometers.toNumber()).toBe(42.5);
    expect(t.ratePerKm.toNumber()).toBe(0.3);
    expect(t.totalAmount.toNumber()).toBe(12.75);
    expect(t.receiptId).toBeNull();
  });

  it("lehnt ungültige Eingaben mit Feldfehlern ab", async () => {
    const r = await saveTrip(null, { ...input("03-11"), kilometers: "0", purpose: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.fieldErrors ?? {})).toEqual(expect.arrayContaining(["kilometers", "purpose"]));
  });

  it("erstellt den Eigenbeleg: PDF im Archiv, verbucht auf 4673, ohne Vorsteuer, bezahlt am Tag der Fahrt", async () => {
    const [t] = await tripsOfYear();
    const r = await createMileageReceipt(t.id);
    expect(r.ok, r.message).toBe(true);
    expect(r.message).toContain(`EB-${YEAR}-0001`);

    const trip = await db.mileageTrip.findUniqueOrThrow({ where: { id: t.id }, include: { receipt: true } });
    const rc = trip.receipt!;
    expect(rc.status).toBe("BOOKED");
    expect(rc.receiptNumber).toBe(`EB-${YEAR}-0001`);
    expect(rc.skr03Account).toBe("4673");
    expect(rc.netAmount!.toNumber()).toBe(12.75);
    expect(rc.grossAmount!.toNumber()).toBe(12.75);
    expect(rc.taxAmount!.toNumber()).toBe(0);
    expect(rc.receiptDate!.getTime()).toBe(trip.date.getTime());
    expect(rc.paidAt!.getTime()).toBe(trip.date.getTime());
    expect(rc.mimeType).toBe("application/pdf");

    const file = new Uint8Array(await readReceiptFile(rc.filePath));
    expect(new TextDecoder().decode(file.subarray(0, 5))).toBe("%PDF-");
    expect(sha256(file)).toBe(rc.fileSha256);
    expect(file.byteLength).toBe(rc.fileSize);
  });

  it("geht in die EÜR als Betriebsausgabe ein und nicht in die Vorsteuer", async () => {
    const rc = (await db.mileageTrip.findFirstOrThrow({ where: { date: { gte: new Date(YEAR, 0, 1) }, receiptId: { not: null } }, include: { receipt: true } })).receipt!;
    const iso = (d: Date | null) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : null);
    const rr: ReportReceipt = { id: rc.id, supplierName: rc.supplierName!, receiptNumber: rc.receiptNumber, receiptDate: iso(rc.receiptDate), paidAt: iso(rc.paidAt), net: rc.netAmount!.toNumber(), tax: rc.taxAmount!.toNumber(), gross: rc.grossAmount!.toNumber(), account: rc.skr03Account, accountLabel: rc.skr03Label };
    const euer = computeIncomeStatement([], [rr], yearPeriod(YEAR), { smallBusiness: false, method: "IST" }, (c) => ({ code: c ?? "ohne", label: "Reisekosten Fahrtkosten" }));
    expect(euer.totalExpenses).toBe(12.75);
    expect(euer.expenses.find((l) => l.key === "vst")).toBeUndefined();
    expect(computeVatReturn([], [rr], yearPeriod(YEAR), "IST").lines.find((l) => l.key === "kz66")!.amount).toBe(0);
  });

  it("danach ist die Fahrt festgeschrieben: App und Datenbank verhindern Änderung und Löschung", async () => {
    const [t] = await tripsOfYear();
    expect((await saveTrip(t.id, input("03-10", "100"))).ok).toBe(false);
    expect((await deleteTrip(t.id)).ok).toBe(false);
    expect((await createMileageReceipt(t.id)).ok).toBe(false);
    await blockedByGoBD(db.mileageTrip.update({ where: { id: t.id }, data: { kilometers: 100 } }));
    await blockedByGoBD(db.mileageTrip.delete({ where: { id: t.id } }));
    expect((await db.mileageTrip.findUniqueOrThrow({ where: { id: t.id } })).kilometers.toNumber()).toBe(42.5);
  });

  it("auch der Eigenbeleg selbst bleibt unverändert", async () => {
    const [t] = await tripsOfYear();
    const id = t.receiptId!;
    const paid = await setReceiptPaid(id, false);
    expect(paid.ok).toBe(false);
    expect(paid.message).toMatch(/Eigenbeleg/);
    const draft = { ...(await getReceipt(id))!.draft, grossAmount: "999,00" };
    const r = await saveReceipt(id, draft, { book: false });
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/Eigenbeleg/);
    await blockedByGoBD(db.receipt.update({ where: { id }, data: { grossAmount: 999 } }));
    // Löschen verhindert die Fremdschlüssel-Sperre (onDelete: Restrict) der Fahrt
    await expect(db.receipt.delete({ where: { id } })).rejects.toThrow(/Foreign key/);
    expect((await db.receipt.findUniqueOrThrow({ where: { id } })).grossAmount!.toNumber()).toBe(12.75);
  });

  it("offene Fahrten lassen sich ändern und löschen", async () => {
    expect((await saveTrip(null, input("04-01", "10"))).ok).toBe(true);
    const t = (await tripsOfYear()).find((x) => !x.receiptId)!;
    expect((await saveTrip(t.id, input("04-01", "20"))).ok).toBe(true);
    expect((await db.mileageTrip.findUniqueOrThrow({ where: { id: t.id } })).totalAmount.toNumber()).toBe(6);
    expect((await deleteTrip(t.id)).ok).toBe(true);
  });

  it("„Alle als Eigenbeleg“ vergibt fortlaufende Nummern nach Datum der Fahrt", async () => {
    await saveTrip(null, input("06-02", "30"));
    await saveTrip(null, input("05-20", "15"));
    const r = await createAllMileageReceipts();
    expect(r.ok, r.message).toBe(true);
    const numbers = (await db.mileageTrip.findMany({ where: { date: { gte: new Date(YEAR, 4, 1), lt: new Date(YEAR + 1, 0, 1) } }, orderBy: { date: "asc" }, include: { receipt: true } })).map((t) => t.receipt?.receiptNumber);
    expect(numbers).toEqual([`EB-${YEAR}-0002`, `EB-${YEAR}-0003`]);
  });
});
