"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { calculate } from "@/lib/calc";
import { addDays, fromDateInput, todayInput } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/format";
import { getCompanySettings } from "@/features/settings/queries";
import { invoiceHeadFromQuote } from "./from-quote";
import { parseAcceptedOptions } from "./accepted-options";
import { allBilled } from "./billing-progress";
import { rowToDraft, type DocumentRow } from "./mappers";
import { downPaymentSchema, rateNet, type DownPaymentInput } from "./payment-plan";
import { allSections, EMPTY_STRUCTURE, parseStructure, serializeStructure } from "./structure";

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Abschlagsrechnung zu einem festgeschriebenen Angebot, als Entwurf. `rateIndex` ist die Rate im Zahlungsplan (`custom`
 * überschreibt Anlass und Höhe), `null` ein freier Abschlag: ohne Zahlungsplan oder zusätzlich dazu, mit der nächsten
 * freien Nummer hinter den Raten des Plans. Bei mehreren
 * Steuersätzen im Angebot wird der Betrag anteilig je Satz aufgeteilt (eine Position je Satz), damit Umsatzsteuer und
 * spätere Abzüge in der Schlussrechnung stimmen. Gibt es zu einer Rate schon eine Rechnung (Entwurf oder
 * festgeschrieben, nicht storniert), öffnet die App diese statt einer zweiten.
 */
export async function createDownPaymentInvoice(quoteId: string, rateIndex: number | null, custom?: DownPaymentInput): Promise<ActionResult<{ id: string }>> {
  const quote = await db.document.findUnique({ where: { id: quoteId }, include: { items: true, customer: { select: { paymentTermDays: true } } } });
  if (!quote || quote.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (!quote.finalizedAt) return { ok: false, message: "Schreib das Angebot zuerst fest." };
  if (["REJECTED", "CANCELLED", "SUPERSEDED"].includes(quote.status)) return { ok: false, message: "Für dieses Angebot lassen sich keine Abschläge mehr stellen." };
  const structure = parseStructure(quote.structure);
  const plan = structure?.paymentPlan;
  const planned = rateIndex === null ? undefined : plan?.rates[rateIndex];
  if (rateIndex !== null && !planned) return { ok: false, message: "Diesen Abschlag gibt es im Zahlungsplan nicht." };
  const input = custom ? downPaymentSchema.safeParse(custom) : null;
  if (input && !input.success) return { ok: false, message: "Prüf den Anteil oder Betrag des Abschlags. Mehr als 100 % geht nicht." };
  const rate = input?.data ?? planned;
  if (!rate) return { ok: false, message: "Trag einen Anteil oder Betrag für den Abschlag ein." };
  // Freie Abschläge zählen hinter dem Plan weiter, auch hinter stornierten: Deren Nummer gehört ihrer Korrektur
  const last = rateIndex === null ? await db.document.aggregate({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: "DOWN" }, _max: { installmentNo: true } }) : null;
  const no = rateIndex === null ? Math.max(plan?.rates.length ?? 0, last?._max.installmentNo ?? 0) + 1 : rateIndex + 1;

  const existing = await db.document.findFirst({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: "DOWN", installmentNo: no, status: { not: "CANCELLED" } }, select: { id: true } });
  if (existing) return { ok: true, message: `Die ${no}. Abschlagsrechnung gibt es schon.`, data: { id: existing.id } };
  if (await db.document.count({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: "FINAL", status: { not: "CANCELLED" } } }))
    return { ok: false, message: "Die Schlussrechnung ist schon gestellt, weitere Abschläge passen nicht mehr." };
  const invoices = await db.document.findMany({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: null, status: { not: "CANCELLED" } }, select: { items: { select: { section: true, quantity: true, unitCode: true, lineNet: true } } } });
  const billed = invoices.map((x) => ({ lines: x.items.map((i) => ({ section: i.section ?? "", quantity: i.quantity.toNumber(), unitCode: i.unitCode, net: i.lineNet.toNumber() })) }));
  if (billed.length && allBilled(structure, rowToDraft(quote as unknown as DocumentRow).items, billed, parseAcceptedOptions(quote.acceptedOptions)))
    return { ok: false, message: "Das Angebot ist schon ganz abgerechnet, ein Abschlag passt nicht mehr." };

  // Basis: die Angebotssumme netto (ohne Richtwerte, Optionen und laufende Kosten), wie sie im Angebot steht
  const quoteNet = quote.netTotal.toNumber();
  const amount = rateNet(rate, quoteNet);
  if (amount <= 0) return { ok: false, message: quoteNet > 0 ? "Trag einen Anteil oder Betrag über 0 ein." : "Das Angebot hat keine feste Summe. Trag den Abschlag als Betrag ein." };
  const accepted = parseAcceptedOptions(quote.acceptedOptions);
  const ordered = quote.items.filter((it) => {
    const section = allSections(structure).find((s) => s.section.key === it.section)?.section;
    return !section?.cycle && (!section?.option || accepted.has(section.key));
  });
  // Besteht das Angebot nur aus Richtwerten (Stunden nach Aufwand), geben sie die Aufteilung auf die Steuersätze vor
  const fixed = ordered.filter((it) => !it.estimate && !it.quantityMax);
  const binding = fixed.length ? fixed : ordered;
  const groups = new Map<string, { taxRate: string; taxCategory: string; net: number }>();
  for (const it of binding) {
    const key = `${it.taxRate.toString()}|${it.taxCategory}`;
    const g = groups.get(key) ?? { taxRate: it.taxRate.toString(), taxCategory: it.taxCategory, net: 0 };
    g.net += it.lineNet.toNumber();
    groups.set(key, g);
  }
  const parts = [...groups.values()].filter((g) => g.net > 0);
  if (parts.length === 0) return { ok: false, message: "Das Angebot hat keine Positionen, auf die ein Abschlag passt." };
  const base = parts.reduce((s, g) => s + g.net, 0);
  // Anteilig je Steuersatz, der letzte Teil nimmt die Rundungsdifferenz
  let left = amount;
  const shares = parts.map((g, i) => {
    const net = i === parts.length - 1 ? r2(left) : r2((amount * g.net) / base);
    left = r2(left - net);
    return { ...g, net };
  });

  const share = rate.kind === "percent" ? `${rate.value.toLocaleString("de-DE", { maximumFractionDigits: 2 })} % von ${formatCurrency(quoteNet)} netto` : `${formatCurrency(amount)} netto`;
  // Weicht die Höhe vom Plan ab, beruft sich die Rechnung nicht auf ihn
  const byPlan = !!planned && planned.kind === rate.kind && planned.value === rate.value;
  const title = `${no}. Abschlag ${rate.label}`.trim();
  const description = `${byPlan ? "Gemäß Zahlungsplan im Angebot" : "Abschlag zum Angebot"} ${quote.number ?? ""} vom ${formatDate(quote.issueDate)}: ${share}.`.replace(/\s+/g, " ");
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
        // Anrede wie im Angebot; Gliederung und Konditionen bleiben dort
        structure: structure?.salutation.trim() ? serializeStructure({ ...EMPTY_STRUCTURE, salutation: structure.salutation }) : null,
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
