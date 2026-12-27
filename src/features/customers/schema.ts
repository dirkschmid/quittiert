import { z } from "zod";
import { formBoolean, optionalText } from "@/lib/action-result";
import { compact, isLeitwegChecksumValid, isLeitwegFormat, isValidVatId } from "@/lib/validation";

export const customerSchema = z
  .object({
    type: z.enum(["COMPANY", "PERSON"]),
    companyName: optionalText(160),
    contactName: optionalText(120),
    email: optionalText(120).refine((v) => v === null || z.email().safeParse(v).success, "Ungültige E-Mail-Adresse"),
    phone: optionalText(40).refine((v) => v === null || /^\+?[\d\s()/.-]{5,}$/.test(v), "Nur Ziffern, Leerzeichen und + ( ) / - ."),
    street: optionalText(160),
    zip: optionalText(10),
    city: optionalText(120),
    countryCode: z.string().trim().toUpperCase().length(2, "ISO-Ländercode, z. B. DE").default("DE"),
    vatId: optionalText(20)
      .transform((v) => (v ? compact(v) : null))
      .refine((v) => v === null || isValidVatId(v), "Ungültige USt-IdNr."),
    leitwegId: optionalText(46)
      .transform((v) => (v ? compact(v) : null))
      .refine((v) => v === null || isLeitwegFormat(v), "Format: Grobadressierung-Feinadressierung-Prüfziffer, z. B. 04011000-12345-03")
      .refine((v) => v === null || !isLeitwegFormat(v) || isLeitwegChecksumValid(v), "Prüfziffer stimmt nicht. Bitte die Leitweg-ID beim Auftraggeber prüfen."),
    buyerReference: optionalText(100),
    shortCode: optionalText(6)
      .transform((v) => (v ? v.toUpperCase() : null))
      .refine((v) => v === null || /^[A-Z0-9]{2,6}$/.test(v), "2–6 Zeichen, nur A–Z und 0–9"),
    paymentTermDays: z
      .union([z.literal(""), z.coerce.number().int().min(0, "Mindestens 0").max(365, "Maximal 365 Tage")])
      .nullish()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    notes: optionalText(2000),
    /** Standardsprache für Angebote und Rechnungen */
    language: z.enum(["DE", "EN"]).default("DE"),
    /** Ansprache in Dokumenten und E-Mails */
    addressForm: z.enum(["SIE", "DU"]).default("SIE"),
    /** Eigene Anrede, z. B. „Liebe Anna,“; leer = aus dem Namen */
    salutation: optionalText(200),
    /** EU-Geschäftskunde: Rechnungen mit Reverse Charge (0 %, Steuerschuldnerschaft des Leistungsempfängers) */
    reverseCharge: formBoolean,
  })
  .superRefine((d, ctx) => {
    if (d.type === "COMPANY" && !d.companyName)
      ctx.addIssue({ code: "custom", path: ["companyName"], message: "Firmenname ist erforderlich" });
    if (d.type === "PERSON" && !d.contactName)
      ctx.addIssue({ code: "custom", path: ["contactName"], message: "Name ist erforderlich" });
    // Rechnungen brauchen die vollständige Anschrift (§ 14 Abs. 4 Nr. 1 UStG). Leer lassen geht,
    // halb ausgefüllt nicht: Sonst fällt es erst beim Festschreiben auf.
    const address = { street: d.street, zip: d.zip, city: d.city };
    if (Object.values(address).some(Boolean))
      for (const [key, value] of Object.entries(address))
        if (!value)
          ctx.addIssue({ code: "custom", path: [key], message: `${key === "street" ? "Straße" : key === "zip" ? "PLZ" : "Ort"} fehlt. Anschrift bitte vollständig oder gar nicht angeben.` });
    if (d.zip && d.countryCode === "DE" && !/^\d{5}$/.test(d.zip))
      ctx.addIssue({ code: "custom", path: ["zip"], message: "Deutsche PLZ haben 5 Ziffern" });
    if (d.reverseCharge && !d.vatId)
      ctx.addIssue({ code: "custom", path: ["vatId"], message: "Für Reverse Charge braucht der Kunde eine gültige USt-IdNr." });
    if (d.reverseCharge && d.countryCode === "DE")
      ctx.addIssue({ code: "custom", path: ["reverseCharge"], message: "Reverse Charge gilt hier für Kunden im EU-Ausland" });
    if (d.leitwegId && d.countryCode !== "DE")
      ctx.addIssue({ code: "custom", path: ["leitwegId"], message: "Leitweg-IDs gibt es nur für deutsche öffentliche Auftraggeber" });
  });

export type CustomerInput = z.infer<typeof customerSchema>;
