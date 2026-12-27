import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createRecurringFromDraft, runDueRecurring } from "@/features/recurring/actions";
import { createInvoiceFromTime } from "@/features/time/actions";
import { convertQuoteToInvoice } from "../actions";
import { createDownPaymentInvoice } from "../installment-actions";
import { newDraft } from "../new-draft";
import type { EditorContext } from "../queries";
import { createQuoteRevision } from "../revision-actions";
import { EMPTY_STRUCTURE, parseStructure, serializeStructure } from "../structure";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const customers: string[] = [];

afterAll(async () => {
  await db.recurringInvoice.deleteMany({ where: { customerId: { in: customers } } });
  await db.timeEntry.deleteMany({ where: { customerId: { in: customers } } });
  await db.document.deleteMany({ where: { customerId: { in: customers }, finalizedAt: null } });
});

async function customer(p: { addressForm?: string; salutation?: string } = {}) {
  const c = await db.customer.create({ data: { customerNumber: `AF-${RUN}-${customers.length}`, companyName: `Ansprache ${RUN}`, contactName: "Erika Muster", ...p } });
  customers.push(c.id);
  return c;
}
async function quote(customerId: string, addressForm: string) {
  const q = await db.document.create({
    data: {
      type: "QUOTE", status: "OPEN", customerId, buyerName: "Muster", addressForm, netTotal: 1000, taxTotal: 190, grossTotal: 1190,
      structure: serializeStructure({ ...EMPTY_STRUCTURE, salutation: "Liebe Erika,", paymentPlan: { rates: [{ label: "bei Auftrag", kind: "percent", value: 30, due: "" }], finalLabel: "Rest" } }),
      items: { create: [{ position: 1, title: "Leistung", quantity: 1, unitCode: "LS", unitPrice: 1000, taxRate: 19, taxCategory: "S", lineNet: 1000 }] },
    },
  });
  await db.document.update({ where: { id: q.id }, data: { number: `AF-A-${q.id}`, finalizedAt: new Date() } });
  return q.id;
}
const load = async (r: { ok: boolean; message?: string; data?: { id: string } }) => {
  if (!r.ok || !r.data) throw new Error(r.message);
  const d = await db.document.findUniqueOrThrow({ where: { id: r.data.id } });
  return { addressForm: d.addressForm, salutation: parseStructure(d.structure)?.salutation ?? "" };
};

describe("Ansprache und Anrede wandern mit", () => {
  it("vom Angebot in Abschlag und Rechnung", async () => {
    const c = await customer();
    const q = await quote(c.id, "DU");
    expect(await load(await createDownPaymentInvoice(q, 0))).toEqual({ addressForm: "DU", salutation: "Liebe Erika," });
    const q2 = await quote(c.id, "DU");
    expect(await load(await convertQuoteToInvoice(q2))).toEqual({ addressForm: "DU", salutation: "Liebe Erika," });
  });

  it("aus alten Angeboten entsteht wieder ein normales Dokument", async () => {
    const c = await customer();
    const q = await quote(c.id, "ALT");
    expect((await load(await createQuoteRevision(q))).addressForm).toBe("SIE");
    expect((await load(await convertQuoteToInvoice(q))).addressForm).toBe("SIE");
  });

  it("vom Kunden in Rechnungen aus Zeiten und Abos", async () => {
    const c = await customer({ addressForm: "DU", salutation: "Moin Erika," });
    const e = await db.timeEntry.create({ data: { customerId: c.id, date: new Date("2026-12-01T12:00:00"), durationMinutes: 60, hourlyRate: 100, description: "Arbeit" } });
    expect(await load(await createInvoiceFromTime([e.id], "service"))).toEqual({ addressForm: "DU", salutation: "Moin Erika," });

    const ctx = { company: null, templates: [], conditionBlocks: [] } as unknown as EditorContext;
    const base = newDraft("INVOICE", ctx);
    const draft = { ...base, customerId: c.id, buyer: { ...base.buyer, name: "Muster" }, items: base.items.map((it) => ({ ...it, title: "Wartung", unitPrice: "50,00" })) };
    const abo = await createRecurringFromDraft(draft, { name: "Abo", interval: "MONTHLY", nextRunDate: "2026-12-01", endDate: "2026-12-01", autoFinalize: false });
    if (!abo.ok) throw new Error(abo.message);
    await runDueRecurring(abo.data!.id);
    const inv = await db.document.findFirstOrThrow({ where: { recurringInvoiceId: abo.data!.id } });
    expect(await load({ ok: true, data: { id: inv.id } })).toEqual({ addressForm: "DU", salutation: "Moin Erika," });
  });

  it("Abo folgt dem Kunden, wenn sich Anrede und Sprache ändern", async () => {
    const c = await customer({ addressForm: "DU", salutation: "Liebe Erika," });
    const base = newDraft("INVOICE", { company: null, templates: [], conditionBlocks: [] } as unknown as EditorContext);
    const draft = (salutation: string) => ({ ...base, customerId: c.id, addressForm: "DU" as const, buyer: { ...base.buyer, name: "Muster" }, structure: { ...EMPTY_STRUCTURE, salutation }, items: base.items.map((it) => ({ ...it, title: "Wartung", unitPrice: "50,00" })) });
    const meta = { name: "Abo", interval: "MONTHLY" as const, nextRunDate: "2026-12-01", endDate: "2026-12-01", autoFinalize: false };
    const [own, typed] = [await createRecurringFromDraft(draft("Liebe Erika,"), meta), await createRecurringFromDraft(draft("Moin Team,"), meta)];
    if (!own.ok || !typed.ok) throw new Error("Abo");
    await db.customer.update({ where: { id: c.id }, data: { addressForm: "SIE", salutation: null, type: "PERSON", companyName: null, language: "EN" } });
    const result = async (id: string) => {
      await runDueRecurring(id);
      return load({ ok: true, data: await db.document.findFirstOrThrow({ where: { recurringInvoiceId: id } }) });
    };
    expect(await result(own.data!.id)).toEqual({ addressForm: "SIE", salutation: "Dear Erika Muster," });
    expect(await result(typed.data!.id)).toEqual({ addressForm: "SIE", salutation: "Moin Team," });
  });

  it("ist nach dem Festschreiben gesperrt", async () => {
    const q = await quote((await customer()).id, "SIE");
    await expect(db.document.update({ where: { id: q }, data: { addressForm: "DU" } })).rejects.toThrow();
  });
});

it("Migration address_form: festgeschriebene Dokumente behalten ihre Anrede, Entwürfe nicht", () => {
  const dir = join(process.cwd(), "prisma/migrations");
  const all = readdirSync(dir).filter((x) => /^\d/.test(x)).sort();
  const at = all.indexOf("20261227150000_address_form");
  const mem = new Database(":memory:");
  const run = (name: string) => mem.exec(readFileSync(join(dir, name, "migration.sql"), "utf8"));
  all.slice(0, at).forEach(run);
  for (const [id, fin] of [["fertig", "'2026-12-01'"], ["entwurf", "NULL"]])
    mem.exec(`INSERT INTO "Document" ("id","type","finalizedAt","issueDate","buyerName","updatedAt") VALUES ('${id}','INVOICE',${fin},'2026-12-01','x','2026-12-01')`);
  const triggers = () => (mem.prepare(`SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name`).all() as { name: string }[]).map((t) => t.name);
  const before = triggers();
  run(all[at]);
  expect(mem.prepare(`SELECT "id","addressForm" f FROM "Document" ORDER BY "id"`).all()).toEqual([{ id: "entwurf", f: "SIE" }, { id: "fertig", f: "ALT" }]);
  expect(triggers()).toEqual(before);
  expect(() => mem.exec(`UPDATE "Document" SET "subject"='neu' WHERE "id"='fertig'`)).toThrow(/GoBD/);
  mem.close();
});
