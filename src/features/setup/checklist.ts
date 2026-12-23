import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { CONFIG_DIR } from "@/lib/auth/local-auth";
import { readBackupStatus } from "@/features/system/backup-status";
import { getCompanySettings } from "@/features/settings/queries";

/**
 * „Erste Schritte“ nach der Einrichtung: was eine neue Installation braucht, abgeleitet aus den Daten (nichts zum
 * Abhaken von Hand). Bleibt sichtbar, bis alles erledigt ist oder es ausgeblendet wird (storage/config/einrichtung.json).
 */
export const CHECKLIST_FILE = path.join(/* turbopackIgnore: true */ CONFIG_DIR, "einrichtung.json");

export type SetupStep = { id: "company" | "tax" | "bank" | "template" | "backup"; title: string; detail: string; href: string; done: boolean };

export async function checklistHidden(): Promise<boolean> {
  try {
    return !!(JSON.parse(await readFile(CHECKLIST_FILE, "utf8")) as { hiddenAt?: string }).hiddenAt;
  } catch {
    return false;
  }
}

/** Gibt es schon eine festgeschriebene Rechnung? Dann läuft der Betrieb, und die Einrichtung rückt im Dashboard nach unten. */
export async function hasFinalizedInvoice(): Promise<boolean> {
  return !!(await db.document.findFirst({ where: { type: "INVOICE", finalizedAt: { not: null } }, select: { id: true } }));
}

export async function setupSteps(): Promise<SetupStep[]> {
  const [c, templates, backup] = await Promise.all([
    getCompanySettings(),
    db.documentTemplate.findMany({ select: { logoPath: true, createdAt: true, updatedAt: true } }),
    readBackupStatus(),
  ]);
  const templateTouched = templates.some((t) => !!t.logoPath || t.updatedAt.getTime() - t.createdAt.getTime() > 2000);
  return [
    { id: "company", title: "Firmendaten", detail: "Name, Anschrift und Kontakt. Sie stehen auf jeder Rechnung.", href: "/einstellungen", done: !!(c?.companyName && c.street && c.zip && c.city) },
    { id: "tax", title: "Steuern", detail: "Kleinunternehmer oder Regelbesteuerung, Steuernummer, Finanzamt.", href: "/einstellungen", done: !!(c?.taxNumber || c?.vatId) },
    { id: "bank", title: "Bankverbindung", detail: "IBAN für Rechnungen, Zahlungsziel und Stundensatz.", href: "/einstellungen", done: !!c?.iban },
    { id: "template", title: "Layout", detail: "Logo, Farben und Design deiner Rechnungen und Angebote.", href: "/vorlagen", done: templateTouched },
    { id: "backup", title: "Sicherung", detail: "Einmal eine Sicherung herunterladen oder die Sicherung nach Zeitplan einrichten.", href: "/einstellungen/system", done: !!(backup.lastDownloadAt || backup.lastPullAt || backup.lastScheduledAt) },
  ];
}
