import { z } from "zod";
import { parseDecimal } from "@/lib/calc";
import { entertainmentProblems } from "@/lib/receipt-hints";

const amount = z.string().max(20).regex(/^[\d\s.,-]*$/, "Nur Zahlen erlaubt");
const date = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]);

export const receiptDraftSchema = z
  .object({
    supplierName: z.string().trim().max(160),
    receiptDate: date,
    receiptNumber: z.string().trim().max(60),
    description: z.string().trim().max(500),
    grossAmount: amount,
    netAmount: amount,
    taxAmount: amount,
    taxRate: z.enum(["19", "7", "0", "mixed"]),
    taxLines: z.array(z.object({ rate: z.number().int().min(0).max(25), net: amount, tax: amount })).max(5),
    reverseCharge: z.enum(["", "EU", "NON_EU", "NONE"]).default(""),
    skr03Account: z.string().regex(/^(\d{4})?$/, "Ungültiges Konto"),
    entertainmentOccasion: z.string().trim().max(200).default(""),
    entertainmentGuests: z.string().trim().max(300).default(""),
    paid: z.boolean(),
    paidAt: date,
  })
  .superRefine((d, ctx) => {
    const g = parseDecimal(d.grossAmount);
    const n = parseDecimal(d.netAmount);
    const t = parseDecimal(d.taxAmount);
    if (d.grossAmount && Math.abs(n + t - g) > 0.011)
      ctx.addIssue({ code: "custom", path: ["grossAmount"], message: "Netto + Vorsteuer ergibt nicht den Bruttobetrag" });
  });

/** Zusätzliche Pflichtangaben beim Verbuchen. */
export function bookingProblems(d: z.infer<typeof receiptDraftSchema>): Record<string, string[]> {
  const p: Record<string, string[]> = {};
  if (!d.supplierName) p.supplierName = ["Lieferant erforderlich"];
  if (!d.receiptDate) p.receiptDate = ["Belegdatum erforderlich"];
  if (!(parseDecimal(d.grossAmount) > 0)) p.grossAmount = ["Bruttobetrag erforderlich"];
  if (!d.skr03Account) p.skr03Account = ["Kategorie erforderlich. Unsicher? Markier den Beleg als Klärungsbedarf."];
  return { ...p, ...entertainmentProblems(d.skr03Account, d.entertainmentOccasion, d.entertainmentGuests) };
}

const FIELD_NAMES: Record<string, string> = { supplierName: "Lieferant", receiptDate: "Belegdatum", grossAmount: "Betrag", skr03Account: "Kategorie", entertainmentOccasion: "Anlass", entertainmentGuests: "Gäste" };

/** Meldung mit den Namen der offenen Felder: „Zum Verbuchen fehlt noch: Anlass und Gäste.“ */
export function bookingMessage(problems: Record<string, string[]>): string {
  const names = Object.keys(problems).map((k) => FIELD_NAMES[k] ?? k);
  return `Zum Verbuchen fehlt noch: ${new Intl.ListFormat("de-DE").format(names)}.`;
}
