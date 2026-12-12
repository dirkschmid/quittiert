import "server-only";
import { db } from "@/lib/db";
import type { FailureSummary, LoginNotice } from "./login-notice";
import { DAY_MS, isAccessKind, LOGIN_KINDS, type AccessKind } from "./access-log";

/** Anmeldeprotokoll, lesende Seite: Hinweis nach der Anmeldung und die Karte unter Einstellungen › System. */
export const RECENT_DAYS = 30;
export const LIST_LIMIT = 100;

const summarize = (failed: { ip: string | null }[]): FailureSummary => ({ failures: failed.length, addresses: new Set(failed.map((f) => f.ip ?? "?")).size });

const lastLoginOf = () => db.loginEvent.findFirst({ where: { kind: { in: LOGIN_KINDS }, success: true }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });

/**
 * Fehlversuche seit der letzten erfolgreichen Anmeldung. Vor dem Eintrag der neuen Anmeldung aufrufen.
 * null, wenn es nichts zu melden gibt oder es die erste Anmeldung ist.
 */
export async function noticeSinceLastLogin(): Promise<LoginNotice | null> {
  try {
    const lastLogin = await lastLoginOf();
    if (!lastLogin) return null;
    const failed = await db.loginEvent.findMany({ where: { success: false, createdAt: { gt: lastLogin.createdAt } }, select: { ip: true } });
    return failed.length ? { ...summarize(failed), since: lastLogin.createdAt.toISOString() } : null;
  } catch {
    return null;
  }
}

export type AccessEntry = { id: string; at: string; kind: AccessKind | null; rawKind: string; success: boolean; blocked: boolean; ip: string | null; client: string | null };
export type AccessLog = {
  entries: AccessEntry[];
  /** letzte RECENT_DAYS Tage */
  recent: FailureSummary & { logins: number };
  lastLogin: string | null;
};

export async function loadAccessLog(now = new Date()): Promise<AccessLog> {
  const recentSince = new Date(now.getTime() - RECENT_DAYS * DAY_MS);
  const [rows, recentRows, lastLogin] = await Promise.all([
    db.loginEvent.findMany({ orderBy: { createdAt: "desc" }, take: LIST_LIMIT }),
    db.loginEvent.findMany({ where: { createdAt: { gte: recentSince } }, select: { success: true, kind: true, ip: true } }),
    lastLoginOf(),
  ]);
  return {
    entries: rows.map((r) => ({ id: r.id, at: r.createdAt.toISOString(), kind: isAccessKind(r.kind) ? r.kind : null, rawKind: r.kind, success: r.success, blocked: r.blocked, ip: r.ip, client: r.client })),
    recent: {
      logins: recentRows.filter((r) => r.success && (LOGIN_KINDS as string[]).includes(r.kind)).length,
      ...summarize(recentRows.filter((r) => !r.success)),
    },
    lastLogin: lastLogin?.createdAt.toISOString() ?? null,
  };
}
