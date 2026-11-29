import { z } from "zod";
import { parseDecimal } from "@/lib/calc";

/**
 * Kilometerpauschale für betriebliche Fahrten mit dem privaten Fahrzeug: 0,30 € je gefahrenem Kilometer
 * (§ 9 Abs. 1 Satz 3 Nr. 4a EStG, für Betriebsausgaben entsprechend). Nicht für den Weg zur ersten
 * Betriebsstätte, dafür gilt die Entfernungspauschale.
 */
export const DEFAULT_RATE_PER_KM = 0.3;

/** SKR03-Konto für Fahrtkosten des Unternehmers (Reisekosten). */
export const MILEAGE_ACCOUNT = { code: "4673", label: "Reisekosten Fahrtkosten" } as const;

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Betrag der Fahrt: Kilometer × Satz, kaufmännisch auf Cent gerundet. */
export const mileageTotal = (kilometers: number, ratePerKm: number) => r2(kilometers * ratePerKm);

const decimal = (label: string, max: number, digits: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} fehlt`)
    .regex(/^\d[\d.]*(,\d+)?$|^\d+(\.\d+)?$/, `${label}: bitte eine Zahl eingeben, z. B. 42,5`)
    .transform(parseDecimal)
    .refine((v) => v > 0, `${label} muss größer als 0 sein`)
    .refine((v) => v <= max, `${label} ist unplausibel hoch`)
    .refine((v) => Math.abs(v * 10 ** digits - Math.round(v * 10 ** digits)) < 1e-6, `${label}: höchstens ${digits} Nachkommastellen`);

export const tripSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte ein Datum wählen"),
  startLocation: z.string().trim().min(1, "Wo ging es los?").max(120, "Höchstens 120 Zeichen"),
  endLocation: z.string().trim().min(1, "Wohin ging es?").max(120, "Höchstens 120 Zeichen"),
  purpose: z.string().trim().min(3, "Bitte den betrieblichen Anlass nennen, z. B. Kundentermin bei …").max(200, "Höchstens 200 Zeichen"),
  kilometers: decimal("Kilometer", 5_000, 1),
  ratePerKm: decimal("Satz", 2, 2),
});

export type TripInput = z.input<typeof tripSchema>;

/** Nummer des Eigenbelegs: EB-JJJJ-0001, je Jahr fortlaufend. */
export const mileageReceiptNumber = (year: number, seq: number) => `EB-${year}-${String(seq).padStart(4, "0")}`;
export const mileageSequenceKey = (year: number) => `MILEAGE_RECEIPT_${year}`;
