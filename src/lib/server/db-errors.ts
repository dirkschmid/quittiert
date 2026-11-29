import "server-only";
import type { ActionResult } from "@/lib/action-result";

/**
 * Datenbankfehler in eine verständliche Meldung übersetzen, statt die Seite abstürzen zu lassen.
 * Die technische Ursache landet im Server-Log.
 */
export function dbFailure(e: unknown, what: string): ActionResult<never> {
  console.error(`${what} fehlgeschlagen`, e);
  const text = e instanceof Error ? e.message : String(e);
  if (/READONLY_DBMOVED|readonly database/i.test(text))
    return { ok: false, message: "Die Datenbank ist schreibgeschützt oder wurde verschoben. Starte den Server neu (npm run dev) und versuch es noch einmal." };
  if (/SQLITE_BUSY|database is locked/i.test(text))
    return { ok: false, message: "Die Datenbank ist gerade belegt. Versuch es in ein paar Sekunden noch einmal." };
  if (/Unique constraint|P2002/i.test(text)) return { ok: false, message: `${what} fehlgeschlagen: Ein Eintrag mit diesen Daten existiert schon.` };
  return { ok: false, message: `${what} fehlgeschlagen. Details stehen im Server-Log.` };
}
