"use server";

import { db } from "@/lib/db";
import { isDemo } from "@/lib/demo";

// In der Demo teilen sich alle Besucher eine Datenbank: dort bleibt die Stoppuhr im eigenen Browser

/** Stand der Stoppuhr auf dem Server. updatedAt in Millisekunden, damit Geräte vergleichen können, wer neuer ist. */
export type ServerTimer = { startedAt: string | null; description: string; customerId: string | null; projectId: string | null; updatedAt: number };

export async function getRunningTimer(): Promise<ServerTimer | null> {
  if (isDemo()) return null;
  const t = await db.runningTimer.findUnique({ where: { id: 1 } });
  return t ? { startedAt: t.startedAt?.toISOString() ?? null, description: t.description, customerId: t.customerId, projectId: t.projectId, updatedAt: t.updatedAt.getTime() } : null;
}

export async function saveRunningTimer(input: { startedAt: string | null; description: string; customerId: string | null; projectId: string | null }): Promise<void> {
  if (isDemo()) return;
  const startedAt = typeof input.startedAt === "string" && !Number.isNaN(Date.parse(input.startedAt)) ? new Date(input.startedAt) : null;
  const data = {
    startedAt,
    description: typeof input.description === "string" ? input.description.slice(0, 500) : "",
    customerId: typeof input.customerId === "string" && input.customerId ? input.customerId : null,
    projectId: typeof input.projectId === "string" && input.projectId ? input.projectId : null,
  };
  await db.runningTimer.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
}
