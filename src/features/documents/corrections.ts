import "server-only";
import { db } from "@/lib/db";

/**
 * Letzte Korrektur einer stornierten Rechnung. Wurde die Korrektur selbst storniert und korrigiert, zählt deren
 * Korrektur. Ist auch die letzte storniert, kommt sie zurück (Status CANCELLED): Von dort geht es weiter.
 */
export async function latestCorrection(id: string): Promise<{ id: string; number: string | null; status: string } | null> {
  const seen = new Set([id]);
  let last: { id: string; number: string | null; status: string } | null = null;
  for (let at = id; ; ) {
    const next = await db.document.findMany({ where: { correctsId: at }, select: { id: true, number: true, status: true }, orderBy: { createdAt: "desc" } });
    const found = next.find((x) => x.status !== "CANCELLED") ?? next[0];
    if (!found || seen.has(found.id)) return last;
    if (found.status !== "CANCELLED") return found;
    seen.add(found.id);
    last = found;
    at = found.id;
  }
}
