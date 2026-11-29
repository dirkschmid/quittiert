import "server-only";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { parseAmountQuery, type SearchHit, type SearchResponse } from "@/lib/search";

const DOC_LABEL = { INVOICE: "Rechnung", QUOTE: "Angebot", CANCELLATION: "Stornorechnung", CREDIT_NOTE: "Gutschrift" } as const;
const PROJECT_STATUS = { ACTIVE: "Aktiv", PAUSED: "Pausiert", COMPLETED: "Abgeschlossen" } as const;
const RECEIPT_STATUS = { INBOX: "Eingang", CLARIFY: "Klärungsbedarf", BOOKED: "Verbucht", ARCHIVED: "Archiviert" } as const;

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

/**
 * Globale Suche über Rechnungen/Angebote, Kunden/Projekte und Belege – parallel, je Gruppe begrenzt.
 * SQLite-LIKE (Prisma `contains`) ist für ASCII-Zeichen case-insensitiv.
 */
/** Großbuchstaben und Ziffern, ohne Trennzeichen (LIKE-Platzhalter % und _ fallen dabei mit heraus). */
export const compactNumber = (q: string) => q.toUpperCase().replace(/[^A-Z0-9]/g, "");

export async function globalSearch(query: string): Promise<SearchResponse> {
  const q = query;
  const amount = parseAmountQuery(q);
  const amountRange = amount ? { gte: amount.min, lte: amount.max } : undefined;
  const contains = { contains: q };
  // Nummern auch ohne Trennzeichen finden: „abcr202611120001“, „ABC R 20261112“ → ABC-R-20261112-0001
  const compactQ = compactNumber(q);
  const numberIds =
    compactQ.length >= 4
      ? (await db.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Document" WHERE "number" IS NOT NULL AND REPLACE(REPLACE(REPLACE(UPPER("number"), '-', ''), ' ', ''), '/', '') LIKE ${`%${compactQ}%`} LIMIT 50`).map((r) => r.id)
      : [];

  const [documents, customers, projects, receipts] = await Promise.all([
    db.document.findMany({
      where: {
        OR: [
          { number: contains },
          ...(numberIds.length ? [{ id: { in: numberIds } }] : []),
          { buyerName: contains },
          { subject: contains },
          { customer: { is: { OR: [{ companyName: contains }, { contactName: contains }, { shortCode: contains }, { customerNumber: contains }] } } },
          ...(amountRange ? [{ grossTotal: amountRange }] : []),
        ],
      },
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
      take: 8,
      select: { id: true, type: true, status: true, number: true, buyerName: true, subject: true, grossTotal: true, issueDate: true, customer: { select: { companyName: true, contactName: true } } },
    }),
    db.customer.findMany({
      where: { OR: [{ companyName: contains }, { contactName: contains }, { shortCode: contains }, { customerNumber: contains }, { email: contains }, { city: contains }] },
      orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { companyName: "asc" }],
      take: 5,
      select: { id: true, type: true, companyName: true, contactName: true, customerNumber: true, shortCode: true, city: true, archivedAt: true },
    }),
    db.project.findMany({
      where: { OR: [{ name: contains }, { customer: { is: { OR: [{ companyName: contains }, { shortCode: contains }] } } }] },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      take: 5,
      select: { id: true, name: true, color: true, status: true, customer: { select: { companyName: true, contactName: true } } },
    }),
    db.receipt.findMany({
      where: {
        OR: [{ supplierName: contains }, { receiptNumber: contains }, { description: contains }, { fileName: contains }, ...(amountRange ? [{ grossAmount: amountRange }] : [])],
      },
      orderBy: [{ receiptDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
      take: 6,
      select: { id: true, status: true, supplierName: true, receiptNumber: true, receiptDate: true, grossAmount: true, fileName: true, paidAt: true },
    }),
  ]);

  const docHits: SearchHit[] = documents.map((d) => {
    const customer = d.buyerName ?? d.customer?.companyName ?? d.customer?.contactName ?? "Ohne Kunde";
    return {
      kind: d.type,
      id: d.id,
      title: d.number ?? `${DOC_LABEL[d.type]} (Entwurf)`,
      subtitle: join(customer, d.number && DOC_LABEL[d.type], formatDate(d.issueDate)),
      href: `${d.type === "QUOTE" ? "/angebote" : "/rechnungen"}/${d.id}`,
      amount: d.grossTotal.toNumber(),
      status: d.status,
    };
  });

  const customerHits: SearchHit[] = customers.map((c) => ({
    kind: "CUSTOMER",
    id: c.id,
    title: c.companyName ?? c.contactName ?? c.customerNumber,
    subtitle: join(c.customerNumber, c.shortCode && `Kürzel ${c.shortCode}`, c.companyName && c.contactName, c.city, c.archivedAt && "archiviert"),
    href: `/kunden?kunde=${c.id}`,
  }));

  const projectHits: SearchHit[] = projects.map((p) => ({
    kind: "PROJECT",
    id: p.id,
    title: p.name,
    subtitle: join("Projekt", p.customer.companyName ?? p.customer.contactName, PROJECT_STATUS[p.status]),
    href: `/kunden?tab=projekte&projekt=${p.id}`,
    color: p.color,
    status: p.status,
  }));

  const receiptHits: SearchHit[] = receipts.map((r) => ({
    kind: "RECEIPT",
    id: r.id,
    title: r.supplierName ?? r.fileName,
    subtitle: join(r.receiptNumber && `Nr. ${r.receiptNumber}`, r.receiptDate && formatDate(r.receiptDate), r.status === "BOOKED" ? (r.paidAt ? "Bezahlt" : "Unbezahlt") : RECEIPT_STATUS[r.status]),
    href: `/belege/${r.id}`,
    amount: r.grossAmount?.toNumber() ?? null,
    status: r.status,
  }));

  return { query: q, documents: docHits, contacts: [...customerHits, ...projectHits], receipts: receiptHits };
}
