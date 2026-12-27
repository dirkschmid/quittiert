import { z } from "zod";
import { parseDecimal } from "@/lib/calc";
import { UNIT_CODES } from "@/lib/units";
import { isLeitwegFormat, isValidVatId } from "@/lib/validation";
import { allSections, structureSchema } from "./structure";

const date = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ungültiges Datum")]);
/** Längen, die Editor, YAML-Import und Prüfung teilen. Positionstexte dürfen lang sein (Leistungsblöcke aus dem YAML). */
export const LIMITS = { itemTitle: 200, itemDescription: 5000, subject: 200, text: 2000 } as const;

const str = (max: number) => z.string().max(max, `Maximal ${max} Zeichen`).default("");
const numeric = z.string().max(20).regex(/^[\d\s.,-]*$/, "Nur Zahlen erlaubt");

export const draftItemSchema = z
  .object({
  key: z.string(),
  articleNumber: str(40),
  title: str(LIMITS.itemTitle),
  description: str(LIMITS.itemDescription),
  quantity: numeric,
  unitCode: z.string().refine((u) => u in UNIT_CODES, "Unbekannter Einheitencode"),
  unitPrice: numeric,
  discountPercent: numeric,
  taxRate: z.enum(["19", "7", "0"]),
  taxCategory: z.enum(["S", "Z", "E", "AE", "K", "G", "O"]),
  section: z.string().trim().max(12).default(""),
  estimate: z.boolean().default(false),
  quantityMax: numeric.default(""),
  receiptId: z.string().max(40).optional(),
  })
  .superRefine((it, ctx) => {
    const discount = parseDecimal(it.discountPercent);
    if (discount < 0 || discount > 100) ctx.addIssue({ code: "custom", path: ["discountPercent"], message: "Rabatt zwischen 0 und 100 %" });
    if (parseDecimal(it.unitPrice) < 0) ctx.addIssue({ code: "custom", path: ["unitPrice"], message: "Negative Preise bitte als Rabatt oder Stornorechnung abbilden" });
    // Steuerkategorie und Satz müssen zusammenpassen, sonst ist die XRechnung ungültig (BR-S-05, BR-E-05 …)
    const rate = parseDecimal(it.taxRate);
    if (it.taxCategory === "S" && rate === 0) ctx.addIssue({ code: "custom", path: ["taxCategory"], message: "Regelsteuersatz mit 0 %: bitte einen Grund für 0 % wählen" });
    if (it.taxCategory !== "S" && rate !== 0) ctx.addIssue({ code: "custom", path: ["taxRate"], message: "Steuerbefreite Positionen haben 0 %" });
    if (it.quantityMax.trim() && parseDecimal(it.quantityMax) < parseDecimal(it.quantity))
      ctx.addIssue({ code: "custom", path: ["quantityMax"], message: "Obergrenze der Spanne ist kleiner als die Menge" });
  });

export const documentDraftSchema = z
  .object({
  type: z.enum(["QUOTE", "INVOICE"]),
  customerId: z.string().nullable(),
  projectId: z.string().nullable().optional(),
  buyer: z.object({
    name: str(200),
    contact: str(200),
    street: str(200),
    zip: str(10),
    city: str(120),
    countryCode: z.string().length(2).default("DE"),
    vatId: str(20),
    email: z.union([z.literal(""), z.email("Ungültige E-Mail-Adresse")]),
    customerNumber: str(20),
  }),
  templateId: z.string().nullable(),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum erforderlich"),
  serviceDateStart: date,
  serviceDateEnd: date,
  dueDate: date,
  validUntil: date,
  subject: str(200),
  introText: str(2000),
  closingText: str(2000),
  items: z.array(draftItemSchema).max(500),
  leitwegId: str(46),
  buyerReference: str(100),
  purchaseOrderReference: str(100),
  salesOrderReference: str(100),
  contractReference: str(100),
  paymentTermsText: str(500),
  paymentMeansCode: z.enum(["58", "30", "59", "48", "10"]).default("58"),
  paymentReference: str(140),
  taxExemptionReason: str(300),
  structure: structureSchema.nullable().default(null),
  language: z.enum(["DE", "EN"]).default("DE"),
  addressForm: z.enum(["SIE", "DU", "ALT"]).default("SIE"),
  })
  .superRefine((d, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    if (d.serviceDateStart && d.serviceDateEnd && d.serviceDateEnd < d.serviceDateStart) issue(["serviceDateEnd"], "Leistungsende liegt vor dem Leistungsbeginn");
    if (d.dueDate && d.dueDate < d.issueDate) issue(["dueDate"], "Fälligkeit liegt vor dem Rechnungsdatum");
    if (d.validUntil && d.validUntil < d.issueDate) issue(["validUntil"], "„Gültig bis“ liegt vor dem Angebotsdatum");
    if (d.buyer.vatId.trim() && !isValidVatId(d.buyer.vatId)) issue(["buyer"], "USt-IdNr. des Empfängers hat ein ungültiges Format");
    if (d.leitwegId.trim() && !isLeitwegFormat(d.leitwegId)) issue(["leitwegId"], "Leitweg-ID hat ein ungültiges Format");
    // Richtwerte und Spannen sind unverbindlich – auf einer Rechnung steht nur, was berechnet wird
    if (d.type === "INVOICE" && d.items.some((it) => it.estimate || it.quantityMax.trim()))
      issue(["items"], "Rechnungen enthalten keine Richtwerte – bitte die tatsächliche Menge eintragen");
    const keys = new Set(allSections(d.structure).map((s) => s.section.key));
    d.items.forEach((it, i) => {
      if (it.section && !keys.has(it.section)) issue(["items", i, "section"], `Abschnitt ${it.section} gibt es in der Gliederung nicht`);
    });
  });

export const PAYMENT_MEANS: { value: string; label: string }[] = [
  { value: "58", label: "SEPA-Überweisung (58)" },
  { value: "30", label: "Überweisung, nicht SEPA (30)" },
  { value: "59", label: "SEPA-Lastschrift (59)" },
  { value: "48", label: "Kartenzahlung (48)" },
  { value: "10", label: "Barzahlung (10)" },
];
