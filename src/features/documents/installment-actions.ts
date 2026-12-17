"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { calculate } from "@/lib/calc";
import { addDays, fromDateInput, todayInput } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/format";
import { getCompanySettings } from "@/features/settings/queries";
import { invoiceHeadFromQuote } from "./from-quote";
import { rateNet } from "./payment-plan";
import { parseStructure } from "./structure";

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Abschlagsrechnung nach dem Zahlungsplan eines Angebots: ein Entwurf über den Anteil der Rate. Bei mehreren
 * Steuersätzen im Angebot wird der Betrag anteilig je Satz aufgeteilt (eine Position je Satz), damit Umsatzsteuer und
 * spätere Abzüge in der Schlussrechnung stimmen. Gibt es zu dieser Rate schon eine Rechnung (Entwurf oder
 * festgeschrieben, nicht storniert), öffnet die App diese statt einer zweiten.
 */
export async function createDownPaymentInvoice(quoteId: string, rateIndex: number): Promise<ActionResult<{ id: string }>> {
  const quote = await db.document.findUnique({ where: { id: quoteId }, include: { items: true, customer: { select: { paymentTermDays: true } } } });
  if (!quote || quote.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (!quote.finalizedAt) return { ok: false, message: "Schreib das Angebot zuerst fest." };
  if (["REJECTED", "CANCELLED", "SUPERSEDED"].includes(quote.status)) return { ok: false, message: "Für dieses Angebot lassen sich keine Abschläge mehr stellen." };
  const plan = parseStructure(quote.structure)?.paymentPlan;
  const rate = plan?.rates[rateIndex];
  if (!plan || !rate) return { ok: false, message: "Diesen Abschlag gibt es im Zahlungsplan nicht." };
  const no = rateIndex + 1;

  const existing = await db.document.findFirst({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: "DOWN", installmentNo: no, status: { not: "CANCELLED" } }, select: { id: true } });
  if (existing) return { ok: true, message: `Die ${no}. Abschlagsrechnung gibt es schon.`, data: { id: existing.id } };
  if (await db.document.count({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: "FINAL", status: { not: "CANCELLED" } } }))
    return { ok: false, message: "Die Schlussrechnung ist schon gestellt, weitere Abschläge passen nicht mehr." };

  // Basis: die Angebotssumme netto (ohne Richtwerte, Optionen und laufende Kosten), wie sie im Angebot steht
  const quoteNet = quote.netTotal.toNumber();
  const amount = rateNet(rate, quoteNet);
  if (amount <= 0) return { ok: false, message: "Der Abschlag ergibt keinen Betrag." };
  const binding = quote.items.filter((it) => !it.estimate && !it.quantityMax);
  const groups = new Map<string, { taxRate: string; taxCategory: string; net: number }>();
  for (const it of binding) {
    const key = `${it.taxRate.toString()}|${it.taxCategory}`;
    const g = groups.get(key) ?? { taxRate: it.taxRate.toString(), taxCategory: it.taxCategory, net: 0 };
    g.net += it.lineNet.toNumber();
    groups.set(key, g);
  }
  const parts = [...groups.values()].filter((g) => g.net > 0);
  if (parts.length === 0) return { ok: false, message: "Das Angebot hat keine verbindlichen Positionen." };
  const base = parts.reduce((s, g) => s + g.net, 0);
  // Anteilig je Steuersatz, der letzte Teil nimmt die Rundungsdifferenz
  let left = amount;
  const shares = parts.map((g, i) => {
    const net = i === parts.length - 1 ? r2(left) : r2((amount * g.net) / base);
    left = r2(left - net);
    return { ...g, net };
  });

  const share = rate.kind === "percent" ? `${rate.value.toLocaleString("de-DE", { maximumFractionDigits: 2 })} % von ${formatCurrency(quoteNet)} netto` : `${formatCurrency(amount)} netto`;
  const title = `${no}. Abschlag ${rate.label}`.trim();
  const description = `Gemäß Zahlungsplan im Angebot ${quote.number ?? ""} vom ${formatDate(quote.issueDate)}: ${share}.`.replace(/\s+/g, " ");
  const lines = shares.map((g) => ({
    title: shares.length > 1 ? `${title} (${g.taxRate} %)` : title,
    description,
    quantity: "1",
    unitCode: "LS",
    unitPrice: String(g.net),
    discountPercent: "0",
    taxRate: g.taxRate,
    taxCategory: g.taxCategory,
  }));

  const company = await getCompanySettings();
  const today = todayInput();
  const termDays = quote.customer?.paymentTermDays ?? company?.paymentTermDays ?? 14;
  const totals = calculate(lines, { smallBusiness: company?.isSmallBusiness });
  const invoice = await db.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: {
        ...invoiceHeadFromQuote(quote),
        installmentKind: "DOWN",
        installmentNo: no,
        issueDate: fromDateInput(today)!,
        dueDate: fromDateInput(addDays(today, termDays)),
        // Abschlag vor der Leistung: Leistungsdatum aus dem Angebot, sonst heute (im Editor änderbar)
        serviceDateStart: quote.serviceDateStart ?? fromDateInput(today),
        serviceDateEnd: quote.serviceDateStart ? quote.serviceDateEnd : null,
        subject: [quote.subject, `${no}. Abschlagsrechnung`].filter(Boolean).join(" – "),
        netTotal: totals.net,
        taxTotal: totals.tax,
        grossTotal: totals.gross,
        items: {
          create: lines.map((it, i) => ({
            position: i + 1,
            title: it.title,
            description: it.description,
            quantity: it.quantity,
            unitCode: it.unitCode,
            unitPrice: it.unitPrice,
            discountPercent: it.discountPercent,
            taxRate: totals.lines[i].taxRate,
            taxCategory: totals.lines[i].taxCategory,
            lineNet: totals.lines[i].net,
          })),
        },
      },
    });
    // Wer einen Abschlag stellt, hat den Auftrag
    if (quote.status === "OPEN") await tx.document.update({ where: { id: quote.id }, data: { status: "ACCEPTED", acceptedAt: new Date() } });
    return created;
  });
  refresh();
  return { ok: true, message: `${no}. Abschlagsrechnung als Entwurf erstellt.`, data: { id: invoice.id } };
}
