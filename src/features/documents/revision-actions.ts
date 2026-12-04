"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { addDays, todayInput } from "@/lib/dates";
import { logChange } from "@/lib/server/change-log";
import { getCompanySettings } from "@/features/settings/queries";
import { rowToDraft, type DocumentRow } from "./mappers";
import { storeDocumentDraft } from "./persist";
import { revisionAncestors } from "./revision-queries";
import { canBeReplaced, revisionProblem, statusAfterUnlink } from "./revision";

const STATUS_LABEL: Record<string, string> = { OPEN: "Gesendet", REJECTED: "Abgelehnt", SUPERSEDED: "Ersetzt" };

/**
 * Neue Fassung eines Angebots: Kopie als Entwurf mit Datum heute und neuer Gültigkeit. Beim Festschreiben der
 * neuen Fassung gilt das alte Angebot als ersetzt. Gibt es schon einen Entwurf, öffnet die App den.
 */
export async function createQuoteRevision(quoteId: string): Promise<ActionResult<{ id: string }>> {
  const quote = await db.document.findUnique({
    where: { id: quoteId },
    include: { items: { orderBy: { position: "asc" } }, supersededBy: { select: { id: true, status: true, number: true } } },
  });
  if (!quote || quote.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (quote.supersededBy?.status === "DRAFT") return { ok: true, message: "Der Entwurf der neuen Fassung existiert schon.", data: { id: quote.supersededBy.id } };
  if (!canBeReplaced({ type: quote.type, status: quote.status, hasSuccessor: !!quote.supersededBy }))
    return {
      ok: false,
      message: quote.supersededBy
        ? `Dieses Angebot ist schon durch ${quote.supersededBy.number} ersetzt.`
        : quote.status === "DRAFT"
          ? "Einen Entwurf bearbeitest du direkt."
          : "Neue Fassungen gibt es nur für gesendete oder abgelehnte Angebote.",
    };

  const company = await getCompanySettings();
  const today = todayInput();
  const draft = rowToDraft(quote as unknown as DocumentRow);
  const result = await storeDocumentDraft(null, { ...draft, issueDate: today, validUntil: addDays(today, company?.quoteValidityDays ?? 30) });
  if (!result.ok || !result.data) return result;
  await db.document.update({ where: { id: result.data.id }, data: { supersedesId: quote.id } });
  refresh();
  return { ok: true, message: "Neue Fassung als Entwurf angelegt", data: { id: result.data.id } };
}

/**
 * Nachträglich verknüpfen: `newId` ist eine neuere, schon festgeschriebene Fassung von `oldId`. Das alte Angebot
 * bekommt den Status „Ersetzt“, Inhalt und Nummer bleiben. Steht im Protokoll beider Angebote.
 */
export async function linkQuoteRevision(oldId: string, newId: string): Promise<ActionResult> {
  const select = { id: true, type: true, status: true, number: true, customerId: true, buyerName: true, issueDate: true, supersedesId: true, supersededBy: { select: { id: true } } } as const;
  const [old, next] = await Promise.all([db.document.findUnique({ where: { id: oldId }, select }), db.document.findUnique({ where: { id: newId }, select })]);
  if (!old || !next) return { ok: false, message: "Angebot nicht gefunden" };
  if (!canBeReplaced({ type: old.type, status: old.status, hasSuccessor: !!old.supersededBy }))
    return { ok: false, message: old.supersededBy ? "Dieses Angebot hat schon eine neue Fassung." : "Ersetzen lassen sich nur gesendete oder abgelehnte Angebote." };
  const problem = revisionProblem(old, next, await revisionAncestors(old.id));
  if (problem) return { ok: false, message: problem };

  await db.$transaction(async (tx) => {
    await tx.document.update({ where: { id: next.id }, data: { supersedesId: old.id } });
    await tx.document.update({ where: { id: old.id }, data: { status: "SUPERSEDED" } });
    await logChange(tx, {
      entity: "document",
      entityId: old.id,
      refId: old.id,
      action: "update",
      channel: "Angebot",
      changes: [
        { field: "status", label: "Status", from: STATUS_LABEL[old.status] ?? old.status, to: "Ersetzt" },
        { field: "supersededBy", label: "Ersetzt durch", from: null, to: next.number },
      ],
    });
    await logChange(tx, { entity: "document", entityId: next.id, refId: next.id, action: "update", channel: "Angebot", changes: [{ field: "supersedes", label: "Neue Fassung von", from: null, to: old.number }] });
  });
  refresh();
  return { ok: true, message: `${old.number} gilt jetzt als ersetzt durch ${next.number}` };
}

/** Verknüpfung lösen: Das alte Angebot ist wieder gesendet oder (mit Absagegrund) abgelehnt. */
export async function unlinkQuoteRevision(oldId: string): Promise<ActionResult> {
  const old = await db.document.findUnique({
    where: { id: oldId },
    select: { id: true, type: true, status: true, number: true, rejectionReason: true, supersededBy: { select: { id: true, number: true, status: true } } },
  });
  if (!old || old.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  const next = old.supersededBy;
  if (!next) return { ok: false, message: "Dieses Angebot ist mit keiner neuen Fassung verknüpft." };
  const status = old.status === "SUPERSEDED" ? statusAfterUnlink(old.rejectionReason) : old.status;

  await db.$transaction(async (tx) => {
    await tx.document.update({ where: { id: next.id }, data: { supersedesId: null } });
    if (status !== old.status) await tx.document.update({ where: { id: old.id }, data: { status } });
    // Entwürfe haben kein Protokoll; die Verknüpfung eines Entwurfs ist noch keine Änderung am Angebot
    if (next.status === "DRAFT") return;
    await logChange(tx, {
      entity: "document",
      entityId: old.id,
      refId: old.id,
      action: "update",
      channel: "Angebot",
      changes: [
        { field: "status", label: "Status", from: STATUS_LABEL[old.status] ?? old.status, to: STATUS_LABEL[status] ?? status },
        { field: "supersededBy", label: "Ersetzt durch", from: next.number, to: null },
      ],
    });
    await logChange(tx, { entity: "document", entityId: next.id, refId: next.id, action: "update", channel: "Angebot", changes: [{ field: "supersedes", label: "Neue Fassung von", from: old.number, to: null }] });
  });
  refresh();
  return { ok: true, message: next.status === "DRAFT" ? "Der Entwurf ist keine neue Fassung mehr" : `Verknüpfung gelöst, ${old.number} zählt wieder in deine Annahmequote` };
}
