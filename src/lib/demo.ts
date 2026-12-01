/**
 * Demo-Modus (`DEMO=1`): öffentliche Vorführung mit Beispieldaten, ohne Anmeldung, jede Nacht zurückgesetzt.
 * Gesperrt ist alles, was den Server nach außen verbindet oder die Installation selbst verändert:
 * Passwort, Sicherung nach Zeitplan, KI-Zugang (MCP), Update-Prüfung. Siehe docs/demo.md.
 * Zur Laufzeit lesen (nach `connection()`), nie beim Build.
 */
export const isDemo = (env: NodeJS.ProcessEnv = process.env) => env.DEMO === "1";

export const DEMO_BLOCKED_MESSAGE = "In der Demo nicht verfügbar. In deiner eigenen Installation geht das.";

/** Für Server-Actions: im Demo-Modus sofort mit Hinweis abbrechen, sonst null. */
export const demoBlocked = (): { ok: false; message: string } | null => (isDemo() ? { ok: false, message: DEMO_BLOCKED_MESSAGE } : null);

/** Uhrzeit in Berlin, zu der die Demo jede Nacht zurückgesetzt wird */
export const DEMO_RESET_HOUR = 3;

export const berlinDay = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
export const berlinHour = (d: Date) => Number(d.toLocaleString("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }));

/** Fällig, wenn heute (Berlin) nach 3 Uhr noch nicht zurückgesetzt wurde. `last` ist der Tag des letzten Zurücksetzens. */
export const demoResetDue = (last: string | null, now: Date) => berlinHour(now) >= DEMO_RESET_HOUR && last !== berlinDay(now);
