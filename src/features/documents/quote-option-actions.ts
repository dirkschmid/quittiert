"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { applyAcceptedOptions } from "./quote-options";

const keys = z.array(z.string().trim().min(1).max(12)).max(100);

/**
 * Angebot annehmen und dabei festhalten, welche Optionen der Kunde mit beauftragt hat (Dialog beim Annehmen).
 * Ohne Optionen im Angebot reicht der normale Statuswechsel.
 */
export async function acceptQuoteWithOptions(id: string, options: string[]): Promise<ActionResult> {
  const parsed = keys.safeParse(options);
  if (!parsed.success) return { ok: false, message: "Ungültige Auswahl" };
  const doc = await db.document.findUnique({ where: { id }, select: { type: true, status: true } });
  if (!doc || doc.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (doc.status === "DRAFT") return { ok: false, message: "Entwürfe zuerst festschreiben" };
  if (doc.status === "SUPERSEDED") return { ok: false, message: "Das Angebot ist durch eine neue Fassung ersetzt." };
  const accepted = await db.$transaction(async (tx) => {
    await tx.document.update({ where: { id }, data: { status: "ACCEPTED", acceptedAt: new Date(), rejectionReason: null, rejectionNote: null } });
    return applyAcceptedOptions(tx, id, parsed.data);
  });
  refresh();
  const n = accepted?.size ?? 0;
  return { ok: true, message: n ? `Als angenommen markiert, mit ${n === 1 ? "einer Option" : `${n} Optionen`}` : "Als angenommen markiert" };
}

/** Beauftragte Optionen später ändern (Karte „Optionen“ auf der Angebotsseite), nur bei verbindlichen Angeboten. */
export async function setQuoteOptions(id: string, options: string[]): Promise<ActionResult> {
  const parsed = keys.safeParse(options);
  if (!parsed.success) return { ok: false, message: "Ungültige Auswahl" };
  const doc = await db.document.findUnique({ where: { id }, select: { type: true, status: true, derivedDocuments: { where: { type: "INVOICE", status: { not: "CANCELLED" } }, select: { id: true } } } });
  if (!doc || doc.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  if (doc.status !== "ACCEPTED" && doc.derivedDocuments.length === 0) return { ok: false, message: "Optionen lassen sich erst bei einem angenommenen Angebot beauftragen" };
  const accepted = await db.$transaction((tx) => applyAcceptedOptions(tx, id, parsed.data));
  refresh();
  return { ok: true, message: accepted?.size ? "Beauftragte Optionen gespeichert" : "Keine Option beauftragt" };
}
