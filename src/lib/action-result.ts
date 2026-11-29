import { z } from "zod";

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; message: string; fieldErrors?: FieldErrors; confirm?: ConfirmRequest };

/** Rückfrage statt Fehler: Die Aktion kann mit `confirmed: true` erneut aufgerufen werden (z. B. gemeldeter Zeitraum). */
export type ConfirmRequest = { title: string; text: string; action: string };

export function validationFailed(error: z.ZodError): ActionResult<never> {
  return {
    ok: false,
    message: "Da fehlt noch etwas. Schau dir die markierten Felder an.",
    fieldErrors: z.flattenError(error).fieldErrors as FieldErrors,
  };
}

/** Leere Formularfelder → null, sonst getrimmter String. */
export const optionalText = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, `Maximal ${max} Zeichen`)
    .nullish()
    .transform((v) => (v ? v : null));

export const requiredText = (label: string, max = 200) =>
  z.string({ error: `${label} ist erforderlich` }).trim().min(1, `${label} ist erforderlich`).max(max, `Maximal ${max} Zeichen`);

/** Checkbox / Switch aus FormData: "on" oder Feld fehlt (= aus). */
export const formBoolean = z
  .union([z.literal("on"), z.literal("true"), z.literal("false"), z.boolean(), z.null()])
  .optional()
  .transform((v) => v === true || v === "on" || v === "true");

/** FormData → Plain Object (nur Strings, Datei-Uploads werden ignoriert). */
export function formDataToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of fd.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}
