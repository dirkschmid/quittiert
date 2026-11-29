import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { unmatch } from "@/features/bank/actions";
import { loadVatPayments } from "../queries";
import { bookVatPaymentFromBank, deleteVatPayment, recordVatPayment } from "../vat-payment-actions";
import { vatPaymentBookings } from "@/features/export/datev-export";
import { vatPaymentYear } from "@/lib/reports";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
const settings = vi.hoisted(() => ({ vatDeadlineExtension: false }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ isSmallBusiness: false, taxationMethod: "IST", vatPeriod: "MONTHLY", taxReservePercent: 0, companyName: "Testfirma", vatDeadlineExtension: settings.vatDeadlineExtension }),
}));

/** Umsatzsteuer-Zahlungen gegen die echte Datenbank: erfassen, aus dem Bankabgleich buchen, zurücknehmen. */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = `ustz-${Date.now()}`;
const txIds: string[] = [];

async function bankTx(amount: number, date = "2027-01-08") {
  const t = await db.bankTransaction.create({ data: { hash: `${RUN}-${Math.random()}`, date: new Date(`${date}T12:00:00`), amount, counterpartyName: "Finanzamt Beispielstadt", purpose: "Umsatzsteuer 12/2026" } });
  txIds.push(t.id);
  return t.id;
}

const logOf = (entityId: string) => db.changeLog.findMany({ where: { entity: "vat-payment", entityId }, orderBy: { createdAt: "asc" } });

afterAll(async () => {
  await db.vatPayment.deleteMany({ where: { OR: [{ bankTransactionId: { in: txIds } }, { note: RUN }] } });
  await db.bankTransaction.deleteMany({ where: { id: { in: txIds } } });
});

describe("Umsatzsteuer-Zahlungen", () => {
  it("von Hand erfassen und wieder löschen", async () => {
    const r = await recordVatPayment({ kind: "PAYMENT", amount: 421.5, paidAt: "2026-05-10", periodKey: "2026-04", dueDate: "2026-05-10", assignedYear: null, note: RUN });
    expect(r.ok, r.message).toBe(true);
    const row = (await loadVatPayments()).find((v) => v.note === RUN)!;
    expect(row.amount).toBe(421.5);
    expect(row.kind).toBe("PAYMENT");
    expect(row.periodKey).toBe("2026-04");
    expect((await deleteVatPayment(row.id)).ok).toBe(true);
    expect((await loadVatPayments()).some((v) => v.note === RUN)).toBe(false);
  });

  it("ungültige Eingaben werden abgelehnt", async () => {
    expect((await recordVatPayment({ kind: "PAYMENT", amount: 0, paidAt: "2026-05-10", periodKey: null, dueDate: null, assignedYear: null, note: RUN })).ok).toBe(false);
    expect((await recordVatPayment({ kind: "PAYMENT", amount: 10, paidAt: "2026-05-10", periodKey: "kaputt", dueDate: null, assignedYear: null, note: RUN })).ok).toBe(false);
  });

  it("Abbuchung aus dem Bankabgleich: Zahlung mit Fälligkeit, Umsatz zugeordnet, doppelt nicht möglich, Aufheben nimmt zurück", async () => {
    const id = await bankTx(-1250);
    const r = await bookVatPaymentFromBank(id, "2026-12");
    expect(r.ok, r.message).toBe(true);
    const v = await db.vatPayment.findUniqueOrThrow({ where: { bankTransactionId: id } });
    expect(v.kind).toBe("PAYMENT");
    expect(v.amount.toNumber()).toBe(1250);
    expect(v.periodKey).toBe("2026-12");
    expect(v.dueDate?.toISOString().slice(0, 10)).toBe("2027-01-10");
    expect((await db.bankTransaction.findUniqueOrThrow({ where: { id } })).status).toBe("MATCHED");
    expect((await bookVatPaymentFromBank(id, "2026-12")).ok).toBe(false);

    expect((await unmatch(id)).ok).toBe(true);
    expect(await db.vatPayment.count({ where: { bankTransactionId: id } })).toBe(0);
    expect((await db.bankTransaction.findUniqueOrThrow({ where: { id } })).status).toBe("UNMATCHED");
  });

  it("Eingang aus dem Bankabgleich wird eine Erstattung; Löschen macht den Umsatz wieder offen", async () => {
    const id = await bankTx(300, "2026-06-03");
    expect((await bookVatPaymentFromBank(id, null)).ok).toBe(true);
    const v = await db.vatPayment.findUniqueOrThrow({ where: { bankTransactionId: id } });
    expect(v.kind).toBe("REFUND");
    expect(v.dueDate).toBeNull();
    await deleteVatPayment(v.id);
    expect((await db.bankTransaction.findUniqueOrThrow({ where: { id } })).status).toBe("UNMATCHED");
  });

  it("Anlegen und Löschen stehen im Änderungsprotokoll, auch über den Bankabgleich", async () => {
    await recordVatPayment({ kind: "PAYMENT", amount: 99, paidAt: "2026-05-10", periodKey: "2026-04", dueDate: "2026-05-10", assignedYear: null, note: RUN });
    const row = (await loadVatPayments()).find((v) => v.note === RUN)!;
    await deleteVatPayment(row.id);
    const log = await logOf(row.id);
    expect(log.map((l) => l.action)).toEqual(["create", "delete"]);
    expect(log[0].channel).toBe("Umsatzsteuer");
    expect(log[1].changes).toMatch(/Zahlung 99,00\s€ am 2026-05-10, Zeitraum 2026-04/);

    const id = await bankTx(-50);
    await bookVatPaymentFromBank(id, "2026-12");
    const v = await db.vatPayment.findUniqueOrThrow({ where: { bankTransactionId: id } });
    await unmatch(id);
    expect((await logOf(v.id)).map((l) => `${l.action} ${l.channel}`)).toEqual(["create Bankabgleich", "delete Bankabgleich"]);
  });

  it("mit Dauerfristverlängerung ist Dezember erst im Februar fällig: keine 10-Tage-Regel", async () => {
    settings.vatDeadlineExtension = true;
    try {
      const id = await bankTx(-800, "2027-01-08");
      expect((await bookVatPaymentFromBank(id, "2026-12")).ok).toBe(true);
      const v = (await loadVatPayments()).find((x) => x.paidAt.startsWith("2027-01-08") && x.amount === 800)!;
      expect(v.dueDate?.slice(0, 10)).toBe("2027-02-10");
      expect(vatPaymentYear(v)).toEqual({ year: 2027, rule: "paid" });
      await unmatch(id);
    } finally {
      settings.vatDeadlineExtension = false;
    }
  });

  it("ohne Zeitraum: Jahreserklärung und Sondervorauszahlung, mit eigenem DATEV-Konto", async () => {
    expect((await recordVatPayment({ kind: "PAYMENT", amount: 1200, paidAt: "2026-02-09", periodKey: null, dueDate: null, assignedYear: null, purpose: "SPECIAL", note: RUN })).ok).toBe(true);
    expect((await recordVatPayment({ kind: "REFUND", amount: 310.4, paidAt: "2026-07-01", periodKey: null, dueDate: null, assignedYear: null, purpose: "ANNUAL", note: RUN })).ok).toBe(true);
    // Eine Sondervorauszahlung bekommt man nicht erstattet (sie wird im Dezember verrechnet)
    expect((await recordVatPayment({ kind: "REFUND", amount: 5, paidAt: "2026-02-09", periodKey: null, dueDate: null, assignedYear: null, purpose: "SPECIAL", note: RUN })).ok).toBe(false);
    const rows = (await loadVatPayments()).filter((v) => v.note === RUN);
    expect(rows.map((v) => v.purpose).sort()).toEqual(["ANNUAL", "SPECIAL"]);

    const bookings = await vatPaymentBookings(new Date("2026-01-01T00:00:00"), new Date("2026-12-31T23:59:59"));
    expect(bookings).toContainEqual(expect.objectContaining({ amount: 1200, account: "1781", contra: "1200", date: "2026-02-09" }));
    expect(bookings).toContainEqual(expect.objectContaining({ amount: 310.4, account: "1200", contra: "1790", date: "2026-07-01" }));
    for (const r of rows) await deleteVatPayment(r.id);
  });
});
