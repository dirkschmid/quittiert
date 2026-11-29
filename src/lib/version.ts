/** Version der laufenden App. Wird beim Build aus package.json und Git eingesetzt (next.config.ts). */
export const APP_VERSION = process.env.APP_VERSION ?? "0.0.0";
/** Kurzer Commit-Hash, leer wenn unbekannt */
export const APP_COMMIT = process.env.APP_COMMIT ?? "";
/** Build-Zeitpunkt als ISO-String, leer wenn unbekannt */
export const APP_BUILT_AT = process.env.APP_BUILT_AT ?? "";
