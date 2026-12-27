import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { type DocumentDraft, EMPTY_BUYER, newItem } from "@/features/documents/types";
import { createRecurringFromDraft } from "../actions";
import { listRecurringSources } from "../queries";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

const draftFor = (customerId: string, paymentReference: string): DocumentDraft => ({
  type: "INVOICE", customerId, buyer: { ...EMPTY_BUYER, name: "Abo Zweck GmbH" }, templateId: null, issueDate: "2026-12-01", serviceDateStart: "2026-12-01", serviceDateEnd: "", dueDate: "2026-12-15", validUntil: "",
  subject: "", introText: "", closingText: "", items: [{ ...newItem("19"), title: "Wartung", unitPrice: "100,00" }], leitwegId: "", buyerReference: "", purchaseOrderReference: "", salesOrderReference: "", contractReference: "",
  paymentTermsText: "", paymentMeansCode: "58", paymentReference, taxExemptionReason: "", structure: null, language: "DE", addressForm: "SIE",
});

describe("Vorlagen für ein neues Abo", { retry: 2 }, () => {
  it("bietet festgeschriebene Rechnungen an, keine Entwürfe, Stornierten, Abschläge oder Rechnungen ohne Kunden", async () => {
    const customer = await db.customer.create({ data: { companyName: "Abo Quelle GmbH", customerNumber: `T-AQ-${RUN}-${Math.random().toString(36).slice(2, 7)}` } });
    const add = (tag: string, data: object) =>
      // Weit in der Zukunft, damit Rechnungen anderer Tests sie nicht aus den letzten 30 verdrängen
      db.document.create({ data: { type: "INVOICE", status: "OPEN", number: `${customer.customerNumber}-${tag}`, issueDate: new Date("2099-01-01T12:00:00Z"), finalizedAt: new Date(), customerId: customer.id, buyerName: "Abo Quelle GmbH", subject: "Wartung", netTotal: 100, grossTotal: 119, ...data } });
    const ok = await add("ok", {});
    await add("entwurf", { status: "DRAFT", finalizedAt: null, number: null });
    await add("storniert", { status: "CANCELLED" });
    await add("abschlag", { installmentKind: "DOWN" });
    await add("ohne-kunde", { customerId: null });

    const mine = (await listRecurringSources()).filter((s) => s.number.startsWith(customer.customerNumber) || s.id === ok.id);
    expect(mine).toEqual([{ id: ok.id, number: ok.number, customer: "Abo Quelle GmbH", subject: "Wartung", net: 100 }]);
  });

  it("übernimmt die Nummer der alten Rechnung nicht als Verwendungszweck, einen eigenen schon", async () => {
    const number = `T-VZ-${RUN}-${Math.random().toString(36).slice(2, 7)}`;
    const customer = await db.customer.create({ data: { companyName: "Abo Zweck GmbH", customerNumber: number } });
    await db.document.create({ data: { type: "INVOICE", status: "OPEN", number, finalizedAt: new Date(), customerId: customer.id, paymentReference: number } });
    const stored = async (paymentReference: string) => {
      const res = await createRecurringFromDraft(draftFor(customer.id, paymentReference), { name: "Wartung", interval: "MONTHLY", nextRunDate: "2099-01-01", endDate: "", autoFinalize: false, active: true });
      if (!res.ok) throw new Error(res.message);
      return JSON.parse((await db.recurringInvoice.findUniqueOrThrow({ where: { id: res.data!.id } })).draft).paymentReference;
    };
    expect(await stored(number)).toBe("");
    expect(await stored("Vertrag 4711")).toBe("Vertrag 4711");
  });
});
