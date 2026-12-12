"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { logChange } from "@/lib/server/change-log";

/**
 * Angebot oder Rechnung einem Projekt des Kunden zuordnen (oder die Zuordnung lösen), auch nach dem Festschreiben:
 * Die Spalte steht bewusst nicht im GoBD-Trigger, weil sie den Inhalt nicht ändert. Bei einem Angebot bekommen
 * daraus entstandene Rechnungen ohne Projekt dasselbe Projekt. Jede Änderung steht im Protokoll des Dokuments.
 */
export async function setDocumentProject(documentId: string, projectId: string | null): Promise<ActionResult> {
  const doc = await db.document.findUnique({
    where: { id: documentId },
    select: { id: true, type: true, number: true, customerId: true, projectId: true, project: { select: { name: true } } },
  });
  if (!doc || (doc.type !== "QUOTE" && doc.type !== "INVOICE")) return { ok: false, message: "Dokument nicht gefunden" };
  if (doc.projectId === projectId) return { ok: true, message: "Unverändert" };
  const project = projectId ? await db.project.findUnique({ where: { id: projectId }, select: { id: true, name: true, customerId: true } }) : null;
  if (projectId && (!project || project.customerId !== doc.customerId)) return { ok: false, message: "Das Projekt gehört zu einem anderen Kunden." };

  await db.$transaction(async (tx) => {
    await tx.document.update({ where: { id: doc.id }, data: { projectId } });
    if (doc.type === "QUOTE" && projectId)
      await tx.document.updateMany({ where: { sourceDocumentId: doc.id, type: "INVOICE", projectId: null }, data: { projectId } });
    await logChange(tx, {
      entity: "document",
      entityId: doc.id,
      refId: doc.id,
      action: "update",
      channel: "Projekt",
      changes: [{ field: "project", label: "Projekt", from: doc.project?.name ?? null, to: project?.name ?? null }],
    });
  });
  refresh();
  return { ok: true, message: project ? `Zum Projekt „${project.name}“ zugeordnet` : "Projekt entfernt" };
}

/**
 * Aus einem Angebot ein Projekt anlegen: Name aus dem Betreff, Kunde aus dem Angebot, kein eigenes Budget (das kommt
 * aus dem Angebot). Angebot und daraus entstandene Rechnungen werden gleich zugeordnet.
 */
export async function createProjectFromQuote(quoteId: string): Promise<ActionResult<{ id: string }>> {
  const quote = await db.document.findUnique({ where: { id: quoteId }, select: { id: true, type: true, number: true, subject: true, customerId: true, projectId: true } });
  if (!quote || quote.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (!quote.customerId) return { ok: false, message: "Das Angebot hat keinen Kunden aus deiner Kundenliste." };
  if (quote.projectId) return { ok: true, message: "Das Angebot hat schon ein Projekt.", data: { id: quote.projectId } };
  const name = (quote.subject?.trim() || `Projekt aus ${quote.number ?? "Angebot"}`).slice(0, 120);
  const created = await db.project.create({ data: { customerId: quote.customerId, name }, select: { id: true } });
  const linked = await setDocumentProject(quote.id, created.id);
  if (!linked.ok) return linked;
  return { ok: true, message: `Projekt „${name}“ angelegt`, data: { id: created.id } };
}
