"use server";

import { newAddressForm } from "@/lib/address-form";
import { usesFirstPerson } from "@/features/conditions/blocks";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { calculate } from "@/lib/calc";
import { addDays, fromDateInput, todayInput } from "@/lib/dates";
import { allocateDocumentNumber } from "@/lib/numbering";
import { DEFAULT_NUMBER_TEMPLATES, suggestCompanyCode, usesCustomerCode, type NumberedType } from "@/lib/number-format";
import { paymentState } from "@/lib/payments";
import { syncPaymentStatus } from "@/features/payments/sync";
import { deriveShortCode } from "@/lib/short-code";
import { getCompanySettings } from "@/features/settings/queries";
import { formatCurrency, formatDate } from "@/lib/format";
import { logChange } from "@/lib/server/change-log";
import { archiveDocument } from "./archive";
import { isRejectionReason, rejectionLabel } from "./follow-up";
import { REPLACEABLE_STATUSES } from "./revision";
import { rowToDraft, type DocumentRow } from "./mappers";
import { allBilled } from "./billing-progress";
import { allSections, parseStructure, pickSections, serializeStructure } from "./structure";
import { parseAcceptedOptions } from "./accepted-options";
import { applyAcceptedOptions } from "./quote-options";
import { finalizeRequirements, requirementsToFieldErrors } from "./requirements";
import type { DocumentDraft, DocumentStatusValue } from "./types";
import { storeDocumentDraft } from "./persist";
import { invoiceHeadFromQuote } from "./from-quote";
import { latestCorrection } from "./corrections";
import { downPaymentDeductions } from "./installments";
import { invoicesForReceipts } from "./receipt-billing";

export async function saveDocument(id: string | null, input: DocumentDraft, opts: { timeEntryIds?: string[] } = {}): Promise<ActionResult<{ id: string }>> {
  const result = await storeDocumentDraft(id, input, opts);
  if (result.ok) refresh();
  return result;
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/**
 * Nummer nach Vorlage aus den Einstellungen, z. B. ABC-R-20261112-0001. Das eigene Firmenkürzel wird bei Bedarf
 * einmalig aus dem Firmennamen abgeleitet und gespeichert. Ein Kundenkürzel wird nur gebraucht, wenn eine eigene
 * Vorlage {CUSTOMER} enthält.
 */
async function nextDocumentNumber(
  tx: Tx,
  type: NumberedType,
  date: Date,
  company: Awaited<ReturnType<typeof getCompanySettings>>,
  buyer: { customerId: string | null; buyerName: string | null },
) {
  const template =
    (type === "INVOICE" ? company?.invoiceNumberTemplate : type === "QUOTE" ? company?.quoteNumberTemplate : company?.cancellationNumberTemplate) ??
    DEFAULT_NUMBER_TEMPLATES[type];
  let code = company?.companyShortCode ?? null;
  if (!code) {
    code = suggestCompanyCode(company?.companyName);
    if (company) await tx.companySettings.update({ where: { id: 1 }, data: { companyShortCode: code } });
  }
  let customer: string | null = null;
  if (usesCustomerCode(template)) {
    customer = buyer.customerId ? ((await tx.customer.findUnique({ where: { id: buyer.customerId }, select: { shortCode: true } }))?.shortCode ?? null) : null;
    if (!customer) {
      const taken = (await tx.customer.findMany({ where: { shortCode: { not: null } }, select: { shortCode: true } })).map((c) => c.shortCode!);
      customer = deriveShortCode(buyer.buyerName ?? "Kunde", taken);
      if (buyer.customerId) await tx.customer.update({ where: { id: buyer.customerId }, data: { shortCode: customer } });
    }
  }
  return allocateDocumentNumber(tx, type, template, { company: code, customer, date });
}

/** Festschreiben: vergibt die fortlaufende Nummer und sperrt das Dokument gegen Änderungen. */
export async function finalizeDocument(id: string): Promise<ActionResult<{ number: string }>> {
  const company = await getCompanySettings();
  // Pflichtangaben vorab prüfen, damit der Editor die betroffenen Felder markieren kann
  const pending = await db.document.findUnique({ where: { id }, include: { items: { orderBy: { position: "asc" } } } });
  if (pending?.status === "DRAFT") {
    const missing = finalizeRequirements(rowToDraft(pending as unknown as DocumentRow), company);
    if (missing.length)
      return {
        ok: false,
        message: `${pending.type === "INVOICE" ? "Für eine Rechnung" : "Für ein Angebot"} fehlt noch etwas: ${missing.map((m) => m.message).join(" ")}`,
        fieldErrors: requirementsToFieldErrors(missing),
      };
  }
  try {
    const result = await db.$transaction(async (tx) => {
      const doc = await tx.document.findUnique({ where: { id }, include: { items: { orderBy: { position: "asc" } } } });
      if (!doc) throw new Error("Dokument nicht gefunden");
      if (doc.status !== "DRAFT") throw new Error("Dokument ist bereits festgeschrieben");
      const problems = finalizeRequirements(rowToDraft(doc as unknown as DocumentRow), company);
      if (problems.length) throw new Error(problems.map((p) => p.message).join(" "));

      const number = await nextDocumentNumber(tx, doc.type as NumberedType, doc.issueDate, company, { customerId: doc.customerId, buyerName: doc.buyerName });
      const now = new Date();
      await tx.document.update({
        where: { id },
        data: {
          number,
          status: "OPEN",
          finalizedAt: now,
          smallBusiness: !!company?.isSmallBusiness, // Snapshot – bleibt auch bei späterem Wechsel gültig
          sentAt: now,
          // Snapshot der Zahlungsdaten – spätere Änderungen der Bankverbindung ändern alte Rechnungen nicht
          sellerIban: company?.iban ?? null,
          sellerBic: company?.bic ?? null,
          sellerAccountName: company?.accountHolder ?? company?.companyName ?? null,
          paymentReference: doc.paymentReference ?? number,
        },
      });
      // Neue Fassung eines Angebots: Das alte gilt ab jetzt als ersetzt und zählt nicht mehr in die Annahmequote
      if (doc.type === "QUOTE" && doc.supersedesId) {
        const old = await tx.document.findUnique({ where: { id: doc.supersedesId }, select: { id: true, status: true, number: true } });
        if (old && (REPLACEABLE_STATUSES as readonly string[]).includes(old.status)) {
          await tx.document.update({ where: { id: old.id }, data: { status: "SUPERSEDED" } });
          await logChange(tx, {
            entity: "document",
            entityId: old.id,
            refId: old.id,
            action: "update",
            channel: "Angebot",
            changes: [
              { field: "status", label: "Status", from: old.status === "REJECTED" ? "Abgelehnt" : "Gesendet", to: "Ersetzt" },
              { field: "supersededBy", label: "Ersetzt durch", from: null, to: number },
            ],
          });
        }
      }
      return number;
    });
    // Versandfassung revisionssicher ablegen (PDF + XRechnung). Fehler hier blockieren das Festschreiben nicht –
    // das Archiv wird dann beim ersten Abruf nachgeholt.
    await archiveDocument(id).catch((e) => console.error("Archivierung fehlgeschlagen", id, e));
    refresh();
    return { ok: true, message: `${result} festgeschrieben & archiviert`, data: { number: result } };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Festschreiben fehlgeschlagen" };
  }
}

const ALLOWED: Record<string, DocumentStatusValue[]> = {
  QUOTE: ["OPEN", "ACCEPTED", "REJECTED"],
  INVOICE: ["OPEN", "PAID", "OVERDUE"],
};

/**
 * Statuswechsel. Bei Rechnungen ist „bezahlt“ an Zahlungen gebunden:
 *  PAID    → verbucht eine Zahlung über den offenen Rest (heute, Überweisung)
 *  OPEN    → nur ohne erfasste Zahlungen
 *  OVERDUE → manuelle Markierung, nur solange noch etwas offen ist
 */
export async function setDocumentStatus(id: string, status: DocumentStatusValue): Promise<ActionResult> {
  const doc = await db.document.findUnique({
    where: { id },
    select: { type: true, status: true, grossTotal: true, payments: { select: { amount: true, paymentDate: true } } },
  });
  if (!doc) return { ok: false, message: "Dokument nicht gefunden" };
  if (doc.status === "DRAFT") return { ok: false, message: "Entwürfe zuerst festschreiben" };
  if (doc.status === "SUPERSEDED") return { ok: false, message: "Das Angebot ist durch eine neue Fassung ersetzt. Löse erst die Verknüpfung." };
  if (!ALLOWED[doc.type]?.includes(status)) return { ok: false, message: "Statuswechsel nicht erlaubt" };

  if (doc.type === "INVOICE") {
    const state = paymentState(doc.grossTotal, doc.payments);
    if (status === "PAID") {
      if (state.open <= 0) return { ok: false, message: "Rechnung ist bereits vollständig bezahlt" };
      await db.$transaction(async (tx) => {
        await tx.payment.create({ data: { documentId: id, amount: state.open, paymentDate: fromDateInput(todayInput())!, method: "BANK_TRANSFER", note: "Als bezahlt markiert" } });
        await syncPaymentStatus(tx, id);
      });
      refresh();
      return { ok: true, message: "Zahlung über den Restbetrag erfasst" };
    }
    if (doc.payments.length > 0)
      return { ok: false, message: "Es sind Zahlungen erfasst – bitte zuerst die Zahlungen korrigieren" };
    await db.document.update({ where: { id }, data: { status } });
    refresh();
    return { ok: true, message: status === "OVERDUE" ? "Als überfällig markiert" : "Als offen markiert" };
  }

  await db.document.update({
    where: { id },
    data: {
      status,
      acceptedAt: status === "ACCEPTED" || status === "REJECTED" ? new Date() : null,
      // Grund gehört nur zur Absage; wer zurück auf offen oder angenommen stellt, löscht ihn
      ...(status !== "REJECTED" && { rejectionReason: null, rejectionNote: null }),
    },
  });
  refresh();
  const labels: Record<string, string> = { OPEN: "gesendet", ACCEPTED: "angenommen", REJECTED: "abgelehnt" };
  return { ok: true, message: `Als ${labels[status]} markiert` };
}

/** Angebot absagen, mit Grund (für die Annahmequote) und optionaler Notiz. */
export async function rejectQuote(id: string, reason: string, note?: string): Promise<ActionResult> {
  if (!isRejectionReason(reason)) return { ok: false, message: "Bitte einen Grund wählen" };
  const doc = await db.document.findUnique({ where: { id }, select: { type: true, status: true } });
  if (!doc || doc.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (doc.status === "DRAFT") return { ok: false, message: "Entwürfe zuerst festschreiben" };
  if (doc.status === "SUPERSEDED") return { ok: false, message: "Das Angebot ist durch eine neue Fassung ersetzt. Löse erst die Verknüpfung." };
  await db.document.update({
    where: { id },
    data: { status: "REJECTED", acceptedAt: new Date(), rejectionReason: reason, rejectionNote: note?.trim().slice(0, 500) || null },
  });
  refresh();
  return { ok: true, message: `Als abgelehnt markiert: ${rejectionLabel(reason)}` };
}

/** Nachfassen vermerken: Die Erinnerung ruht danach eine Woche. */
export async function markFollowedUp(id: string): Promise<ActionResult> {
  const doc = await db.document.findUnique({ where: { id }, select: { type: true, status: true } });
  if (!doc || doc.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (doc.status !== "OPEN") return { ok: false, message: "Nachfassen geht nur bei gesendeten Angeboten" };
  await db.document.update({ where: { id }, data: { followedUpAt: new Date(), followUpCount: { increment: 1 } } });
  refresh();
  return { ok: true, message: "Nachgefasst vermerkt. Die Erinnerung ruht jetzt eine Woche." };
}

/**
 * Als versendet markieren (Tag als JJJJ-MM-TT) oder die Markierung zurücknehmen (null). Die App verschickt nicht selbst,
 * deshalb sagt nur dieser Schritt, dass ein festgeschriebenes Dokument beim Kunden ist.
 */
export async function setDispatched(id: string, date: string | null): Promise<ActionResult> {
  const doc = await db.document.findUnique({ where: { id }, select: { finalizedAt: true } });
  if (!doc) return { ok: false, message: "Dokument nicht gefunden" };
  if (!doc.finalizedAt) return { ok: false, message: "Entwürfe zuerst festschreiben" };
  if (date !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !fromDateInput(date)) return { ok: false, message: "Bitte ein Datum wählen" };
    if (date > todayInput()) return { ok: false, message: "Das Datum liegt in der Zukunft" };
  }
  await db.document.update({ where: { id }, data: { dispatchedAt: date === null ? null : date === todayInput() ? new Date() : fromDateInput(date) } });
  refresh();
  return { ok: true, message: date === null ? "Markierung zurückgenommen" : "Als versendet markiert" };
}

/** Kennung für „Positionen ohne Abschnitt“ bei der Auswahl einer Teilrechnung */
const GENERAL_SECTION = "";

/**
 * Angebot → neuer Rechnungsentwurf mit Kundendaten. Ohne `sections` mit allen Positionen; mit `sections` nur die
 * gewählten Abschnitte (Teilrechnung, z. B. nur B1 und C1 im Dezember; "" = Positionen ohne Abschnitt).
 * Richtwerte werden zu normalen Positionen mit der unteren Menge der Spanne – im Entwurf anpassen.
 */
/**
 * Teil- und Monatsabrechnung: `shares` rechnet Pauschalen anteilig ab (Prozent je Abschnitt), `time` ersetzt die
 * Positionen eines Aufwand-Abschnitts durch die erfassten Zeiten (eine Position, Satz aus dem Angebot, Einträge
 * werden verknüpft und gelten als abgerechnet), `period` setzt den Leistungszeitraum.
 */
export type ConvertOptions = {
  shares?: Record<string, number>;
  time?: { section: string; entryIds: string[] }[];
  period?: { start: string; end: string };
  /** Schlussrechnung nach Zahlungsplan: zieht die gestellten Abschlagsrechnungen ab (§ 14 Abs. 5 UStG) */
  final?: boolean;
};

export async function convertQuoteToInvoice(quoteId: string, sections?: string[], opts: ConvertOptions = {}): Promise<ActionResult<{ id: string }>> {
  const quote = await db.document.findUnique({
    where: { id: quoteId },
    include: { items: { orderBy: { position: "asc" } }, customer: { select: { paymentTermDays: true } } },
  });
  if (!quote || quote.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (quote.status === "SUPERSEDED") return { ok: false, message: "Das Angebot ist durch eine neue Fassung ersetzt. Wandle die neue Fassung in eine Rechnung um." };
  const company = await getCompanySettings();
  const today = todayInput();
  const termDays = quote.customer?.paymentTermDays ?? company?.paymentTermDays ?? 14;

  const structure = parseStructure(quote.structure);
  const chosen = sections ? new Set(sections) : null;
  const secOf = (key: string | null) => (key ? allSections(structure).find((s) => s.section.key === key)?.section : undefined);
  // Wiederkehrende Beträge laufen über „Als Abo anlegen“, Optionen nur, wenn du sie gewählt hast
  // Abschnitte mit erfassten Zeiten: Zeiten statt der Angebotspositionen
  const timeBySection = new Map((opts.time ?? []).filter((t) => t.entryIds.length > 0).map((t) => [t.section, t.entryIds]));
  const entries = timeBySection.size
    ? await db.timeEntry.findMany({
        where: { id: { in: [...timeBySection.values()].flat() }, customerId: quote.customerId ?? "", invoiced: false },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
      })
    : [];
  const picked = (chosen ? quote.items.filter((it) => chosen.has(it.section ?? GENERAL_SECTION)) : quote.items.filter((it) => !secOf(it.section)?.option))
    .filter((it) => !secOf(it.section)?.cycle)
    .filter((it) => !timeBySection.has(it.section ?? ""));
  if (picked.length === 0 && entries.length === 0) return { ok: false, message: "Die gewählten Abschnitte enthalten keine Positionen für eine einmalige Rechnung (wiederkehrende Beträge legst du als Abo an)" };
  const sectionKeys = new Set(picked.map((it) => it.section).filter((s): s is string => !!s));
  // Richtwerte: Positionen mit Spanne oder Richtwert-Kennzeichen, bei Pauschalen der ganze Richtwert-Abschnitt; Optionen sind keine Richtwerte
  const estimates = picked.filter((it) => !secOf(it.section)?.option && (it.estimate || it.quantityMax) && (!isFlat(it.section) || secOf(it.section)?.estimate)).length;

  // Pauschal-Abschnitte (z. B. B1, C1) werden eine Position: „B1 Klärung und Konzept – Pauschale“, Leistungen als Aufzählung
  function isFlat(key: string | null) {
    return !!key && allSections(structure).some((s) => s.section.key === key && s.section.mode === "flat");
  }
  type Line = { articleNumber: string | null; title: string; description: string | null; quantity: string; unitCode: string; unitPrice: string; discountPercent: string; taxRate: string; taxCategory: string; section: string | null };
  const lines: Line[] = [];
  const done = new Set<string>();
  for (const it of picked) {
    const plain: Line = { articleNumber: it.articleNumber, title: it.title, description: it.description, quantity: it.quantity.toString(), unitCode: it.unitCode, unitPrice: it.unitPrice.toString(), discountPercent: it.discountPercent.toString(), taxRate: it.taxRate.toString(), taxCategory: it.taxCategory, section: it.section };
    if (!isFlat(it.section)) {
      lines.push(plain);
      continue;
    }
    if (done.has(it.section!)) continue;
    done.add(it.section!);
    const group = picked.filter((x) => x.section === it.section);
    const rates = new Set(group.map((x) => `${x.taxRate.toString()}|${x.taxCategory}`));
    if (rates.size > 1) {
      lines.push(...group.map((x) => ({ ...plain, title: x.title, description: x.description, quantity: x.quantity.toString(), unitCode: x.unitCode, unitPrice: x.unitPrice.toString(), discountPercent: x.discountPercent.toString(), taxRate: x.taxRate.toString(), taxCategory: x.taxCategory })));
      continue;
    }
    const sec = allSections(structure).find((s) => s.section.key === it.section)!.section;
    const sum = calculate(group.map((x) => ({ quantity: x.quantity.toString(), unitPrice: x.unitPrice.toString(), discountPercent: x.discountPercent.toString(), taxRate: x.taxRate.toString(), taxCategory: x.taxCategory }))).net;
    lines.push({
      ...plain,
      articleNumber: null,
      title: `${sec.key} ${sec.title || "Leistungen"} – Pauschale`.trim(),
      description: group.map((x) => `• ${x.title}`).join("\n") || null,
      quantity: "1",
      unitCode: "LS",
      unitPrice: String(sum),
      discountPercent: "0",
    });
  }
  // Pauschalen anteilig: Betrag × Anteil, die Bezeichnung nennt den Anteil
  for (const line of lines) {
    const share = line.section ? opts.shares?.[line.section] : undefined;
    if (share === undefined || share >= 100 || line.unitCode !== "LS") continue;
    const pct = Math.max(1, Math.min(100, Math.round(share)));
    const full = Number(line.unitPrice);
    line.unitPrice = String(Math.round(full * pct) / 100);
    line.title = `${line.title} (Anteil ${pct} %)`;
    line.description = [`Anteil ${pct} % von ${formatCurrency(full)}`, line.description].filter(Boolean).join("\n");
  }

  // Erfasste Zeiten je Abschnitt: eine Position mit den Einträgen als Aufzählung; Satz und Einheit aus dem Angebot
  const usedEntries: string[] = [];
  for (const [key, ids] of timeBySection) {
    const own = entries.filter((e) => ids.includes(e.id));
    const minutes = own.reduce((sum, e) => sum + e.durationMinutes, 0);
    if (!minutes) continue;
    usedEntries.push(...own.map((e) => e.id));
    const sec = secOf(key);
    const src = quote.items.filter((it) => it.section === key);
    const hourItem = src.find((it) => it.unitCode === "HUR");
    const dayItem = !hourItem ? src.find((it) => it.unitCode === "DAY") : undefined;
    const hours = minutes / 60;
    const avgRate = own.reduce((sum, e) => sum + e.hourlyRate.toNumber() * e.durationMinutes, 0) / minutes;
    const ref = hourItem ?? dayItem ?? src[0];
    const fmt = (h: number) => h.toLocaleString("de-DE", { maximumFractionDigits: 2 });
    lines.push({
      articleNumber: null,
      title: sec?.title || key,
      description: own.map((e) => `• ${formatDate(e.date)} ${e.description} (${fmt(e.durationMinutes / 60)} h)`).join("\n"),
      quantity: String(Math.round((dayItem ? hours / 8 : hours) * 100) / 100),
      unitCode: dayItem ? "DAY" : "HUR",
      unitPrice: String(hourItem?.unitPrice ?? dayItem?.unitPrice ?? Math.round(avgRate * 100) / 100),
      discountPercent: "0",
      taxRate: ref?.taxRate.toString() ?? (company?.isSmallBusiness ? "0" : String(company?.defaultTaxRate ?? 19)),
      taxCategory: ref?.taxCategory ?? (company?.isSmallBusiness ? "E" : "S"),
      section: key,
    });
    sectionKeys.add(key);
  }
  if (lines.length === 0) return { ok: false, message: "Im gewählten Zeitraum gibt es keine offenen Zeiten für diese Abschnitte." };
  // Reihenfolge wie im Angebot: ohne Abschnitt zuerst, dann die Abschnitte in Gliederungsreihenfolge
  const order = allSections(structure).map((x) => x.section.key);
  lines.sort((a, b) => (a.section ? order.indexOf(a.section) + 1 : 0) - (b.section ? order.indexOf(b.section) + 1 : 0));

  const final = !!opts.final;
  if (final) {
    const open = await db.document.count({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: { not: null }, finalizedAt: null } });
    if (open) return { ok: false, message: "Es gibt noch einen Entwurf einer Abschlags- oder Schlussrechnung zu diesem Angebot. Schreib ihn erst fest oder lösche ihn." };
    if (await db.document.count({ where: { sourceDocumentId: quote.id, type: "INVOICE", installmentKind: "FINAL", status: { not: "CANCELLED" } } }))
      return { ok: false, message: "Zu diesem Angebot gibt es schon eine Schlussrechnung." };
    lines.push(...(await downPaymentDeductions(quote.id)));
  } else {
    // Rechnet diese Rechnung den Rest ab, würden vorhandene Abschläge nie abgezogen
    const others = await db.document.findMany({
      where: { sourceDocumentId: quote.id, type: "INVOICE", status: { not: "CANCELLED" } },
      select: { installmentKind: true, items: { select: { section: true, quantity: true, unitCode: true, lineNet: true } } },
    });
    if (others.some((x) => x.installmentKind === "DOWN") && !others.some((x) => x.installmentKind === "FINAL")) {
      const nets = calculate(lines).lines;
      const billed = [
        ...others.filter((x) => !x.installmentKind).map((x) => ({ lines: x.items.map((i) => ({ section: i.section ?? "", quantity: i.quantity.toNumber(), unitCode: i.unitCode, net: i.lineNet.toNumber() })) })),
        { lines: lines.map((l, i) => ({ section: l.section ?? "", quantity: Number(l.quantity), unitCode: l.unitCode, net: nets[i].net })) },
      ];
      // Nach Abschnitten gilt bei Spannen die untere Menge als erledigt, bei erfassten Zeiten kann noch etwas kommen
      if (allBilled(structure, rowToDraft(quote as unknown as DocumentRow).items, billed, parseAcceptedOptions(quote.acceptedOptions), { lower: timeBySection.size === 0 }))
        return { ok: false, message: "Zu diesem Angebot gibt es Abschläge. Stell für den Rest die Schlussrechnung, nur sie zieht die Abschläge ab." };
    }
  }
  const totals = calculate(lines, { smallBusiness: company?.isSmallBusiness });
  const partial = (!!chosen && picked.length < quote.items.length) || timeBySection.size > 0 || Object.values(opts.shares ?? {}).some((x) => x < 100);
  const label = [...sectionKeys].join(", ");
  const periodLabel = opts.period ? new Date(`${opts.period.start}T12:00:00`).toLocaleDateString("de-DE", { month: "long", year: "numeric" }) : "";

  const invoice = await db.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: {
        ...invoiceHeadFromQuote(quote),
        ...(final ? { installmentKind: "FINAL" } : {}),
        issueDate: fromDateInput(today)!,
        dueDate: fromDateInput(addDays(today, termDays)),
        // Ohne Leistungsdatum im Angebot: heute vorbelegen wie bei neuen Rechnungen (Pflichtangabe § 14 Abs. 4 Nr. 6 UStG, im Editor änderbar)
        serviceDateStart: opts.period ? fromDateInput(opts.period.start) : (quote.serviceDateStart ?? fromDateInput(today)),
        serviceDateEnd: opts.period ? fromDateInput(opts.period.end) : quote.serviceDateStart ? quote.serviceDateEnd : null,
        subject: final
          ? [quote.subject, "Schlussrechnung"].filter(Boolean).join(" – ")
          : periodLabel
          ? [quote.subject, `Abrechnung ${periodLabel}`].filter(Boolean).join(" – ")
          : partial && label
            ? [quote.subject, `Teilrechnung ${label}`].filter(Boolean).join(" – ")
            : quote.subject,
        // Gliederung nur mit den übernommenen Abschnitten; Konditionen und „nicht enthalten“ bleiben im Angebot
        structure: structure ? serializeStructure(pickSections(structure, sectionKeys)) : null,
        netTotal: totals.net,
        taxTotal: totals.tax,
        grossTotal: totals.gross,
        items: {
          create: lines.map((it, i) => ({
            position: i + 1,
            articleNumber: it.articleNumber,
            title: it.title,
            description: it.description,
            quantity: it.quantity,
            unitCode: it.unitCode,
            unitPrice: it.unitPrice,
            discountPercent: it.discountPercent,
            taxRate: totals.lines[i].taxRate,
            taxCategory: totals.lines[i].taxCategory,
            lineNet: totals.lines[i].net,
            section: it.section,
          })),
        },
      },
    });
    if (quote.status === "OPEN") await tx.document.update({ where: { id: quote.id }, data: { status: "ACCEPTED", acceptedAt: new Date() } });
    // Eine Option mit abrechnen heißt: Der Kunde hat sie beauftragt (zählt dann auch in Budget und Zeiterfassung)
    const billedOptions = chosen ? [...chosen].filter((k) => secOf(k)?.option) : [];
    if (billedOptions.length) await applyAcceptedOptions(tx, quote.id, [...parseAcceptedOptions(quote.acceptedOptions), ...billedOptions]);
    if (usedEntries.length) await tx.timeEntry.updateMany({ where: { id: { in: usedEntries }, invoiced: false }, data: { invoiced: true, invoiceId: created.id } });
    return created;
  });
  refresh();
  const what = final ? "Schlussrechnung" : periodLabel ? `Abrechnung ${periodLabel}${label ? ` (${label})` : ""}` : partial && label ? `Teilrechnung (${label})` : "Rechnungsentwurf";
  const hint = estimates ? ` ${estimates} Richtwert-Position${estimates === 1 ? "" : "en"} mit der unteren Menge übernommen – bitte die tatsächliche Menge eintragen.` : "";
  return { ok: true, message: `${what} aus Angebot erstellt.${hint}`, data: { id: invoice.id } };
}

/** Ist das Angebot auch ohne die genannte Rechnung schon ganz abgerechnet, etwa weil es nach dem Storno neu abgerechnet wurde? */
async function billedElsewhere(quoteId: string, exceptId: string) {
  const quote = await db.document.findUnique({ where: { id: quoteId }, include: { items: { orderBy: { position: "asc" } } } });
  if (!quote) return false;
  const others = await db.document.findMany({
    where: { sourceDocumentId: quoteId, id: { not: exceptId }, type: "INVOICE", status: { not: "CANCELLED" }, OR: [{ installmentKind: null }, { installmentKind: "FINAL" }] },
    select: { items: { select: { section: true, quantity: true, unitCode: true, lineNet: true } } },
  });
  if (!others.length) return false;
  const billed = others.map((x) => ({ lines: x.items.map((i) => ({ section: i.section ?? "", quantity: i.quantity.toNumber(), unitCode: i.unitCode, net: i.lineNet.toNumber() })) }));
  return allBilled(parseStructure(quote.structure), rowToDraft(quote as unknown as DocumentRow).items, billed, parseAcceptedOptions(quote.acceptedOptions));
}

/**
 * Nach einem Storno: korrigierte Rechnung als neuer Entwurf, mit Kunde, Texten und allen Positionen der stornierten
 * Rechnung. Rechnungsdatum heute, Fälligkeit nach Zahlungsziel; Steuer nach dem heutigen Steuerprofil neu berechnet.
 * Gibt es schon einen offenen korrigierten Entwurf, öffnet die App den statt eines zweiten.
 */
export async function createCorrectedInvoice(cancelledId: string): Promise<ActionResult<{ id: string; warn?: boolean }>> {
  const original = await db.document.findUnique({
    where: { id: cancelledId },
    include: {
      items: { orderBy: { position: "asc" } },
      sourceDocument: { select: { type: true } },
      customer: { select: { paymentTermDays: true } },
    },
  });
  if (!original || original.type !== "INVOICE") return { ok: false, message: "Rechnung nicht gefunden" };
  if (original.status !== "CANCELLED") return { ok: false, message: "Eine korrigierte Rechnung gibt es nur für stornierte Rechnungen." };
  // Die Korrektur hängt am selben Angebot: Dort zählt sie als abgerechnet, und die Schlussrechnung zieht Abschläge ab
  const quoteId = original.sourceDocument?.type === "QUOTE" ? original.sourceDocumentId : null;
  const installment = original.installmentKind && original.sourceDocumentId ? { sourceDocumentId: original.sourceDocumentId, installmentKind: original.installmentKind, installmentNo: original.installmentNo } : null;
  const correction = await latestCorrection(original.id);
  // Auch die Korrektur ist storniert: Von ihr aus weiter, sonst gäbe es zwei Korrekturen nebeneinander
  if (correction?.status === "CANCELLED") return createCorrectedInvoice(correction.id);
  const reissued = correction ?? (installment && (await db.document.findFirst({ where: { ...installment, type: "INVOICE", status: { not: "CANCELLED" } }, select: { id: true, status: true } })));
  if (reissued && reissued.status !== "DRAFT") return { ok: true, message: "Die Rechnung ist schon neu gestellt.", data: { id: reissued.id } };
  if (reissued) return { ok: true, message: "Der korrigierte Entwurf existiert schon.", data: { id: reissued.id } };

  // Mit den Abschlägen von heute: Seit dem Storno kann einer dazugekommen, korrigiert oder storniert sein
  let deductions: Awaited<ReturnType<typeof downPaymentDeductions>> | null = null;
  if (installment?.installmentKind === "FINAL") {
    if (await db.document.count({ where: { sourceDocumentId: installment.sourceDocumentId, type: "INVOICE", installmentKind: "DOWN", finalizedAt: null } }))
      return { ok: false, message: "Es gibt noch einen Entwurf einer Abschlagsrechnung zu diesem Angebot. Schreib ihn erst fest oder lösche ihn." };
    deductions = await downPaymentDeductions(installment.sourceDocumentId!);
  }
  if (installment?.installmentKind === "DOWN") {
    const final = await db.document.findFirst({ where: { sourceDocumentId: installment.sourceDocumentId, type: "INVOICE", installmentKind: "FINAL", status: { not: "CANCELLED" } }, select: { items: { select: { title: true } } } });
    if (final && !final.items.some((it) => original.number && it.title.includes(original.number)))
      return { ok: false, message: "Die Schlussrechnung berechnet schon alles ohne diesen Abschlag. Eine korrigierte Abschlagsrechnung würde ihn doppelt berechnen." };
  }
  const items = deductions
    ? [...original.items.filter((it) => it.section || it.quantity.toNumber() >= 0), ...deductions.map((x) => ({ ...x, estimate: false, quantityMax: null, receiptId: null }))]
    : original.items;

  const company = await getCompanySettings();
  const today = todayInput();
  const termDays = original.customer?.paymentTermDays ?? company?.paymentTermDays ?? 14;
  const lines = items.map((it) => ({
    quantity: it.quantity.toString(),
    unitPrice: it.unitPrice.toString(),
    discountPercent: it.discountPercent.toString(),
    taxRate: it.taxRate.toString(),
    taxCategory: it.taxCategory,
  }));
  const totals = calculate(lines, { smallBusiness: company?.isSmallBusiness });

  // Weiterberechnete Belege bleiben verknüpft, außer sie stehen seit dem Storno schon in einer anderen Rechnung
  const taken = new Set((await invoicesForReceipts(original.items.flatMap((it) => it.receiptId ?? []))).map((x) => x.receiptId));

  const { draft, retaken, elsewhere } = await db.$transaction(async (tx) => {
    const draft = await tx.document.create({
      data: {
        type: "INVOICE",
        status: "DRAFT",
        customerId: original.customerId,
        projectId: original.projectId,
        templateId: original.templateId,
        issueDate: fromDateInput(today)!,
        dueDate: fromDateInput(addDays(today, termDays)),
        serviceDateStart: original.serviceDateStart,
        serviceDateEnd: original.serviceDateEnd,
        currency: original.currency,
        subject: original.subject,
        introText: original.introText,
        closingText: original.closingText,
        buyerName: original.buyerName,
        buyerContact: original.buyerContact,
        buyerStreet: original.buyerStreet,
        buyerZip: original.buyerZip,
        buyerCity: original.buyerCity,
        buyerCountryCode: original.buyerCountryCode,
        buyerVatId: original.buyerVatId,
        buyerEmail: original.buyerEmail,
        buyerCustomerNumber: original.buyerCustomerNumber,
        leitwegId: original.leitwegId,
        buyerReference: original.buyerReference,
        purchaseOrderReference: original.purchaseOrderReference,
        salesOrderReference: original.salesOrderReference,
        contractReference: original.contractReference,
        paymentTermsText: original.paymentTermsText,
        paymentMeansCode: original.paymentMeansCode,
        taxExemptionReason: original.taxExemptionReason,
        structure: original.structure,
        language: original.language,
        addressForm: newAddressForm(original.addressForm),
        netTotal: totals.net,
        taxTotal: totals.tax,
        grossTotal: totals.gross,
        // Bezug zur stornierten Rechnung (Anzeige „Korrektur zu …“) und zum Angebot
        correctsId: original.id,
        sourceDocumentId: quoteId ?? original.id,
        ...installment,
        items: {
          create: items.map((it, i) => ({
            position: i + 1,
            articleNumber: it.articleNumber,
            title: it.title,
            description: it.description,
            quantity: it.quantity,
            unitCode: it.unitCode,
            unitPrice: it.unitPrice,
            discountPercent: it.discountPercent,
            taxRate: totals.lines[i].taxRate,
            taxCategory: totals.lines[i].taxCategory,
            lineNet: totals.lines[i].net,
            section: it.section,
            estimate: it.estimate,
            quantityMax: it.quantityMax,
            receiptId: it.receiptId && !taken.has(it.receiptId) ? it.receiptId : null,
          })),
        },
      },
    });
    // Die Stunden stehen wieder in einer Rechnung: Freie belegen, sonst ließen sie sich ein zweites Mal abrechnen
    const entries = { cancelledInvoiceId: original.id, customerId: original.customerId ?? "" };
    const elsewhere = await tx.timeEntry.count({ where: { ...entries, invoiced: true } });
    const { count: retaken } = await tx.timeEntry.updateMany({ where: { ...entries, invoiced: false, billable: true }, data: { invoiced: true, invoiceId: draft.id } });
    return { draft, retaken, elsewhere };
  });
  refresh();
  const notes: string[] = [];
  if (retaken) notes.push(`Die Zeiten der stornierten Rechnung gelten wieder als abgerechnet (${retaken === 1 ? "1 Eintrag" : `${retaken} Einträge`}).`);
  if (elsewhere)
    notes.push(`Achtung: ${elsewhere === 1 ? "Ein Zeiteintrag daraus steht" : `${elsewhere} Zeiteinträge daraus stehen`} inzwischen in einer anderen Rechnung. Nimm diese Stunden hier heraus, sonst berechnest du sie doppelt.`);
  // Einen Abschlag zieht die Schlussrechnung ab (oben geprüft), sie rechnet ihn nicht noch einmal ab
  const billedAgain = !!quoteId && installment?.installmentKind !== "DOWN" && (await billedElsewhere(quoteId, draft.id));
  if (billedAgain)
    notes.push("Achtung: Das Angebot ist schon durch andere Rechnungen abgerechnet. Prüf, ob du diese noch brauchst.");
  return { ok: true, message: notes.length ? `Korrigierte Rechnung als Entwurf angelegt. ${notes.join(" ")}` : "Korrigierte Rechnung als Entwurf angelegt", data: { id: draft.id, warn: billedAgain || elsewhere > 0 } };
}

/** Nur Entwürfe dürfen gelöscht werden – sie haben noch keine Nummer, es entsteht keine Lücke. */
export async function deleteDraft(id: string): Promise<ActionResult> {
  const doc = await db.document.findUnique({ where: { id }, select: { status: true } });
  if (!doc) return { ok: false, message: "Dokument nicht gefunden" };
  if (doc.status !== "DRAFT") return { ok: false, message: "Nur Entwürfe können gelöscht werden" };
  // Übernommene Zeiteinträge wieder als „offen“ freigeben, sonst gingen abrechenbare Stunden verloren
  await db.$transaction([
    db.timeEntry.updateMany({ where: { invoiceId: id }, data: { invoiced: false, invoiceId: null } }),
    db.document.delete({ where: { id } }),
  ]);
  refresh();
  return { ok: true, message: "Entwurf gelöscht" };
}

/**
 * 1-Klick-Stornorechnung (GoBD: festgeschriebene Rechnungen werden nie geändert, sondern storniert).
 *  – neues Dokument CANCELLATION mit negierten Mengen (Preise bleiben positiv, BR-27) → Saldo exakt 0
 *  – Nummer aus eigenem Nummernkreis nach Storno-Vorlage, Standard [FIRMENKÜRZEL]-S-JJJJMMTT-0001
 *  – Referenz auf die Originalrechnung (sourceDocumentId; XRechnung: BillingReference, Typ 384)
 *  – Original → Status „Storniert“; abgerechnete Zeiteinträge werden wieder freigegeben
 */
export async function createCancellation(invoiceId: string): Promise<ActionResult<{ id: string; number: string }>> {
  const original = await db.document.findUnique({
    where: { id: invoiceId },
    include: {
      items: { orderBy: { position: "asc" } },
      payments: { select: { amount: true } },
      derivedDocuments: { where: { type: "CANCELLATION" }, select: { number: true } },
      customer: { select: { shortCode: true } },
    },
  });
  if (!original || original.type !== "INVOICE") return { ok: false, message: "Rechnung nicht gefunden" };
  if (!original.finalizedAt || !original.number) return { ok: false, message: "Entwürfe werden gelöscht, nicht storniert" };
  if (original.status === "CANCELLED" || original.derivedDocuments.length)
    return { ok: false, message: `Bereits storniert${original.derivedDocuments[0]?.number ? ` durch ${original.derivedDocuments[0].number}` : ""}` };

  const company = await getCompanySettings();
  const today = fromDateInput(todayInput())!;
  const paid = original.payments.reduce((sum, p) => sum + p.amount.toNumber(), 0);

  // Negierte Positionen – die Kalkulation ist vorzeichensymmetrisch, die Summen sind exakt das Spiegelbild
  const items = original.items.map((it) => ({
    position: it.position,
    articleNumber: it.articleNumber,
    title: it.title,
    description: it.description,
    quantity: it.quantity.negated(),
    unitCode: it.unitCode,
    unitPrice: it.unitPrice,
    discountPercent: it.discountPercent,
    taxRate: it.taxRate,
    taxCategory: it.taxCategory,
    lineNet: it.lineNet.negated(),
    section: it.section,
  }));
  const check = calculate(items.map((i) => ({ quantity: i.quantity.toString(), unitPrice: i.unitPrice.toString(), discountPercent: i.discountPercent.toString(), taxRate: i.taxRate.toString(), taxCategory: i.taxCategory })));
  if (Math.abs(check.gross + original.grossTotal.toNumber()) > 0.001) return { ok: false, message: "Interner Fehler: Stornosumme stimmt nicht mit der Rechnung überein" };

  const ref = `${original.number} vom ${formatDate(original.issueDate)}`;
  try {
    const storno = await db.$transaction(async (tx) => {
      // 1. Als Entwurf mit Positionen anlegen (Trigger sperren Positionen festgeschriebener Dokumente)
      const doc = await tx.document.create({
        data: {
          type: "CANCELLATION",
          status: "OPEN",
          issueDate: today,
          serviceDateStart: original.serviceDateStart,
          serviceDateEnd: original.serviceDateEnd,
          currency: original.currency,
          subject: `Storno zu ${original.number}`,
          introText: usesFirstPerson(company?.legalForm) ? `hiermit storniere ich meine Rechnung ${ref} in voller Höhe.` : `hiermit stornieren wir unsere Rechnung ${ref} in voller Höhe.`,
          closingText:
            paid > 0
              ? `Der bereits gezahlte Betrag von ${formatCurrency(paid)} wird ${original.addressForm === "DU" ? "dir" : "Ihnen"} erstattet bzw. verrechnet.`
              : "Die Rechnung ist damit gegenstandslos; eine Zahlung ist nicht mehr erforderlich.",
          customerId: original.customerId,
          templateId: original.templateId,
          buyerName: original.buyerName,
          buyerContact: original.buyerContact,
          buyerStreet: original.buyerStreet,
          buyerZip: original.buyerZip,
          buyerCity: original.buyerCity,
          buyerCountryCode: original.buyerCountryCode,
          buyerVatId: original.buyerVatId,
          buyerEmail: original.buyerEmail,
          buyerCustomerNumber: original.buyerCustomerNumber,
          leitwegId: original.leitwegId,
          buyerReference: original.buyerReference,
          purchaseOrderReference: original.purchaseOrderReference,
          salesOrderReference: original.salesOrderReference,
          contractReference: original.contractReference,
          paymentMeansCode: original.paymentMeansCode,
          taxExemptionReason: original.taxExemptionReason,
          sellerIban: original.sellerIban,
          sellerBic: original.sellerBic,
          sellerAccountName: original.sellerAccountName,
          netTotal: original.netTotal.negated(),
          taxTotal: original.taxTotal.negated(),
          grossTotal: original.grossTotal.negated(),
          sourceDocumentId: original.id,
          smallBusiness: original.smallBusiness,
          structure: original.structure,
          language: original.language,
          addressForm: newAddressForm(original.addressForm),
          items: { create: items },
        },
      });

      // 2. Nummer aus dem Storno-Nummernkreis vergeben und festschreiben
      const number = await nextDocumentNumber(tx, "CANCELLATION", today, company, { customerId: original.customerId, buyerName: original.buyerName });
      const now = new Date();
      await tx.document.update({ where: { id: doc.id }, data: { number, paymentReference: number, finalizedAt: now, sentAt: now } });

      // 3. Original stornieren, Zeiten wieder zur Abrechnung freigeben (und merken, woher sie kamen)
      await tx.document.update({ where: { id: original.id }, data: { status: "CANCELLED" } });
      await tx.timeEntry.updateMany({ where: { invoiceId: original.id }, data: { invoiced: false, invoiceId: null, cancelledInvoiceId: original.id } });
      return { id: doc.id, number };
    });

    await archiveDocument(storno.id).catch((e) => console.error("Archivierung fehlgeschlagen", storno.id, e));
    refresh();
    return { ok: true, message: `Stornorechnung ${storno.number} erstellt – ${original.number} ist storniert`, data: storno };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Storno fehlgeschlagen" };
  }
}
