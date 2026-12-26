import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { readArchiveFile } from "@/lib/server/document-archive";
import { assertTestDatabase } from "@/test/test-db";
import type { LegacyInput } from "@/lib/legacy-import";
import { createCancellation } from "../actions";
import { createLegacyDocument } from "../legacy-core";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
// Nummernkreise sind global (numbering.test ist darauf angewiesen, sie allein zu steuern): hier nur Stub, kein Zähler wird angefasst
const allocate = vi.hoisted(() => vi.fn(async (_tx: unknown, type: string) => `STUB-${type}-${Date.now()}`));
vi.mock("@/lib/numbering", async (orig) => ({ ...(await orig<typeof import("@/lib/numbering")>()), allocateDocumentNumber: allocate }));
// Kleinunternehmer wie im echten Betrieb (§ 19 UStG), unabhängig von den Einstellungen der Testdatenbank
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({
    isSmallBusiness: true,
    companyName: "Testfirma",
    companyShortCode: "TF",
    iban: "DE00TEST",
    bic: "TESTBIC",
    accountHolder: "Testfirma",
  }),
}));

/**
 * Altbeleg-Import gegen die Testdatenbank: Nummer bleibt, Original-PDF wird archiviert und unverändert geliefert,
 * Zähler unberührt, GoBD-Sperre, Zahlung/Status, Storno eines importierten Belegs.
 */
assertTestDatabase(process.env.DATABASE_URL!);

const RUN = Date.now();
const pdf = new TextEncoder().encode(`%PDF-1.4 Altbeleg ${RUN} Umlaute äöü €`);
let customerId = "";

const input = (over: Partial<LegacyInput> = {}): LegacyInput => ({
  type: "INVOICE",
  number: `T${RUN}-1`,
  issueDate: "2026-11-02",
  serviceDate: "2026-11-01",
  dueDate: "2026-11-16",
  status: "OPEN",
  paidAt: "",
  subject: "",
  customerId,
  items: [{ title: "Webentwicklung: Wiederherstellung", description: "Fehleranalyse", quantity: "2", quantityMax: "", unitCode: "HUR", unitPrice: "100,00", taxRate: "19", estimate: false }],
  bankOnOriginal: true,
  ...over,
});

afterAll(async () => {
  // Importierte Belege sind festgeschrieben und per Trigger gesperrt: sie bleiben in der Testdatenbank
  await db.customer.updateMany({ where: { id: customerId }, data: { archivedAt: new Date() } });
});

describe("Altbeleg-Import", () => {
  it("braucht erst einen Kunden", async () => {
    const c = await db.customer.create({ data: { customerNumber: `K-LEG-${RUN}`, type: "COMPANY", companyName: `Altbeleg-Kunde ${RUN}` } });
    customerId = c.id;
    expect(customerId).toBeTruthy();
  });

  it("legt eine bezahlte Rechnung mit eigener Nummer an, festgeschrieben und archiviert", async () => {
    allocate.mockClear();
    const res = await createLegacyDocument(input({ number: `T${RUN}-2`, status: "PAID", paidAt: "2026-11-10" }), pdf);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    const d = await db.document.findUniqueOrThrow({ where: { id: res.data.id }, include: { items: true, payments: true } });
    expect(d).toMatchObject({ number: `T${RUN}-2`, type: "INVOICE", legacy: true, status: "PAID" });
    expect(d.finalizedAt).not.toBeNull();
    expect(d.grossTotal.toNumber()).toBe(200);
    expect(d.items).toHaveLength(1);
    expect(d.payments).toHaveLength(1);
    expect(d.payments[0].amount.toNumber()).toBe(200);
    expect(d.paidAmount.toNumber()).toBe(200);
    expect(d.paidAt?.toISOString().slice(0, 10)).toBe("2026-11-10");
    // Original-PDF: gleiche Bytes, Prüfsumme stimmt
    const archived = await readArchiveFile(d.archivedPdfPath!, d.archivedPdfSha256!);
    expect(Buffer.from(archived).equals(Buffer.from(pdf))).toBe(true);
    // Der Import vergibt keine App-Nummer: der Zähler wird nicht angefasst
    expect(allocate).not.toHaveBeenCalled();
  });

  it("ist nach dem Import gegen Änderungen gesperrt (GoBD)", async () => {
    const d = await db.document.findFirstOrThrow({ where: { number: `T${RUN}-2` } });
    await expect(db.document.update({ where: { id: d.id }, data: { subject: "geändert" } })).rejects.toThrow(/GoBD|unveränderbar/);
    await expect(db.document.delete({ where: { id: d.id } })).rejects.toThrow(/GoBD|nicht gelöscht/);
  });

  it("weist doppelte Nummern ab und lässt keine Waisen-Entwürfe zurück", async () => {
    // Nur Entwürfe dieses Testkunden zählen: andere Testdateien legen parallel eigene Entwürfe an
    const drafts = await db.document.count({ where: { status: "DRAFT", customerId } });
    const res = await createLegacyDocument(input({ number: `T${RUN}-2` }), pdf);
    expect(res.ok).toBe(false);
    expect(res.ok ? "" : res.fieldErrors?.number?.[0]).toContain("vergeben");
    expect(await db.document.count({ where: { status: "DRAFT", customerId } })).toBe(drafts);
  });

  it("prüft Eingaben: kein PDF, kaputte Positionen, Zahldatum", async () => {
    const a = await createLegacyDocument(input({ number: `T${RUN}-x` }), new TextEncoder().encode("kein pdf"));
    expect(a.ok ? "" : a.fieldErrors?.pdf?.[0]).toContain("keine PDF");
    const b = await createLegacyDocument(input({ number: `T${RUN}-y`, items: [{ title: "Nur Titel", description: "", quantity: "1", quantityMax: "", unitCode: "HUR", unitPrice: "", taxRate: "19", estimate: false }] }), pdf);
    expect(b.ok ? "" : b.fieldErrors?.["items.0.unitPrice"]?.[0]).toContain("Einzelpreis");
    const c = await createLegacyDocument(input({ number: `T${RUN}-z`, status: "PAID", paidAt: "" }), pdf);
    expect(c.ok ? "" : c.fieldErrors?.paidAt?.[0]).toContain("Zahldatum");
    expect(await db.document.count({ where: { number: { in: [`T${RUN}-x`, `T${RUN}-y`, `T${RUN}-z`] } } })).toBe(0);
  });

  it("importiert ein Angebot mit Optionen: Summe nur aus verbindlichen Positionen, Status angenommen/gesendet", async () => {
    const res = await createLegacyDocument(
      input({
        type: "QUOTE",
        number: `TQ${RUN}-1`,
        issueDate: "2026-10-29",
        serviceDate: "",
        dueDate: "2026-11-30",
        status: "OPEN",
        items: [
          { title: "Grundpaket", description: "", quantity: "28,5", quantityMax: "", unitCode: "HUR", unitPrice: "100", taxRate: "19", estimate: false },
          { title: "O1 Mobiltaugliche Darstellung", description: "", quantity: "6", quantityMax: "8", unitCode: "HUR", unitPrice: "100", taxRate: "19", estimate: true },
          { title: "O2 Weiterleitungen", description: "", quantity: "2,5", quantityMax: "", unitCode: "HUR", unitPrice: "100", taxRate: "19", estimate: true },
        ],
      }),
      pdf,
    );
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    const q = await db.document.findUniqueOrThrow({ where: { id: res.data.id }, include: { items: { orderBy: { position: "asc" } } } });
    expect(q).toMatchObject({ type: "QUOTE", status: "OPEN", legacy: true });
    expect(q.grossTotal.toNumber()).toBe(2850);
    expect(q.items.map((i) => i.estimate)).toEqual([false, true, true]);
    expect(q.items[1].quantityMax?.toNumber()).toBe(8);
    expect(q.validUntil?.toISOString().slice(0, 10)).toBe("2026-11-30");
  });

  it("Rechnung wie die 20260901-1: offen importieren, dann stornieren, Storno hat eine App-Nummer", async () => {
    const res = await createLegacyDocument(input({ number: `T${RUN}-0`, dueDate: "2026-11-15", bankOnOriginal: false }), pdf);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    const orig = await db.document.findUniqueOrThrow({ where: { id: res.data.id } });
    expect(orig.sellerIban).toBeNull();
    const storno = await createCancellation(res.data.id);
    expect(storno.ok, storno.message).toBe(true);
    if (!storno.ok || !storno.data) return;
    expect(storno.data.number).toMatch(/^STUB-CANCELLATION-/); // Nummer kommt aus dem Storno-Kreis, nicht vom Altbeleg
    const [after, s] = await Promise.all([
      db.document.findUniqueOrThrow({ where: { id: res.data.id } }),
      db.document.findUniqueOrThrow({ where: { id: storno.data.id }, include: { items: true } }),
    ]);
    expect(after.status).toBe("CANCELLED");
    expect(s).toMatchObject({ type: "CANCELLATION", sourceDocumentId: res.data.id });
    expect(s.grossTotal.toNumber()).toBe(-200);
    expect(s.items[0].quantity.toNumber()).toBe(-2);
  });
});
