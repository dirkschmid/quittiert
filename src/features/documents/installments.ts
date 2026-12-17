import "server-only";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { toDateInput } from "@/lib/dates";
import { rateNet } from "./payment-plan";
import { parseStructure } from "./structure";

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

/**
 * Fällige Abschläge fürs Dashboard: Raten mit Datum bis heute, zu denen es noch keine Abschlagsrechnung gibt (auch
 * keinen Entwurf), aus festgeschriebenen, gültigen Angeboten ohne Schlussrechnung.
 */
export async function dueDownPayments(now: Date) {
  const today = toDateInput(now);
  const quotes = await db.document.findMany({
    where: { type: "QUOTE", finalizedAt: { not: null }, status: { in: ["OPEN", "ACCEPTED"] }, structure: { contains: '"paymentPlan":{' } },
    select: { id: true, number: true, subject: true, buyerName: true, netTotal: true, structure: true, derivedDocuments: { where: { type: "INVOICE", status: { not: "CANCELLED" }, installmentKind: { not: null } }, select: { installmentKind: true, installmentNo: true } } },
  });
  const due: { quoteId: string; label: string; text: string; net: number; due: string }[] = [];
  for (const q of quotes) {
    const plan = parseStructure(q.structure)?.paymentPlan;
    if (!plan || q.derivedDocuments.some((d) => d.installmentKind === "FINAL")) continue;
    const issued = new Set(q.derivedDocuments.map((d) => d.installmentNo));
    plan.rates.forEach((r, i) => {
      if (!r.due || r.due > today || issued.has(i + 1)) return;
      due.push({ quoteId: q.id, label: [q.number, q.buyerName].filter(Boolean).join(" · ") || "Angebot", text: `${i + 1}. Abschlag ${r.label} seit ${formatDate(r.due)}`.replace(/\s+/g, " "), net: rateNet(r, q.netTotal.toNumber()), due: r.due });
    });
  }
  due.sort((a, b) => a.due.localeCompare(b.due));
  return { count: due.length, total: r2(due.reduce((s, d) => s + d.net, 0)), first: due[0] ? { id: due[0].quoteId, label: due[0].label, text: due[0].text } : null };
}
