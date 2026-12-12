import "server-only";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { clientIp, describeClient } from "./client-ip";

/**
 * Anmeldeprotokoll: wer wann versucht hat hereinzukommen, über welche Tür und mit welchem Ergebnis.
 * Einträge älter als 90 Tage löscht quittiert beim Schreiben, IP-Adressen sind personenbezogen.
 * Das Protokoll darf eine Anmeldung nie verhindern: Fehler beim Schreiben landen nur im Server-Log.
 */
export type AccessKind = "password" | "setup" | "ai-key" | "calendar";

export const ACCESS_KIND_LABEL: Record<AccessKind, string> = {
  password: "Passwort",
  setup: "Einrichtungs-Code",
  "ai-key": "KI-Schlüssel",
  calendar: "Kalender-Abo",
};

export const KEEP_DAYS = 90;
const DAY = 86_400_000;
/** Höchstens so viele Fehlversuche je Minute in die Datenbank, damit eine Dauerschleife sie nicht aufbläht */
export const MAX_FAILURES_PER_MINUTE = 30;
let failureTimes: number[] = [];

export async function recordAccess(kind: AccessKind, success: boolean, headers: Pick<Headers, "get">, now = new Date()): Promise<void> {
  // Öffentliche Demo: alle sehen dieselbe App, also keine Adressen anderer Besucher festhalten
  if (isDemo()) return;
  const ip = clientIp(headers);
  const client = describeClient(headers.get("user-agent"));
  // Im Server-Log (bei Fly: `fly logs`) auch dann sichtbar, wenn niemand in die App schaut
  if (!success) {
    console.warn(`[anmeldung] Fehlversuch (${ACCESS_KIND_LABEL[kind]}) von ${ip}, ${client}`);
    const t = now.getTime();
    failureTimes = failureTimes.filter((x) => t - x < 60_000);
    if (failureTimes.length >= MAX_FAILURES_PER_MINUTE) return;
    failureTimes.push(t);
  }
  try {
    await db.loginEvent.create({ data: { kind, success, ip, client, createdAt: now } });
    await db.loginEvent.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - KEEP_DAYS * DAY) } } });
  } catch (e) {
    console.error("[anmeldung] Protokoll konnte nicht geschrieben werden", e);
  }
}

export type LoginNotice = { failures: number; addresses: number; since: string };

/**
 * Für den Hinweis nach der Anmeldung: Fehlversuche seit der letzten erfolgreichen Anmeldung mit Passwort.
 * Vor dem Eintrag der neuen Anmeldung aufrufen. null, wenn es nichts zu melden gibt oder es die erste Anmeldung ist.
 */
export async function noticeSinceLastLogin(): Promise<LoginNotice | null> {
  try {
    // Die Einrichtung zählt als erste Anmeldung
    const last = await db.loginEvent.findFirst({ where: { kind: { in: ["password", "setup"] }, success: true }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    if (!last) return null;
    const failed = await db.loginEvent.findMany({ where: { success: false, createdAt: { gt: last.createdAt } }, select: { ip: true } });
    if (!failed.length) return null;
    return { failures: failed.length, addresses: new Set(failed.map((f) => f.ip ?? "?")).size, since: last.createdAt.toISOString() };
  } catch {
    return null;
  }
}

export type AccessEntry = { id: string; at: string; kind: AccessKind; success: boolean; ip: string | null; client: string | null };
export type AccessLog = {
  entries: AccessEntry[];
  /** letzte 30 Tage */
  recent: { logins: number; failures: number; addresses: number };
  lastLogin: string | null;
};

export async function loadAccessLog(now = new Date(), limit = 100): Promise<AccessLog> {
  const since30 = new Date(now.getTime() - 30 * DAY);
  const [rows, recentRows, last] = await Promise.all([
    db.loginEvent.findMany({ orderBy: { createdAt: "desc" }, take: limit }),
    db.loginEvent.findMany({ where: { createdAt: { gte: since30 } }, select: { success: true, kind: true, ip: true } }),
    db.loginEvent.findFirst({ where: { kind: "password", success: true }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const failed = recentRows.filter((r) => !r.success);
  return {
    entries: rows.map((r) => ({ id: r.id, at: r.createdAt.toISOString(), kind: r.kind as AccessKind, success: r.success, ip: r.ip, client: r.client })),
    recent: {
      logins: recentRows.filter((r) => r.success && r.kind === "password").length,
      failures: failed.length,
      addresses: new Set(failed.map((r) => r.ip ?? "?")).size,
    },
    lastLogin: last?.createdAt.toISOString() ?? null,
  };
}
