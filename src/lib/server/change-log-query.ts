import "server-only";
import { db } from "@/lib/db";
import type { Change } from "./change-log";

export type ChangeLogView = { id: string; createdAt: string; entity: string; action: string; channel: string; actor: string; changes: Change[]; filedPeriod: string | null };

/** Protokoll zu einem Beleg bzw. zu den Zahlungen einer Rechnung, neueste zuerst. */
export async function changeLogFor(refId: string): Promise<ChangeLogView[]> {
  const rows = await db.changeLog.findMany({ where: { refId }, orderBy: { createdAt: "desc" } });
  return rows.map((r) => ({ id: r.id, createdAt: r.createdAt.toISOString(), entity: r.entity, action: r.action, channel: r.channel, actor: r.actor, changes: JSON.parse(r.changes) as Change[], filedPeriod: r.filedPeriod }));
}
