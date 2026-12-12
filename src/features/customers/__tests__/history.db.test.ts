import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { getCustomerHistory } from "../history";

/** Verlauf im Kundenfenster gegen die Testdatenbank: Umsatz, Offenes inkl. teilbezahlt-überfällig, Zahlungsmoral, Liste. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const Y = new Date().getFullYear();
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

async function invoice(customerId: string, tag: string, issue: Date, gross: number, due: Date) {
  const d = await db.document.create({
    data: { type: "INVOICE", status: "DRAFT", customerId, issueDate: issue, dueDate: due, buyerName: `Verlauf ${RUN}`, netTotal: gross, taxTotal: 0, grossTotal: gross, smallBusiness: true,
      items: { create: [{ position: 1, title: "Leistung", quantity: 1, unitCode: "C62", unitPrice: gross, taxRate: 0, taxCategory: "E", lineNet: gross }] } },
  });
  return db.document.update({ where: { id: d.id }, data: { status: "OPEN", number: `VL-${RUN}-${tag}`, finalizedAt: issue } });
}

describe("Kundenverlauf", () => {
  it("Zahlen und letzte Dokumente eines Kunden", async () => {
    const c = await db.customer.create({ data: { customerNumber: `KV-${RUN}`, companyName: `Verlauf ${RUN} GmbH` } });
    // bezahlt nach 10 Tagen
    const a = await invoice(c.id, "a", daysAgo(40), 1000, daysAgo(26));
    await db.payment.create({ data: { documentId: a.id, paymentDate: daysAgo(30), amount: 1000 } });
    await db.document.update({ where: { id: a.id }, data: { status: "PAID", paidAmount: 1000 } });
    // teilbezahlt und überfällig: zählt als überfällig, obwohl der Status „Teilbezahlt“ bleibt
    const b = await invoice(c.id, "b", daysAgo(20), 500, daysAgo(6));
    await db.payment.create({ data: { documentId: b.id, paymentDate: daysAgo(15), amount: 200 } });
    await db.document.update({ where: { id: b.id }, data: { status: "PARTIALLY_PAID", paidAmount: 200 } });
    // offen, noch nicht fällig
    const cc = await invoice(c.id, "c", daysAgo(1), 300, new Date(Date.now() + 13 * 86_400_000));
    // Entwurf eines Angebots: in der Liste, nicht in den Zahlen
    await db.document.create({ data: { type: "QUOTE", status: "DRAFT", customerId: c.id, issueDate: new Date(), buyerName: "x", netTotal: 99, taxTotal: 0, grossTotal: 99 } });

    const h = (await getCustomerHistory(c.id))!;
    expect(h.open).toBe(600);
    expect(h.overdue).toBe(300);
    expect(h.overdueCount).toBe(1);
    expect(h.avgPayDays).toBe(10);
    expect(h.invoiceCount).toBe(3);
    expect(h.quoteCount).toBe(0);
    // Nach Stand: Entwurf und offene Rechnungen oben, die bezahlte unter „Erledigt“
    expect(h.groups.map((g) => [g.key, g.rows.length])).toEqual([
      ["todo", 3],
      ["done", 1],
    ]);
    expect(h.groups[0].rows.find((d) => d.number === `VL-${RUN}-b`)?.status).toBe("PARTIALLY_PAID");
    expect(h.search).toBe(`Verlauf ${RUN} GmbH`);
    // Umsatz des laufenden Jahres: nur, was in diesem Jahr gestellt wurde (Anfang Januar liegen a oder b im Vorjahr)
    expect(h.netThisYear).toBe([a, b, cc].filter((d) => d.issueDate.getFullYear() === Y).reduce((s, d) => s + d.netTotal.toNumber(), 0));
    expect(await getCustomerHistory("gibt-es-nicht")).toBeNull();
  });
});
