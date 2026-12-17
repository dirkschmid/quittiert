import "server-only";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Abschlagsrechnungen eines Angebots, die zählen: festgeschrieben und nicht storniert */
export const countingDownPayments = (quoteId: string) =>
  db.document.findMany({
    where: { sourceDocumentId: quoteId, type: "INVOICE", installmentKind: "DOWN", finalizedAt: { not: null }, status: { not: "CANCELLED" } },
    include: { items: true },
    orderBy: [{ installmentNo: "asc" }, { issueDate: "asc" }],
  });

/**
 * Abzugszeilen der Schlussrechnung: je Abschlagsrechnung und Steuersatz eine Zeile mit Menge −1 und dem Nettobetrag,
 * „Abzüglich 1. Abschlagsrechnung MD-R-… vom …“. So weist die Schlussrechnung die vorab berechneten Entgelte und
 * Steuerbeträge aus (§ 14 Abs. 5 Satz 2 UStG), ihre Summen sind der Restbetrag.
 */
export async function downPaymentDeductions(quoteId: string) {
  const downs = await countingDownPayments(quoteId);
  return downs.flatMap((d) => {
    const groups = new Map<string, { taxRate: string; taxCategory: string; net: number }>();
    for (const it of d.items) {
      const key = `${it.taxRate.toString()}|${it.taxCategory}`;
      const g = groups.get(key) ?? { taxRate: it.taxRate.toString(), taxCategory: it.taxCategory, net: 0 };
      g.net = r2(g.net + it.lineNet.toNumber());
      groups.set(key, g);
    }
    const name = `Abzüglich ${d.installmentNo ? `${d.installmentNo}. ` : ""}Abschlagsrechnung ${d.number ?? ""} vom ${formatDate(d.issueDate)}`.replace(/\s+/g, " ");
    return [...groups.values()]
      .filter((g) => g.net !== 0)
      .map((g) => ({
        articleNumber: null,
        title: groups.size > 1 ? `${name} (${g.taxRate} %)` : name,
        description: null,
        quantity: "-1",
        unitCode: "LS",
        unitPrice: String(g.net),
        discountPercent: "0",
        taxRate: g.taxRate,
        taxCategory: g.taxCategory,
        section: null as string | null,
      }));
  });
}
