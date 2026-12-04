import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { convertQuoteToInvoice, finalizeDocument, rejectQuote, setDocumentStatus } from "../actions";
import { createQuoteRevision, linkQuoteRevision, unlinkQuoteRevision } from "../revision-actions";
import { quoteRevisionInfo } from "../revision-queries";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("../archive", () => ({ archiveDocument: async () => {} }));
vi.mock("@/lib/numbering", async (orig) => ({ ...(await orig<typeof import("@/lib/numbering")>()), allocateDocumentNumber: vi.fn(async (_tx: unknown, type: string) => `STUB-${type}-${Date.now()}-${Math.random()}`) }));
vi.mock("@/features/settings/queries", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/queries")>()),
  getCompanySettings: async () => ({ isSmallBusiness: false, companyName: "Testfirma", companyShortCode: "TF", street: "Teststraße 1", zip: "12345", city: "Teststadt", quoteValidityDays: 30, defaultTaxRate: 19 }),
}));

/** Angebote in Fassungen: neue Fassung, nachträglich verknüpfen, lösen, an festgeschriebenen (GoBD-geschützten) Angeboten. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

async function customer(tag: string) {
  return db.customer.create({ data: { customerNumber: `K-FA-${RUN}-${tag}`, type: "COMPANY", companyName: `Fassung-Kunde ${tag}` } });
}

/** Erst als Entwurf mit Positionen, dann festschreiben: An festgeschriebene Dokumente lässt der GoBD-Trigger keine Positionen. */
async function sentQuote(customerId: string, tag: string, issueDate = "2026-11-01", status: "OPEN" | "REJECTED" | "ACCEPTED" = "OPEN") {
  const draft = await db.document.create({
    data: {
      type: "QUOTE",
      status: "DRAFT",
      issueDate: new Date(`${issueDate}T12:00:00Z`),
      customerId,
      buyerName: "Fassung GmbH",
      subject: `Website ${tag}`,
      grossTotal: 1190,
      netTotal: 1000,
      taxTotal: 190,
      items: { create: [{ position: 1, title: "Konzeption", quantity: 10, unitCode: "HUR", unitPrice: 100, taxRate: 19, taxCategory: "S", lineNet: 1000 }] },
    },
  });
  return db.document.update({ where: { id: draft.id }, data: { status, number: `T-FA-${RUN}-${tag}`, finalizedAt: new Date(), sentAt: new Date() } });
}

const idOf = (r: Awaited<ReturnType<typeof createQuoteRevision>>) => {
  if (!r.ok || !r.data) throw new Error(r.message);
  return r.data.id;
};
const status = async (id: string) => (await db.document.findUniqueOrThrow({ where: { id } })).status;

describe("Angebote in Fassungen", () => {
  it("neue Fassung: Kopie als Entwurf, beim Abschließen gilt das alte als ersetzt", async () => {
    const c = await customer("a");
    const old = await sentQuote(c.id, "a1");
    const draft = await db.document.findUniqueOrThrow({ where: { id: idOf(await createQuoteRevision(old.id)) }, include: { items: true } });
    expect(draft).toMatchObject({ type: "QUOTE", status: "DRAFT", number: null, supersedesId: old.id, customerId: c.id, subject: "Website a1" });
    expect(draft.items.map((i) => i.title)).toEqual(["Konzeption"]);
    // Ein zweiter Klick öffnet denselben Entwurf
    expect(idOf(await createQuoteRevision(old.id))).toBe(draft.id);
    // Solange nur der Entwurf existiert, bleibt das alte gesendet
    expect(await status(old.id)).toBe("OPEN");

    expect((await finalizeDocument(draft.id)).ok).toBe(true);
    expect(await status(old.id)).toBe("SUPERSEDED");
    const log = await db.changeLog.findMany({ where: { refId: old.id } });
    expect(log).toHaveLength(1);
    expect(JSON.parse(log[0].changes)).toContainEqual(expect.objectContaining({ field: "status", to: "Ersetzt" }));

    // Ersetzte Angebote: kein Statuswechsel, keine Absage, keine Rechnung
    expect((await setDocumentStatus(old.id, "ACCEPTED")).ok).toBe(false);
    expect((await rejectQuote(old.id, "PRICE")).ok).toBe(false);
    expect((await convertQuoteToInvoice(old.id)).ok).toBe(false);
    expect((await createQuoteRevision(old.id)).ok).toBe(false);
  });

  it("nachträglich verknüpfen und wieder lösen, auch bei abgelehnten Angeboten", async () => {
    const c = await customer("b");
    const a = await sentQuote(c.id, "b1", "2026-10-01");
    await rejectQuote(a.id, "SCOPE");
    const b = await sentQuote(c.id, "b2", "2026-10-15", "REJECTED");
    const final = await sentQuote(c.id, "b3", "2026-11-01", "ACCEPTED");

    const info = await quoteRevisionInfo({ ...a, status: "REJECTED" });
    expect(info.replaceable).toBe(true);
    expect(info.candidates.map((x) => x.id)).toEqual([final.id, b.id]);

    // Kette in beliebiger Reihenfolge: b → final, dann a → b
    expect((await linkQuoteRevision(b.id, final.id)).ok).toBe(true);
    const r = await linkQuoteRevision(a.id, b.id);
    expect(r.ok, r.message).toBe(true);
    expect([await status(a.id), await status(b.id), await status(final.id)]).toEqual(["SUPERSEDED", "SUPERSEDED", "ACCEPTED"]);
    // Der GoBD-Trigger lässt Verweis und Status zu, der Inhalt bleibt
    expect(await db.document.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ supersedesId: a.id, number: `T-FA-${RUN}-b2`, rejectionReason: null });
    // Doppelt geht nicht: a hat schon eine neue Fassung
    expect((await linkQuoteRevision(a.id, final.id)).ok).toBe(false);

    // Lösen: a war mit Grund abgelehnt und ist es wieder; b ohne gespeicherten Grund wird wieder gesendet
    expect((await unlinkQuoteRevision(a.id)).ok).toBe(true);
    expect(await db.document.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ status: "REJECTED", rejectionReason: "SCOPE" });
    expect((await db.document.findUniqueOrThrow({ where: { id: b.id } })).supersedesId).toBeNull();
    expect((await unlinkQuoteRevision(b.id)).ok).toBe(true);
    expect(await status(b.id)).toBe("OPEN");
    expect((await db.changeLog.findMany({ where: { refId: a.id } })).length).toBe(2);
  });

  it("verknüpft nur Angebote desselben Kunden und keine Kreise", async () => {
    const [c1, c2] = await Promise.all([customer("c1"), customer("c2")]);
    const a = await sentQuote(c1.id, "c1", "2026-11-01");
    const fremd = await sentQuote(c2.id, "c2", "2026-11-05");
    expect((await linkQuoteRevision(a.id, fremd.id)).message).toMatch(/denselben Kunden/);

    const b = await sentQuote(c1.id, "c3", "2026-11-01");
    expect((await linkQuoteRevision(a.id, b.id)).ok).toBe(true);
    // b ist die neue Fassung von a; a kann nicht b ersetzen (a ist schon ersetzt und älter in der Kette)
    expect((await linkQuoteRevision(b.id, a.id)).ok).toBe(false);
  });

  it("festgeschriebene Angebote lassen sich weiterhin nicht löschen", async () => {
    const c = await customer("d");
    const a = await sentQuote(c.id, "d1");
    // Prisma meldet den Abbruch durch den Trigger als Constraint-Fehler, daher ohne Text prüfen
    await expect(db.document.delete({ where: { id: a.id } })).rejects.toThrow();
    expect(await db.document.findUnique({ where: { id: a.id } })).not.toBeNull();
  });
});
