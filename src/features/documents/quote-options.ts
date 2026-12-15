import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { logChange } from "@/lib/server/change-log";
import { parseAcceptedOptions, serializeAcceptedOptions } from "./accepted-options";
import { allSections, parseStructure } from "./structure";

type Tx = Prisma.TransactionClient | typeof db;

/**
 * Beauftragte Optionen eines Angebots setzen und jede Änderung ins Protokoll schreiben („Option A6 Zusatzworkshop:
 * nicht beauftragt → beauftragt“). Unbekannte Kennungen und feste Abschnitte werden ignoriert. Gibt die neue Menge
 * zurück, `null`, wenn das Angebot nicht existiert.
 */
export async function applyAcceptedOptions(tx: Tx, quoteId: string, next: Iterable<string>): Promise<Set<string> | null> {
  const quote = await tx.document.findUnique({ where: { id: quoteId }, select: { id: true, type: true, structure: true, acceptedOptions: true } });
  if (!quote || quote.type !== "QUOTE") return null;
  const options = new Map(allSections(parseStructure(quote.structure)).filter(({ section }) => section.option).map(({ section }) => [section.key, section.title || section.key]));
  const before = parseAcceptedOptions(quote.acceptedOptions);
  const after = new Set([...next].filter((k) => options.has(k)));
  const changed = [...options.keys()].filter((k) => before.has(k) !== after.has(k));
  if (changed.length === 0) return after;
  await tx.document.update({ where: { id: quote.id }, data: { acceptedOptions: serializeAcceptedOptions(after) } });
  await logChange(tx, {
    entity: "document",
    entityId: quote.id,
    refId: quote.id,
    action: "update",
    channel: "Angebot",
    changes: changed.map((k) => ({
      field: "acceptedOptions",
      label: `Option ${k} ${options.get(k)}`,
      from: before.has(k) ? "beauftragt" : "nicht beauftragt",
      to: after.has(k) ? "beauftragt" : "nicht beauftragt",
    })),
  });
  return after;
}
