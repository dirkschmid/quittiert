import { DEFAULT_NUMBER_TEMPLATES, renderNumber, suggestCompanyCode } from "../src/lib/number-format";
import type { PrismaClient } from "../src/generated/prisma/client";
import { calculate } from "../src/lib/calc";
import { EMPTY_STRUCTURE, serializeStructure } from "../src/features/documents/structure";
import { complexQuote } from "../src/features/documents/complex-quote";

/**
 * Demo-Daten: ~12 Monate Rechnungen (lückenlos nummeriert je Jahr), Angebote in allen Status
 * und Belege. Läuft nur, wenn noch keine Dokumente existieren.
 */

type Item = { articleNumber?: string; title: string; description?: string; quantity: number; unitCode: string; unitPrice: number; discountPercent?: number; taxRate: number };

const CATALOG: Item[] = [
  { articleNumber: "UX-WS", title: "Konzeptions-Workshop", description: "Zielgruppen, Informationsarchitektur, Wireframes", quantity: 8, unitCode: "HUR", unitPrice: 120, taxRate: 19 },
  { articleNumber: "DEV-H", title: "Frontend-Entwicklung", description: "Umsetzung gemäß Leistungsbeschreibung", quantity: 24, unitCode: "HUR", unitPrice: 105, taxRate: 19 },
  { articleNumber: "WEB-DSG", title: "Webdesign Unternehmensseite", description: "Responsives Design inkl. Styleguide", quantity: 1, unitCode: "LS", unitPrice: 3200, discountPercent: 10, taxRate: 19 },
  { articleNumber: "HOST-M", title: "Managed Hosting", description: "Monatliche Betreuung & Updates", quantity: 3, unitCode: "MON", unitPrice: 29, taxRate: 19 },
  { articleNumber: "SEO-A", title: "SEO-Audit", quantity: 1, unitCode: "LS", unitPrice: 890, taxRate: 19 },
  { articleNumber: "TRN-D", title: "Schulung Redaktionssystem", description: "Vor-Ort-Schulung inkl. Unterlagen", quantity: 1, unitCode: "DAY", unitPrice: 980, taxRate: 19 },
  { articleNumber: "BK-DS", title: "Fachbuch „Design Systems“", quantity: 2, unitCode: "C62", unitPrice: 39.9, taxRate: 7 },
  { articleNumber: "PM-H", title: "Projektmanagement", quantity: 6, unitCode: "HUR", unitPrice: 95, taxRate: 19 },
];

const EXPENSES = [
  { supplier: "Pixelwerk Software GmbH", account: "4806", label: "Wartung Software", net: 59.99, rate: 19 },
  { supplier: "Serverwerk Online GmbH", account: "4920", label: "Telefon & Internet", net: 84.0, rate: 19 },
  { supplier: "Deutsche Bahn AG", account: "4673", label: "Reisekosten Fahrtkosten", net: 129.9, rate: 7 },
  { supplier: "WeWork Berlin", account: "4210", label: "Miete", net: 1450.0, rate: 19 },
  { supplier: "Telekom Deutschland GmbH", account: "4920", label: "Telefon", net: 49.95, rate: 19 },
  { supplier: "Büromarkt Böttcher AG", account: "4930", label: "Bürobedarf", net: 76.4, rate: 19 },
  { supplier: "Steuerberatung Krüger", account: "4955", label: "Buchführungskosten", net: 380.0, rate: 19 },
  { supplier: "Apple Distribution International", account: "0480", label: "Geringwertige Wirtschaftsgüter", net: 699.0, rate: 19 },
];

// deterministischer Zufall → reproduzierbare Demo-Daten
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const atNoon = (y: number, m: number, d: number) => new Date(y, m, d, 12, 0, 0);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

export async function seedDemo(db: PrismaClient) {
  if ((await db.document.count()) > 0) {
    console.log("Demo-Daten übersprungen (Dokumente vorhanden).");
    return;
  }

  // Zusätzliche Kunden
  const extra = [
    { customerNumber: "K-10004", companyName: "Kaffeerösterei Albers", contactName: "Herr Jonas Albers", email: "info@albers-kaffee.example", street: "Am Markt 3", zip: "28195", city: "Bremen", vatId: "DE287654321" },
    { customerNumber: "K-10005", companyName: "Lumen Architekten PartG", contactName: "Frau Dr. Clara Lumen", email: "office@lumen-architekten.example", street: "Königstraße 21", zip: "70173", city: "Stuttgart" },
    { customerNumber: "K-10006", companyName: "Hanse Logistik AG", contactName: "Einkauf", email: "rechnungen@hanse-logistik.example", street: "Am Sandtorkai 50", zip: "20457", city: "Hamburg", vatId: "DE298765432" },
  ];
  for (const c of extra) await db.customer.upsert({ where: { customerNumber: c.customerNumber }, update: {}, create: c });
  await db.numberSequence.upsert({ where: { key: "CUSTOMER" }, update: { lastNumber: 10006 }, create: { key: "CUSTOMER", lastNumber: 10006 } });

  const customers = await db.customer.findMany();
  const company = await db.companySettings.findUnique({ where: { id: 1 } });
  const template = await db.documentTemplate.findFirst({ where: { isDefault: true } });
  const today = new Date();
  const counters = new Map<string, number>();
  // Nummern wie im Betrieb: Vorlage aus den Einstellungen, ein fortlaufender Zähler je Art (src/lib/numbering.ts)
  const code = company?.companyShortCode ?? suggestCompanyCode(company?.companyName);
  const nextNumber = (kind: "INVOICE" | "QUOTE", date: Date) => {
    const template = (kind === "INVOICE" ? company?.invoiceNumberTemplate : company?.quoteNumberTemplate) ?? DEFAULT_NUMBER_TEMPLATES[kind];
    const ctx = { company: code, date };
    const key = `NUM:${kind}`;
    const n = (counters.get(key) ?? 0) + 1;
    counters.set(key, n);
    return renderNumber(template, ctx, n);
  };

  const buildItems = () => {
    const count = 1 + Math.floor(rand() * 3);
    const chosen = [...CATALOG].sort(() => rand() - 0.5).slice(0, count);
    return chosen.map((it) => ({ ...it, quantity: it.unitCode === "HUR" ? Math.max(2, Math.round(it.quantity * (0.5 + rand()))) : it.quantity }));
  };

  const createDoc = async (opts: {
    type: "INVOICE" | "QUOTE";
    issue: Date;
    status: string;
    customer: (typeof customers)[number];
    items: Item[];
    number: string | null;
    paidAt?: Date | null;
    sourceId?: string;
    salesOrderReference?: string | null;
    subject?: string;
    supersedesId?: string;
    structure?: string | null;
  }) => {
    const calc = calculate(opts.items);
    const c = opts.customer;
    const isInvoice = opts.type === "INVOICE";
    const terms = c.paymentTermDays ?? company?.paymentTermDays ?? 14;
    // Erst mit Positionen anlegen, dann festschreiben (GoBD-Trigger sperren Positionen festgeschriebener Dokumente)
    const created = await db.document.create({
      data: {
        type: opts.type,
        status: opts.status as never,
        number: opts.number,
        issueDate: opts.issue,
        serviceDateStart: isInvoice ? addDays(opts.issue, -10) : null,
        serviceDateEnd: isInvoice ? addDays(opts.issue, -1) : null,
        dueDate: isInvoice ? addDays(opts.issue, terms) : null,
        validUntil: isInvoice ? null : addDays(opts.issue, company?.quoteValidityDays ?? 30),
        customerId: c.id,
        templateId: template?.id,
        buyerName: c.companyName ?? c.contactName,
        buyerContact: c.type === "COMPANY" ? c.contactName : null,
        buyerStreet: c.street,
        buyerZip: c.zip,
        buyerCity: c.city,
        buyerCountryCode: c.countryCode,
        buyerVatId: c.vatId,
        buyerEmail: c.email,
        buyerCustomerNumber: c.customerNumber,
        leitwegId: c.leitwegId,
        buyerReference: c.leitwegId ? null : c.customerNumber,
        salesOrderReference: opts.salesOrderReference ?? null,
        netTotal: calc.net,
        taxTotal: calc.tax,
        grossTotal: calc.gross,
        paidAmount: opts.paidAt ? calc.gross : 0,
        paidAt: opts.paidAt ?? null,
        sentAt: opts.number ? opts.issue : null,
        dispatchedAt: opts.number ? opts.issue : null,
        acceptedAt: opts.status === "ACCEPTED" || opts.status === "REJECTED" ? addDays(opts.issue, 5) : null,
        sellerIban: opts.number ? company?.iban : null,
        sellerBic: opts.number ? company?.bic : null,
        sellerAccountName: opts.number ? (company?.accountHolder ?? company?.companyName) : null,
        paymentReference: opts.number,
        sourceDocumentId: opts.sourceId,
        subject: opts.subject ?? null,
        supersedesId: opts.supersedesId ?? null,
        structure: opts.structure ?? null,
        // Zahlung als eigener Datensatz (Status/paidAmount sind daraus abgeleitet)
        payments: opts.paidAt ? { create: [{ amount: calc.gross, paymentDate: opts.paidAt, method: "BANK_TRANSFER" }] } : undefined,
        items: {
          create: opts.items.map((it, i) => ({
            position: i + 1,
            articleNumber: it.articleNumber,
            title: it.title,
            description: it.description,
            quantity: it.quantity,
            unitCode: it.unitCode,
            unitPrice: it.unitPrice,
            discountPercent: it.discountPercent ?? 0,
            taxRate: it.taxRate,
            taxCategory: "S",
            lineNet: calc.lines[i].net,
          })),
        },
      },
    });
    if (opts.number) await db.document.update({ where: { id: created.id }, data: { finalizedAt: opts.issue } });
    return created;
  };

  // Rechnungen der letzten 12 Monate (chronologisch → lückenlose Nummern)
  const plan: { issue: Date; customer: (typeof customers)[number] }[] = [];
  for (let back = 11; back >= 0; back--) {
    const month = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const perMonth = back === 0 ? 2 : 2 + Math.floor(rand() * 3);
    const maxDay = back === 0 ? Math.max(1, today.getDate() - 1) : 26;
    const days = Array.from({ length: perMonth }, () => 1 + Math.floor(rand() * maxDay)).sort((a, b) => a - b);
    for (const d of days) plan.push({ issue: atNoon(month.getFullYear(), month.getMonth(), d), customer: pick(customers) });
  }
  for (const p of plan) {
    const ageDays = (today.getTime() - p.issue.getTime()) / 86400000;
    const number = nextNumber("INVOICE", p.issue);
    const overdueCandidate = ageDays > 25 && ageDays < 60 && rand() < 0.35;
    const paid = ageDays > 20 && !overdueCandidate;
    await createDoc({ type: "INVOICE", issue: p.issue, status: paid ? "PAID" : "OPEN", customer: p.customer, items: buildItems(), number, paidAt: paid ? addDays(p.issue, 7 + Math.floor(rand() * 10)) : null });
  }

  // Immer etwas Überfälliges: Der Zufall oben lässt manchmal keine Rechnung offen. Dann bleiben die zwei jüngsten
  // bezahlten mit abgelaufener Frist offen (Zahlungserinnerung in Demo und Anleitungen). Ohne weiteren Zufallswert,
  // damit sich die übrigen Beispieldaten nicht verschieben.
  const overdueNow = await db.document.count({ where: { type: "INVOICE", status: "OPEN", dueDate: { lt: today } } });
  if (overdueNow === 0) {
    const reopen = await db.document.findMany({
      where: { type: "INVOICE", status: "PAID", dueDate: { lt: addDays(today, -7) }, issueDate: { gte: addDays(today, -70) } },
      orderBy: { issueDate: "desc" },
      take: 2,
      select: { id: true },
    });
    for (const d of reopen) {
      // Die beim Anlegen gebuchte Zahlung gehört mit weg, sonst gilt die Rechnung weiter als bezahlt
      await db.payment.deleteMany({ where: { documentId: d.id } });
      await db.document.update({ where: { id: d.id }, data: { status: "OPEN", paidAt: null, paidAmount: 0 } });
    }
  }

  // Eine offene Rechnung mit Abschlagszahlung (40 %) → „Teilbezahlt“
  const partial = await db.document.findFirst({ where: { type: "INVOICE", status: "OPEN" }, orderBy: { issueDate: "asc" } });
  if (partial) {
    const amount = Math.round(partial.grossTotal.toNumber() * 0.4 * 100) / 100;
    await db.payment.create({ data: { documentId: partial.id, amount, paymentDate: addDays(partial.issueDate, 5), method: "BANK_TRANSFER", note: "Abschlag 40 %" } });
    await db.document.update({ where: { id: partial.id }, data: { status: "PARTIALLY_PAID", paidAmount: amount } });
  }

  // Angebote
  const quotes = [
    { back: 40, status: "ACCEPTED" },
    { back: 25, status: "REJECTED" },
    { back: 9, status: "ACCEPTED", convert: true },
    { back: 4, status: "OPEN" },
    { back: 1, status: "DRAFT" },
  ];
  for (const q of quotes) {
    const issue = addDays(today, -q.back);
    const customer = pick(customers);
    const items = buildItems();
    const number = q.status === "DRAFT" ? null : nextNumber("QUOTE", issue);
    const quote = await createDoc({ type: "QUOTE", issue, status: q.status, customer, items, number });
    if (q.convert) {
      await createDoc({ type: "INVOICE", issue: addDays(issue, 2), status: "DRAFT", customer, items, number: null, sourceId: quote.id, salesOrderReference: number });
    }
  }

  // Angebot in drei Fassungen (zwei ersetzt): Die Kundenseite fasst sie an der aktuellen zusammen
  const lumen = customers.find((c) => c.customerNumber === "K-10005");
  if (lumen) {
    let previous: string | undefined;
    for (const [i, back] of [34, 21, 6].entries()) {
      const issue = addDays(today, -back);
      const last = i === 2;
      // Die aktuelle Fassung hat einen Zahlungsplan: Abschläge bei Auftrag und nach dem Design, Rest nach dem Livegang
      const plan = last
        ? serializeStructure({
            ...EMPTY_STRUCTURE,
            paymentPlan: {
              rates: [
                { label: "bei Auftrag", kind: "percent", value: 30, due: addDays(today, 7).toISOString().slice(0, 10) },
                { label: "nach Freigabe des Designs", kind: "percent", value: 40, due: "" },
              ],
              finalLabel: "nach dem Livegang",
            },
          })
        : null;
      const created = await createDoc({ type: "QUOTE", issue, status: last ? "OPEN" : "SUPERSEDED", customer: lumen, items: buildItems(), number: nextNumber("QUOTE", issue), subject: "Neue Website für das Büro", supersedesId: previous, structure: plan });
      previous = created.id;
    }
  }

  // Mehrteiliges, angenommenes Angebot mit allen Abschnittsarten (complex-quote.ts). Das Projekt „Bürgerportal
  // Konzeption“ (seed-time) wird ihm zugeordnet und bekommt sein Budget von hier. Zum Ausprobieren von Teil- und
  // Monatsabrechnung; dieselbe Gliederung prüfen convert-complex.db.test.ts und e2e/angebot-komplex.spec.ts.
  const portal = customers.find((c) => c.customerNumber === "K-10003");
  if (portal) {
    const issue = addDays(today, -50);
    const number = nextNumber("QUOTE", issue);
    const { structure, lines } = complexQuote(125);
    const calc = calculate(lines);
    const created = await db.document.create({
      data: {
        type: "QUOTE",
        status: "ACCEPTED",
        number,
        issueDate: issue,
        validUntil: addDays(issue, 30),
        subject: "Bürgerportal Konzeption",
        introText: "vielen Dank für das Gespräch. Das Angebot besteht aus drei Teilen, die wir nacheinander umsetzen und getrennt abrechnen.",
        structure: serializeStructure(structure),
        customerId: portal.id,
        templateId: template?.id,
        buyerName: portal.companyName ?? portal.contactName,
        buyerContact: portal.type === "COMPANY" ? portal.contactName : null,
        buyerStreet: portal.street,
        buyerZip: portal.zip,
        buyerCity: portal.city,
        buyerCountryCode: portal.countryCode,
        buyerEmail: portal.email,
        buyerCustomerNumber: portal.customerNumber,
        leitwegId: portal.leitwegId,
        netTotal: calc.net,
        taxTotal: calc.tax,
        grossTotal: calc.gross,
        sentAt: issue,
        dispatchedAt: issue,
        acceptedAt: addDays(issue, 6),
        items: {
          create: lines.map((it, i) => ({
            position: i + 1,
            title: it.title,
            quantity: it.quantity,
            quantityMax: it.quantityMax ?? null,
            estimate: !!it.estimate,
            unitCode: it.unitCode,
            unitPrice: it.unitPrice,
            taxRate: it.taxRate,
            taxCategory: "S",
            lineNet: calc.lines[i].net,
            section: it.section,
          })),
        },
      },
    });
    await db.document.update({ where: { id: created.id }, data: { finalizedAt: issue } });
  }

  for (const [key, lastNumber] of counters) {
    await db.numberSequence.upsert({ where: { key }, update: { lastNumber }, create: { key, lastNumber } });
  }

  // Belege (Ausgaben) – Platzhalter-Dateien, da das Beleg-Modul noch folgt
  for (let back = 11; back >= 0; back--) {
    const month = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const fixed = [EXPENSES[3], EXPENSES[1], EXPENSES[4], EXPENSES[0]];
    const variable = [...EXPENSES].sort(() => rand() - 0.5).slice(0, 1 + Math.floor(rand() * 3));
    for (const e of [...fixed, ...variable]) {
      const day = back === 0 ? Math.min(today.getDate(), 1 + Math.floor(rand() * 10)) : 1 + Math.floor(rand() * 27);
      const net = Math.round(e.net * (0.85 + rand() * 0.3) * 100) / 100;
      const tax = Math.round(net * e.rate) / 100;
      await db.receipt.create({
        data: {
          status: "BOOKED",
          supplierName: e.supplier,
          receiptDate: atNoon(month.getFullYear(), month.getMonth(), day),
          netAmount: net,
          taxRate: e.rate,
          taxAmount: tax,
          grossAmount: Math.round((net + tax) * 100) / 100,
          skr03Account: e.account,
          skr03Label: e.label,
          fileName: "demo-beleg.pdf",
          filePath: "",
          mimeType: "application/pdf",
          fileSize: 0,
          fileSha256: "demo",
          bookedAt: atNoon(month.getFullYear(), month.getMonth(), day),
          // ältere Belege sind bezahlt, die jüngsten noch offen
          paidAt: back > 0 || day < today.getDate() - 14 ? atNoon(month.getFullYear(), month.getMonth(), Math.min(day + 3, 28)) : null,
        },
      });
    }
  }

  console.log(`Demo-Daten angelegt: ${plan.length} Rechnungen, ${quotes.length + (portal ? 1 : 0) + (lumen ? 3 : 0)} Angebote.`);
}
