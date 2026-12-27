"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { calculate } from "@/lib/calc";
import { fromDateInput, toDateInput, todayInput } from "@/lib/dates";
import { addInterval, dueDates, fillPlaceholders, servicePeriod, type RecurringInterval } from "@/lib/recurring";
import { dbFailure } from "@/lib/server/db-errors";
import { finalizeDocument, saveDocument } from "@/features/documents/actions";
import { draftItemsToCalc } from "@/features/documents/mappers";
import { documentDraftSchema } from "@/features/documents/schema";
import { applyAddressForm } from "@/features/documents/draft-customer";
import { EMPTY_STRUCTURE } from "@/features/documents/structure";
import type { DocumentDraft } from "@/features/documents/types";
import { customerSalutation, newAddressForm } from "@/lib/address-form";
import { getCompanySettings } from "@/features/settings/queries";

/** Was am Abo gespeichert wird: der Rechnungsinhalt ohne Datumsfelder. */
type StoredDraft = Omit<DocumentDraft, "issueDate" | "serviceDateStart" | "serviceDateEnd" | "dueDate" | "validUntil">;

const metaSchema = z
  .object({
    name: z.string().trim().min(1, "Bitte einen Namen vergeben").max(120),
    interval: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]),
    nextRunDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum erforderlich"),
    endDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).default(""),
    autoFinalize: z.boolean(),
    active: z.boolean().default(true),
  })
  .refine((m) => !m.endDate || m.endDate >= m.nextRunDate, { path: ["endDate"], message: "Ende liegt vor dem nächsten Stichtag" });
export type RecurringMeta = z.input<typeof metaSchema>;

const netOf = async (d: StoredDraft) => {
  const company = await getCompanySettings();
  return calculate(draftItemsToCalc(d.items), { smallBusiness: company?.isSmallBusiness }).net;
};

const withoutReceipts = (items: DocumentDraft["items"]) => items.map((it) => ({ ...it, receiptId: undefined }));

/** „Als wiederkehrende Rechnung speichern“ aus dem Rechnungs-Editor. */
export async function createRecurringFromDraft(draft: DocumentDraft, meta: RecurringMeta): Promise<ActionResult<{ id: string }>> {
  const parsedDraft = documentDraftSchema.safeParse(draft);
  if (!parsedDraft.success) return validationFailed(parsedDraft.error);
  const parsed = metaSchema.safeParse(meta);
  if (!parsed.success) return validationFailed(parsed.error);
  if (draft.type !== "INVOICE") return { ok: false, message: "Nur Rechnungen können wiederkehrend sein" };
  if (!draft.customerId) return { ok: false, message: "Für ein Abo bitte einen gespeicherten Kunden wählen", fieldErrors: { customerId: ["Kunde wählen"] } };
  if (!draft.items.some((i) => i.title.trim())) return { ok: false, message: "Mindestens eine Position mit Bezeichnung" };
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { issueDate, serviceDateStart, serviceDateEnd, dueDate, validUntil, ...stored } = parsedDraft.data as DocumentDraft;
  // Ein Beleg wird nur einmal weiterberechnet, nicht in jeder Rechnung des Abos
  stored.items = withoutReceipts(stored.items);
  // Die Anrede des Kunden kommt bei jedem Lauf frisch von ihm (Name, Ansprache oder Sprache können sich ändern)
  const customer = await db.customer.findUnique({ where: { id: draft.customerId } });
  if (customer && stored.structure?.salutation === customerSalutation({ ...customer, addressForm: stored.addressForm }, stored.language)) stored.structure = { ...stored.structure, salutation: "" };
  // Aus einer festgeschriebenen Rechnung kommt deren Nummer als Verwendungszweck mit: Jede Abo-Rechnung nennt ihre eigene
  if (stored.paymentReference && (await db.document.count({ where: { number: stored.paymentReference } }))) stored.paymentReference = "";
  try {
    const m = parsed.data;
    const created = await db.recurringInvoice.create({
      data: {
        name: m.name,
        customerId: draft.customerId,
        templateId: draft.templateId,
        interval: m.interval,
        nextRunDate: fromDateInput(m.nextRunDate)!,
        endDate: fromDateInput(m.endDate),
        autoFinalize: m.autoFinalize,
        draft: JSON.stringify(stored),
        netTotal: await netOf(stored),
      },
    });
    refresh();
    return { ok: true, message: `Abo „${m.name}“ angelegt`, data: { id: created.id } };
  } catch (e) {
    return dbFailure(e, "Anlegen");
  }
}

/** Rhythmus, Stichtag, Ende und Automatik ändern. Positionen optional. */
export async function updateRecurring(id: string, meta: RecurringMeta, items?: DocumentDraft["items"]): Promise<ActionResult> {
  const parsed = metaSchema.safeParse(meta);
  if (!parsed.success) return validationFailed(parsed.error);
  const row = await db.recurringInvoice.findUnique({ where: { id } });
  if (!row) return { ok: false, message: "Abo nicht gefunden" };
  const m = parsed.data;
  const stored = JSON.parse(row.draft) as StoredDraft;
  if (items) {
    // Vollständige Prüfung der Positionen passiert beim Erzeugen über saveDocument
    if (!items.some((i) => i.title.trim())) return { ok: false, message: "Mindestens eine Position mit Bezeichnung" };
    stored.items = withoutReceipts(items);
  }
  await db.recurringInvoice.update({
    where: { id },
    data: {
      name: m.name,
      interval: m.interval,
      nextRunDate: fromDateInput(m.nextRunDate)!,
      endDate: fromDateInput(m.endDate),
      autoFinalize: m.autoFinalize,
      active: m.active,
      draft: JSON.stringify(stored),
      netTotal: await netOf(stored),
    },
  });
  refresh();
  return { ok: true, message: "Abo gespeichert" };
}

export async function setRecurringActive(id: string, active: boolean): Promise<ActionResult> {
  await db.recurringInvoice.update({ where: { id }, data: { active } });
  refresh();
  return { ok: true, message: active ? "Abo fortgesetzt" : "Abo pausiert" };
}

/** Löscht nur die Vorlage. Bereits erzeugte Rechnungen bleiben unverändert. */
export async function deleteRecurring(id: string): Promise<ActionResult> {
  await db.recurringInvoice.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Abo gelöscht. Erzeugte Rechnungen bleiben erhalten." };
}

type RunOutcome = { id: string; number: string | null; finalized: boolean; problem?: string };

/**
 * Eine Rechnung für den nächsten Stichtag erzeugen: Rechnungsdatum heute, Leistungszeitraum = Abrechnungsperiode,
 * Anschrift frisch vom Kunden, Platzhalter ersetzt. Mit „automatisch festschreiben“ bekommt sie sofort ihre Nummer.
 */
async function runOnce(id: string): Promise<RunOutcome | null> {
  const row = await db.recurringInvoice.findUnique({ where: { id }, include: { customer: true } });
  if (!row || !row.active) return null;
  const period = toDateInput(row.nextRunDate);
  const interval = row.interval as RecurringInterval;
  const stored = JSON.parse(row.draft) as StoredDraft;
  const company = await getCompanySettings();
  const c = row.customer;
  const today = todayInput();
  const terms = c.paymentTermDays ?? company?.paymentTermDays ?? 14;
  const fill = (t: string) => fillPlaceholders(t, period, interval);
  const { start, end } = servicePeriod(period, interval);
  const lang = c.language === "EN" ? "EN" : "DE";
  const adapted = applyAddressForm(stored as DocumentDraft, newAddressForm(c.addressForm));

  const draft: DocumentDraft = {
    ...stored,
    type: "INVOICE",
    customerId: c.id,
    templateId: row.templateId ?? stored.templateId,
    // Eine nur für dieses Abo geschriebene Anrede bleibt, sonst gilt die aktuelle des Kunden
    structure: { ...(adapted.structure ?? EMPTY_STRUCTURE), salutation: adapted.structure?.salutation || customerSalutation(c, lang) },
    addressForm: adapted.addressForm,
    // Sprache vom Kunden (Abo-Vorlagen von vor der Sprachwahl haben keine)
    language: lang,
    buyer: {
      name: c.companyName ?? c.contactName ?? "",
      contact: c.companyName ? (c.contactName ?? "") : "",
      street: c.street ?? "",
      zip: c.zip ?? "",
      city: c.city ?? "",
      countryCode: c.countryCode,
      vatId: c.vatId ?? "",
      email: c.email ?? "",
      customerNumber: c.customerNumber,
    },
    issueDate: today,
    serviceDateStart: start,
    serviceDateEnd: end,
    dueDate: toDateInput(new Date(new Date(`${today}T12:00:00`).getTime() + terms * 86_400_000)),
    validUntil: "",
    subject: fill(stored.subject),
    introText: fill(stored.introText),
    closingText: fill(stored.closingText),
    // Kleinunternehmer-Status kann sich seit Anlage geändert haben: Steuersätze aktuell halten
    items: stored.items.map((it) => ({
      ...it,
      key: `${it.key}-${period}`,
      title: fill(it.title),
      description: fill(it.description),
      ...(company?.isSmallBusiness ? { taxRate: "0", taxCategory: "E" as const } : {}),
    })),
  };

  const saved = await saveDocument(null, draft);
  if (!saved.ok || !saved.data) return { id: "", number: null, finalized: false, problem: saved.message };
  await db.document.update({ where: { id: saved.data.id }, data: { recurringInvoiceId: row.id } });

  const next = addInterval(period, interval);
  const ended = row.endDate && next > toDateInput(row.endDate);
  await db.recurringInvoice.update({
    where: { id: row.id },
    data: { nextRunDate: fromDateInput(next)!, lastRunAt: new Date(), runCount: { increment: 1 }, ...(ended ? { active: false } : {}) },
  });

  if (!row.autoFinalize) return { id: saved.data.id, number: null, finalized: false };
  const fin = await finalizeDocument(saved.data.id);
  return fin.ok ? { id: saved.data.id, number: fin.data!.number, finalized: true } : { id: saved.data.id, number: null, finalized: false, problem: fin.message };
}

/** Alle fälligen Abos abarbeiten – je Abo alle verpassten Stichtage bis heute. */
export async function runDueRecurring(onlyId?: string): Promise<ActionResult<{ created: RunOutcome[] }>> {
  const today = todayInput();
  const rows = await db.recurringInvoice.findMany({
    where: { active: true, nextRunDate: { lte: new Date(`${today}T23:59:59`) }, ...(onlyId ? { id: onlyId } : {}) },
    orderBy: { nextRunDate: "asc" },
  });
  const created: RunOutcome[] = [];
  try {
    for (const r of rows) {
      const pending = dueDates(toDateInput(r.nextRunDate), r.interval as RecurringInterval, today, r.endDate ? toDateInput(r.endDate) : null);
      for (let i = 0; i < pending.length; i++) {
        const out = await runOnce(r.id);
        if (out) created.push(out);
        if (!out || out.problem) break;
      }
    }
  } catch (e) {
    return dbFailure(e, "Erzeugen");
  }
  refresh();
  const finalized = created.filter((c) => c.finalized).length;
  const drafts = created.filter((c) => c.id && !c.finalized).length;
  const problems = created.filter((c) => c.problem);
  if (!created.length) return { ok: true, message: "Keine Abo-Rechnung fällig", data: { created } };
  const parts = [finalized && `${finalized} festgeschrieben`, drafts && `${drafts} als Entwurf`].filter(Boolean).join(", ");
  return {
    ok: problems.length === 0,
    message: problems.length ? `${parts || "Keine Rechnung erzeugt"}. Nicht festgeschrieben: ${problems[0].problem}` : `${created.length} Abo-${created.length === 1 ? "Rechnung" : "Rechnungen"} erstellt (${parts})`,
    data: { created },
  } as ActionResult<{ created: RunOutcome[] }>;
}
