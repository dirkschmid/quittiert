import "server-only";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { clientIp, describeClient } from "./request-origin";

/**
 * Anmeldeprotokoll, schreibende Seite: wer wann versucht hat hereinzukommen, über welche Tür und mit welchem Ergebnis.
 * Einträge älter als KEEP_DAYS löscht quittiert beim Schreiben (IP-Adressen sind personenbezogen); die letzte
 * erfolgreiche Anmeldung bleibt, damit der Hinweis „seit deiner letzten Anmeldung“ auch nach langer Pause stimmt.
 * Das Protokoll darf eine Anmeldung nie verhindern: Fehler beim Schreiben landen nur im Server-Log.
 */
export const ACCESS_KINDS = ["password", "setup", "ai-key", "calendar"] as const;
export type AccessKind = (typeof ACCESS_KINDS)[number];
export const isAccessKind = (value: string): value is AccessKind => (ACCESS_KINDS as readonly string[]).includes(value);

export const ACCESS_KIND_LABEL: Record<AccessKind, string> = {
  password: "Passwort",
  setup: "Einrichtungs-Code",
  "ai-key": "KI-Schlüssel",
  calendar: "Kalender-Link",
};

/** Türen, über die du dich anmeldest; die Einrichtung zählt als erste Anmeldung */
export const LOGIN_KINDS: AccessKind[] = ["password", "setup"];

export const KEEP_DAYS = 90;
export const DAY_MS = 86_400_000;
/**
 * Höchstens so viele Fehlversuche je Tür und Minute in die Datenbank, damit eine Dauerschleife sie nicht aufbläht.
 * Je Tür getrennt: Falsche KI-Schlüssel in Massen verdrängen keine Passwort-Fehlversuche.
 */
export const MAX_FAILURES_PER_MINUTE = 60;
const failureTimes = new Map<AccessKind, number[]>();

function underCap(kind: AccessKind, now: number): boolean {
  const recent = (failureTimes.get(kind) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= MAX_FAILURES_PER_MINUTE) {
    failureTimes.set(kind, recent);
    return false;
  }
  failureTimes.set(kind, [...recent, now]);
  return true;
}

export type AccessOutcome = { success: boolean; blocked?: boolean };

export async function recordAccess(kind: AccessKind, outcome: AccessOutcome, headers: Pick<Headers, "get">, now = new Date()): Promise<void> {
  // Öffentliche Demo: alle sehen dieselbe App, also keine Adressen anderer Besucher festhalten
  if (isDemo()) return;
  const ip = clientIp(headers);
  const client = describeClient(headers.get("user-agent"));
  const { success, blocked = false } = outcome;
  if (!success) {
    // Im Server-Log (bei Fly: `fly logs`) auch dann sichtbar, wenn niemand in die App schaut
    console.warn(`[anmeldung] ${blocked ? "Abgewiesen von der Bremse" : "Fehlversuch"} (${ACCESS_KIND_LABEL[kind]}) von ${ip}, ${client}`);
    if (!underCap(kind, now.getTime())) return;
  }
  try {
    await db.loginEvent.create({ data: { kind, success, blocked, ip, client, createdAt: now } });
    const lastLogin = await db.loginEvent.findFirst({ where: { kind: { in: LOGIN_KINDS }, success: true }, orderBy: { createdAt: "desc" }, select: { id: true } });
    await db.loginEvent.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - KEEP_DAYS * DAY_MS) }, ...(lastLogin ? { id: { not: lastLogin.id } } : {}) } });
  } catch (e) {
    console.error("[anmeldung] Protokoll konnte nicht geschrieben werden", e);
  }
}
