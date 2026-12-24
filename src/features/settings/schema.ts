import { z } from "zod";
import { formBoolean, optionalText, requiredText } from "@/lib/action-result";
import { ROUNDING_MODES, ROUNDING_STEPS } from "@/lib/time-rounding";
import { parseDecimal } from "@/lib/calc";
import { compact, isValidBic, isValidIban, isValidVatId } from "@/lib/validation";
import { isCompanyCode, numberStem, validateNumberTemplate } from "@/lib/number-format";
import { TAX_STATE_CODES, toElsterTaxNumber } from "@/lib/elster/tax-number";

const numberTemplate = z
  .string({ error: "Vorlage fehlt" })
  .trim()
  .transform((v) => v.toUpperCase())
  .superRefine((v, ctx) => {
    const problem = validateNumberTemplate(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });

const normalizedOptional = (check: (v: string) => boolean, message: string) =>
  optionalText(40)
    .transform((v) => (v ? compact(v) : null))
    .refine((v) => v === null || check(v), message);

const optionalRate = z.preprocess(
  (v) => (typeof v === "string" ? (v.trim() ? parseDecimal(v) : null) : (v ?? null)),
  z.number().min(0, "Mindestens 0").max(100000, "Unplausibel hoch").nullable(),
);

/** Felder der Firmeneinstellungen; der Einrichtungsassistent nimmt daraus je Schritt die passenden (`pick`). */
export const companySettingsFields = z.object({
  companyName: requiredText("Firmenname"),
  legalForm: optionalText(60),
  ownerName: optionalText(120),
  street: requiredText("Straße"),
  zip: requiredText("PLZ", 10).regex(/^[0-9A-Za-z -]{3,10}$/, "Ungültige PLZ"),
  city: requiredText("Ort"),
  countryCode: z.string().trim().toUpperCase().length(2, "ISO-Ländercode, z. B. DE"),
  email: optionalText(120).refine((v) => v === null || z.email().safeParse(v).success, "Ungültige E-Mail-Adresse"),
  phone: optionalText(40),
  website: optionalText(120),

  taxNumber: optionalText(30),
  taxOffice: optionalText(80),
  // Bundesland des Finanzamts; leer = nicht angegeben (nur für die Datei für Mein ELSTER nötig)
  taxState: z.preprocess((v) => (v === "" || v === "none" || v === undefined ? null : v), z.enum(TAX_STATE_CODES, { error: "Bundesland auswählen" }).nullable()),
  vatId: normalizedOptional(isValidVatId, "Ungültige USt-IdNr. (z. B. DE123456789)"),
  isSmallBusiness: formBoolean,
  advancedFeatures: formBoolean,
  // Arbeitsweise: blendet Bereiche ein oder aus (Entscheidung E5)
  usesTime: formBoolean,
  usesProjects: formBoolean,
  usesTrips: formBoolean,
  usesRecurring: formBoolean,
  quoteStartStructured: formBoolean,
  documentsEnglish: formBoolean,
  registerCourt: optionalText(120),
  registerNumber: optionalText(40),

  bankName: optionalText(120),
  accountHolder: optionalText(120),
  iban: normalizedOptional(isValidIban, "IBAN ist ungültig (Prüfsumme oder Länge)"),
  bic: normalizedOptional(isValidBic, "BIC muss 8 oder 11 Zeichen haben"),

  taxationMethod: z.enum(["IST", "SOLL"]),
  defaultHourlyRate: z.preprocess((v) => (typeof v === "string" ? parseDecimal(v) : v), z.number().min(0, "Mindestens 0").max(10000, "Unplausibel hoch")),
  vatPeriod: z.enum(["MONTHLY", "QUARTERLY"]),
  // Zeiten runden beim Speichern (src/lib/time-rounding.ts): Schritt in Minuten, Richtung
  timeRoundingStep: z.coerce.number().int().refine((n) => (ROUNDING_STEPS as readonly number[]).includes(n), "Bitte einen Schritt wählen").default(1),
  timeRoundingMode: z.enum(ROUNDING_MODES).default("nearest"),
  vatDeadlineExtension: formBoolean,
  // Wochenlimit abgerechneter Stunden (Nebentätigkeit); leer = kein Limit
  weeklyHourLimit: z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() ? parseDecimal(v) : null) : (v ?? null)),
    z.number().gt(0, "Größer als 0 oder leer lassen").max(80, "Mehr als 80 Stunden pro Woche ist unplausibel").nullable(),
  ),
  // Anteil vom Netto bezahlter Rechnungen, der für Steuern beiseitegelegt werden soll (Hinweis)
  taxReservePercent: z.preprocess(
    (v) => (typeof v === "string" ? (!v.trim() ? 35 : /^\d[\d.,\s]*$/.test(v.trim()) ? parseDecimal(v) : Number.NaN) : (v ?? 35)),
    z.number({ error: "Zahl erwartet" }).min(0, "Mindestens 0").max(70, "Mehr als 70 % ist unplausibel"),
  ),
  // Sätze für den YAML-Angebotsimport; leer = Standard-Stundensatz bzw. 8 × Stundensatz
  rateEventHourly: optionalRate,
  rateConsultingHourly: optionalRate,
  rateDaily: optionalRate,
  dunningFeeLevel2: z.preprocess((v) => (typeof v === "string" ? parseDecimal(v) : v), z.number().min(0, "Mindestens 0").max(50, "Mahngebühren nur in Höhe tatsächlicher Kosten")),
  dunningFeeLevel3: z.preprocess((v) => (typeof v === "string" ? parseDecimal(v) : v), z.number().min(0, "Mindestens 0").max(50, "Mahngebühren nur in Höhe tatsächlicher Kosten")),
  dunningDays: z.coerce.number({ error: "Zahl erwartet" }).int().min(3, "Mindestens 3 Tage").max(60, "Maximal 60 Tage"),
  datevConsultantNumber: z
    .union([z.literal(""), z.coerce.number().int().min(1001, "Beraternummer: 1001–9999999").max(9999999, "Beraternummer: 1001–9999999")])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  datevClientNumber: z
    .union([z.literal(""), z.coerce.number().int().min(1, "Mandantennummer: 1–99999").max(99999, "Mandantennummer: 1–99999")])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),

  paymentTermDays: z.coerce.number({ error: "Zahl erwartet" }).int().min(0, "Mindestens 0").max(365, "Maximal 365 Tage"),
  quoteValidityDays: z.coerce.number({ error: "Zahl erwartet" }).int().min(1, "Mindestens 1").max(365, "Maximal 365 Tage"),
  companyShortCode: optionalText(5)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => v === null || isCompanyCode(v), "2–3 Großbuchstaben, z. B. ABC"),
  invoiceNumberTemplate: numberTemplate,
  quoteNumberTemplate: numberTemplate,
  cancellationNumberTemplate: numberTemplate,
});

export const SETTINGS_SECTIONS = ["unternehmen", "steuern", "dokumente", "arbeitsweise"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

type Fields = z.infer<typeof companySettingsFields>;

/** Mit Bundesland muss die Steuernummer ins ELSTER-Format passen, sonst scheitert später die Datei für Mein ELSTER */
const checkTaxNumber = (d: Pick<Fields, "taxNumber" | "taxState">, ctx: z.RefinementCtx) => {
  if (!d.taxState || !d.taxNumber) return;
  const r = toElsterTaxNumber(d.taxNumber, d.taxState);
  if (!r.ok) ctx.addIssue({ code: "custom", path: ["taxNumber"], message: r.message });
};

/** Alle Dokumentarten teilen sich die Spalte „Nummer“: Vorlagen dürfen nie dieselbe Nummer ergeben */
const checkNumberTemplates = (d: Pick<Fields, "companyShortCode" | "invoiceNumberTemplate" | "quoteNumberTemplate" | "cancellationNumberTemplate">, ctx: z.RefinementCtx) => {
  const sample = { company: d.companyShortCode ?? "XX", customer: "KD", date: new Date(2026, 0, 1, 12) };
  const stems = new Map<string, string>();
  for (const key of ["invoiceNumberTemplate", "quoteNumberTemplate", "cancellationNumberTemplate"] as const) {
    const stem = numberStem(d[key], sample);
    if (stems.has(stem)) ctx.addIssue({ code: "custom", path: [key], message: "Muss sich von den anderen Vorlagen unterscheiden (z. B. -R-, -A-, -S-)" });
    stems.set(stem, key);
  }
};

const companyPart = {
  companyName: true, legalForm: true, ownerName: true,
  street: true, zip: true, city: true, countryCode: true, email: true, phone: true, website: true,
  taxNumber: true, vatId: true, taxOffice: true, taxState: true, registerCourt: true, registerNumber: true,
  accountHolder: true, bankName: true, iban: true, bic: true,
} as const;
const taxPart = { isSmallBusiness: true, taxationMethod: true, vatPeriod: true, vatDeadlineExtension: true } as const;

/**
 * Je Seite der Einstellungen genau ihre Felder. Was eine Seite nicht zeigt, steht nicht in ihrem Schema und bleibt beim
 * Speichern unberührt (ein fehlender Schalter hieße sonst „aus“).
 * Steuernummer oder USt-IdNr. sind hier optional (Entscheidung E5): Pflicht sind sie auf jeder Rechnung, das prüft das
 * Festschreiben (requirements.ts) und führt dann in die Einstellungen.
 */
export const settingsSectionSchemas = {
  unternehmen: companySettingsFields.pick(companyPart).superRefine(checkTaxNumber),
  steuern: companySettingsFields.pick({ ...taxPart, taxReservePercent: true, datevConsultantNumber: true, datevClientNumber: true }),
  dokumente: companySettingsFields
    .pick({
      paymentTermDays: true, quoteValidityDays: true, quoteStartStructured: true, documentsEnglish: true,
      companyShortCode: true, invoiceNumberTemplate: true, quoteNumberTemplate: true, cancellationNumberTemplate: true,
      dunningFeeLevel2: true, dunningFeeLevel3: true, dunningDays: true,
    })
    .superRefine(checkNumberTemplates),
  arbeitsweise: companySettingsFields.pick({
    usesTime: true, usesProjects: true, usesTrips: true, usesRecurring: true,
    defaultHourlyRate: true, timeRoundingStep: true, timeRoundingMode: true,
    advancedFeatures: true, weeklyHourLimit: true, rateEventHourly: true, rateConsultingHourly: true, rateDaily: true,
  }),
};

/** Allererstes Speichern: Firmendaten samt Besteuerung, damit niemand unbemerkt mit Umsatzsteuer startet */
export const firstCompanySchema = companySettingsFields.pick({ ...companyPart, ...taxPart }).superRefine(checkTaxNumber);
