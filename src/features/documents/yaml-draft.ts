import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { calculate } from "@/lib/calc";
import { addDays, todayInput } from "@/lib/dates";
import { parseQuoteYaml, QuoteYamlError, type QuoteSummary, type Rates, type YamlCustomer, type YamlQuote } from "@/lib/quote-yaml";
import { deriveShortCode, SHORT_CODE_PATTERN } from "@/lib/short-code";
import { dbFailure } from "@/lib/server/db-errors";
import { getCompanySettings, type CompanySettingsData } from "@/features/settings/queries";
import { listConditionBlocks, type ConditionBlockRow } from "@/features/conditions/queries";
import { addressLine, swapBlockLanguage, usesFirstPerson } from "@/features/conditions/blocks";
import { customerSalutation, newAddressForm } from "@/lib/address-form";
import { storeDocumentDraft } from "./persist";
import { tooLongMessage } from "./limits";
import { draftItemsToCalc } from "./mappers";
import { allSections, parseStructure, pickSections, sectionKind, type DocumentStructure, type SectionKind } from "./structure";
import { EMPTY_BUYER, newItem, type DocumentDraft, type DraftItem } from "./types";

/**
 * Kern des YAML-Imports, gemeinsam für den Import-Dialog (yaml-import.ts, Server-Actions) und den KI-Zugang per MCP.
 * YAML importieren (Workflow: im Chat mit Claude als YAML ausarbeiten → hier einfügen). Format 3: Angebot oder
 * Rechnung (`art`), Rechnungen optional mit `bezug` auf ein Angebot (Sätze, Abschnitte, Kunde kommen von dort).
 * 1. previewYamlQuote: prüft und zeigt, was entsteht (Kunde gefunden/neu, Abschnitte, Summen, Hinweise)
 * 2. importYamlQuote: legt bei Bedarf den Kunden an und speichert den Entwurf
 */

const eur = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 4, useGrouping: false });

/**
 * Rechnung mit Bezug: Angebot per Nummer finden, Positionen mit `abschnitt` prüfen und Satz bzw. Titel aus dem
 * Angebot übernehmen, Gliederung auf die abgerechneten Abschnitte kürzen (wie „In Rechnung umwandeln“).
 */
async function resolveReference(q: YamlQuote): Promise<
  | { ok: true; quote: { id: string; number: string | null; customerId: string | null } | null; items: YamlQuote["items"]; structure: DocumentStructure }
  | { ok: false; message: string }
> {
  if (q.kind !== "INVOICE" || !q.quoteRef) return { ok: true, quote: null, items: q.items, structure: q.structure };
  const quote = await db.document.findFirst({
    where: { type: "QUOTE", number: q.quoteRef },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!quote) return { ok: false, message: `Angebot ${q.quoteRef} nicht gefunden. Bezug bitte mit der Nummer eines festgeschriebenen Angebots angeben.` };
  const qs = parseStructure(quote.structure);
  const sections = allSections(qs).map((x) => x.section);
  const errors: string[] = [];
  const items = q.items.map((it) => {
    if (!it.section) return it;
    const sec = sections.find((s) => s.key === it.section);
    if (!sec) {
      errors.push(`Abschnitt ${it.section} gibt es in ${q.quoteRef} nicht${sections.length ? ` (vorhanden: ${sections.map((s) => s.key).join(", ")})` : ""}.`);
      return it;
    }
    const own = quote.items.filter((x) => x.section === it.section);
    const src = own.find((x) => x.unitCode === it.unitCode) ?? own[0];
    return {
      ...it,
      title: it.title || sec.title,
      unitPrice: it.unitPrice || (src ? eur(src.unitPrice.toNumber()) : ""),
      unitCode: it.unitCode === "C62" && src ? src.unitCode : it.unitCode,
    };
  });
  if (errors.length) return { ok: false, message: errors.join(" ") };
  const used = new Set(items.map((it) => it.section).filter(Boolean));
  const picked = qs && used.size ? pickSections(qs, used) : null;
  const structure: DocumentStructure = {
    ...(picked ?? q.structure),
    salutation: q.structure.salutation || picked?.salutation || "",
    costNotes: q.structure.costNotes,
    conditions: q.structure.conditions,
    notIncluded: q.structure.notIncluded,
    notIncludedIntro: q.structure.notIncludedIntro,
  };
  return { ok: true, quote: { id: quote.id, number: quote.number, customerId: quote.customerId }, items, structure };
}

const MAX_SIZE = 200_000;

function ratesFrom(c: CompanySettingsData | null): Rates {
  const hourly = c?.defaultHourlyRate ?? 95;
  return {
    stundensatz: hourly,
    stundensatz_event: c?.rateEventHourly ?? hourly,
    stundensatz_beratung: c?.rateConsultingHourly ?? hourly,
    tagessatz: c?.rateDaily ?? hourly * 8,
  };
}

const normName = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/\s+/g, " ").trim();

/** Kunde per Kürzel, sonst per Firmen- bzw. Personenname */
async function findCustomer(k: YamlCustomer) {
  if (k.shortCode) {
    const byCode = await db.customer.findFirst({ where: { shortCode: k.shortCode } });
    if (byCode) return byCode;
  }
  if (!k.name) return null;
  const all = await db.customer.findMany({ where: { archivedAt: null } });
  const name = normName(k.name);
  return all.find((c) => normName(c.companyName) === name) ?? all.find((c) => !c.companyName && normName(c.contactName) === name) ?? null;
}

function parse(source: string, company: CompanySettingsData | null, blocks: ConditionBlockRow[]): YamlQuote | string {
  if (!source.trim()) return "Bitte YAML einfügen oder eine Datei wählen.";
  if (source.length > MAX_SIZE) return "Die Datei ist zu groß (max. 200 KB).";
  try {
    return parseQuoteYaml(source, {
      rates: ratesFrom(company),
      paymentTermDays: company?.paymentTermDays ?? 14,
      smallBusiness: !!company?.isSmallBusiness,
      // Einzelunternehmer schreiben in der Ich-Form („Ich arbeite …“)
      firstPerson: usesFirstPerson(company?.legalForm),
      blocks,
    });
  } catch (e) {
    if (e instanceof QuoteYamlError) return e.message;
    throw e;
  }
}

export type YamlPreview = {
  kind: "QUOTE" | "INVOICE";
  /** Rechnung: Angebotsnummer, auf die sie sich bezieht */
  reference: string | null;
  /** Rechnung: Leistungszeitraum (YYYY-MM-DD) */
  period: { start: string; end: string } | null;
  customer: { status: "found" | "new"; label: string; customerNumber: string | null };
  subject: string;
  parts: { key: string; title: string; sections: { key: string; title: string; items: number; estimate: boolean; kind: SectionKind }[] }[];
  items: number;
  /** verbindliche Angebotssumme (netto) */
  net: number;
  /** Richtwerte als Spanne, Optionen und wiederkehrende Beträge getrennt */
  summary: QuoteSummary;
  estimates: number;
  lists: { costNotes: number; conditions: number; notIncluded: number };
  warnings: string[];
  info: string[];
};

export async function previewYaml(source: string): Promise<ActionResult<YamlPreview>> {
  const company = await getCompanySettings();
  const parsed = parse(source, company, await listConditionBlocks());
  if (typeof parsed === "string") return { ok: false, message: parsed };
  const ref = await resolveReference(parsed);
  if (!ref.ok) return { ok: false, message: ref.message };
  const q = { ...parsed, items: ref.items, structure: ref.structure };
  const tooLong = tooLongMessage(q);
  if (tooLong) return { ok: false, message: tooLong };
  const found = (await findCustomer(q.customer)) ?? (ref.quote?.customerId ? await db.customer.findUnique({ where: { id: ref.quote.customerId } }) : null);
  const excluded = new Set(q.structure.parts.flatMap((p) => p.sections.filter((s) => s.option || s.cycle).map((s) => s.key)));
  const isExcluded = (key: string) => excluded.has(key);
  const calc = calculate(draftItemsToCalc(q.items.map((it) => ({ ...newItem(), ...it }))));
  return {
    ok: true,
    message: "YAML gelesen",
    data: {
      kind: q.kind,
      reference: ref.quote?.number ?? null,
      period: q.servicePeriod,
      customer: found
        ? { status: "found", label: found.companyName ?? found.contactName ?? found.customerNumber, customerNumber: found.customerNumber }
        : { status: "new", label: q.customer.name || q.customer.shortCode, customerNumber: null },
      subject: q.subject,
      parts: q.structure.parts.map((p) => ({
        key: p.key,
        title: p.title,
        sections: p.sections.map((s) => ({
          key: s.key,
          title: s.title,
          items: q.items.filter((it) => it.section === s.key).length,
          estimate: s.estimate || q.items.some((it) => it.section === s.key && it.estimate && !s.option && !s.cycle),
          kind: sectionKind(s),
        })),
      })),
      items: q.items.length,
      net: calc.net,
      summary: q.summary,
      estimates: q.items.filter((it) => it.estimate && !isExcluded(it.section)).length,
      lists: { costNotes: q.structure.costNotes.length, conditions: q.structure.conditions.length, notIncluded: q.structure.notIncluded.length },
      warnings: q.warnings,
      info: [
        ...(q.sender?.name && company && q.sender.name !== company.companyName && q.sender.name !== company.ownerName
          ? [`Absender im YAML: ${q.sender.name} – auf dem Angebot stehen deine Firmendaten aus den Einstellungen (${company.companyName}).`]
          : []),
        ...q.info,
      ],
    },
  };
}

export type YamlDraftResult = { id: string; customerCreated: boolean; kind: "QUOTE" | "INVOICE" };

/** Legt bei Bedarf den Kunden an und speichert den Entwurf. `createdVia`: Name des KI-Zugangs, falls von dort. */
export async function createYamlDraft(source: string, opts: { createdVia?: string } = {}): Promise<ActionResult<YamlDraftResult>> {
  const company = await getCompanySettings();
  const blocks = await listConditionBlocks();
  const parsed = parse(source, company, blocks);
  if (typeof parsed === "string") return { ok: false, message: parsed };
  const ref = await resolveReference(parsed);
  if (!ref.ok) return { ok: false, message: ref.message };
  const q = { ...parsed, items: ref.items, structure: ref.structure };
  const tooLong = tooLongMessage(q);
  if (tooLong) return { ok: false, message: tooLong };
  const isInvoice = q.kind === "INVOICE";

  try {
    let customer = (await findCustomer(q.customer)) ?? (ref.quote?.customerId ? await db.customer.findUnique({ where: { id: ref.quote.customerId } }) : null);
    let customerCreated = false;
    if (!customer) {
      if (!q.customer.name) return { ok: false, message: `Kein Kunde mit Kürzel ${q.customer.shortCode} gefunden. Für einen neuen Kunden bitte kunde.name und die Anschrift angeben.` };
      const taken = (await db.customer.findMany({ where: { shortCode: { not: null } }, select: { shortCode: true } })).map((c) => c.shortCode!);
      const shortCode = q.customer.shortCode && SHORT_CODE_PATTERN.test(q.customer.shortCode) && !taken.includes(q.customer.shortCode) ? q.customer.shortCode : deriveShortCode(q.customer.name, taken);
      const isPerson = /^(frau|herr)\s/i.test(q.customer.name);
      customer = await db.$transaction(async (tx) => {
        const seq = await tx.numberSequence.upsert({ where: { key: "CUSTOMER" }, create: { key: "CUSTOMER", lastNumber: 10001 }, update: { lastNumber: { increment: 1 } } });
        return tx.customer.create({
          data: {
            customerNumber: `K-${seq.lastNumber}`,
            shortCode,
            type: isPerson ? "PERSON" : "COMPANY",
            companyName: isPerson ? null : q.customer.name,
            contactName: isPerson ? q.customer.name : q.customer.contact || null,
            email: q.customer.email || null,
            phone: q.customer.phone || null,
            street: q.customer.street || null,
            zip: q.customer.zip || null,
            city: q.customer.city || null,
            countryCode: q.customer.countryCode || "DE",
            vatId: q.customer.vatId || null,
          },
        });
      });
      customerCreated = true;
    }

    const small = !!company?.isSmallBusiness;
    const today = q.issueDate || todayInput();
    // Ohne Preis (Hinweis in der Vorschau): 0,00, damit der Entwurf entsteht und du ihn ergänzen kannst
    const items: DraftItem[] = q.items.map((it) => ({ ...newItem(small ? "0" : "19"), ...it, unitPrice: it.unitPrice || "0,00" }));
    const templates = await db.documentTemplate.findMany({ select: { id: true, isDefault: true }, orderBy: { createdAt: "asc" } });
    const termDays = q.dueDays ?? customer.paymentTermDays ?? company?.paymentTermDays ?? 14;
    const draft: DocumentDraft = {
      type: q.kind,
      customerId: customer.id,
      buyer: {
        ...EMPTY_BUYER,
        name: customer.companyName ?? customer.contactName ?? "",
        contact: customer.companyName ? (customer.contactName ?? "") : "",
        street: customer.street ?? "",
        zip: customer.zip ?? "",
        city: customer.city ?? "",
        countryCode: customer.countryCode ?? "DE",
        vatId: customer.vatId ?? "",
        email: customer.email ?? "",
        customerNumber: customer.customerNumber,
      },
      templateId: templates.find((t) => t.isDefault)?.id ?? templates[0]?.id ?? null,
      issueDate: today,
      serviceDateStart: isInvoice ? (q.servicePeriod?.start ?? today) : "",
      serviceDateEnd: isInvoice && q.servicePeriod && q.servicePeriod.end !== q.servicePeriod.start ? q.servicePeriod.end : "",
      dueDate: isInvoice ? addDays(today, termDays) : "",
      validUntil: isInvoice ? "" : q.validUntil || addDays(today, q.validDays ?? company?.quoteValidityDays ?? 30),
      subject: q.subject,
      introText: q.introText,
      // Ohne eigenen Schluss im YAML: in der Ich-Form wie im Chat-Angebot, sonst der Text der Vorlage
      closingText: q.closingText || (isInvoice ? "" : usesFirstPerson(company?.legalForm) ? "Ich freue mich auf die Zusammenarbeit." : "Wir freuen uns auf die Zusammenarbeit."),
      items,
      leitwegId: customer.leitwegId ?? "",
      buyerReference: customer.buyerReference ?? "",
      purchaseOrderReference: "",
      salesOrderReference: "",
      contractReference: "",
      paymentTermsText: "",
      paymentMeansCode: "58",
      paymentReference: "",
      taxExemptionReason: "",
      // Englischer Kunde: Bausteine (im YAML per Kürzel, deutsch eingesetzt) in der englischen Fassung
      // Ohne Anrede im YAML die des Kunden; Bausteine per Sie oder Du wie bei ihm eingestellt
      structure: {
        ...q.structure,
        salutation: q.structure.salutation || customerSalutation(customer, customer.language === "EN" ? "EN" : "DE"),
        conditions: customer.language === "EN" ? swapBlockLanguage(q.structure.conditions, blocks, "EN") : q.structure.conditions.map((l) => addressLine(l, customer.addressForm === "DU")),
      },
      language: customer.language === "EN" ? "EN" : "DE",
      addressForm: newAddressForm(customer.addressForm),
    };
    const saved = await storeDocumentDraft(null, draft, { createdVia: opts.createdVia });
    if (!saved.ok) {
      const detail = Object.entries(saved.fieldErrors ?? {})
        .map(([k, v]) => `${k}: ${v?.[0] ?? ""}`)
        .join(" · ");
      return { ok: false, message: `${saved.message}${detail ? ` (${detail})` : ""}` };
    }
    if (!saved.data) return { ok: false, message: saved.message };
    // Rechnung mit Bezug: wie „In Rechnung umwandeln“ mit dem Angebot verknüpft (abgerechnete Abschnitte)
    if (ref.quote) await db.document.update({ where: { id: saved.data.id }, data: { sourceDocumentId: ref.quote.id } });
    const label = isInvoice ? "Rechnungsentwurf" : "Angebotsentwurf";
    return {
      ok: true,
      message: customerCreated ? `${label} angelegt, Kunde ${customer.customerNumber} neu angelegt` : `${label} aus YAML angelegt${ref.quote ? ` (zu ${ref.quote.number})` : ""}`,
      data: { id: saved.data.id, customerCreated, kind: q.kind },
    };
  } catch (e) {
    return dbFailure(e, "YAML-Import");
  }
}
