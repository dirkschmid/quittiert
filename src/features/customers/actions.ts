"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { type ActionResult, formDataToObject, validationFailed } from "@/lib/action-result";
import { deriveShortCode } from "@/lib/short-code";
import { dbFailure } from "@/lib/server/db-errors";
import { customerSchema, type CustomerInput } from "./schema";
import { enableEnglishOnUse } from "@/features/settings/english";

/** Nächste Kundennummer aus dem Nummernkreis (atomar innerhalb der Transaktion). */
async function nextCustomerNumber(tx: Pick<typeof db, "numberSequence" | "customer">) {
  const seq = await tx.numberSequence.upsert({
    where: { key: "CUSTOMER" },
    create: { key: "CUSTOMER", lastNumber: 10001 },
    update: { lastNumber: { increment: 1 } },
  });
  return `K-${seq.lastNumber}`;
}

export async function saveCustomer(id: string | null, formData: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = customerSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    return await persistCustomer(id, data);
  } catch (e) {
    return dbFailure(e, id ? "Speichern" : "Anlegen");
  }
}

async function persistCustomer(id: string | null, data: CustomerInput): Promise<ActionResult<{ id: string }>> {
  if (data.shortCode) {
    const clash = await db.customer.findFirst({ where: { shortCode: data.shortCode, ...(id ? { id: { not: id } } : {}) }, select: { customerNumber: true } });
    if (clash) return { ok: false, message: "Kürzel bereits vergeben", fieldErrors: { shortCode: [`Bereits vergeben an ${clash.customerNumber}`] } };
  } else {
    // Kürzel automatisch vorschlagen (für eigene Nummernvorlagen mit {CUSTOMER})
    const taken = (await db.customer.findMany({ where: { shortCode: { not: null }, ...(id ? { id: { not: id } } : {}) }, select: { shortCode: true } })).map((c) => c.shortCode!);
    data.shortCode = deriveShortCode(data.companyName ?? data.contactName ?? "Kunde", taken);
  }

  await enableEnglishOnUse(data.language);
  if (id) {
    await db.customer.update({ where: { id }, data });
    refresh();
    return { ok: true, message: "Kunde aktualisiert", data: { id } };
  }

  const created = await db.$transaction(async (tx) => {
    const customerNumber = await nextCustomerNumber(tx);
    return tx.customer.create({ data: { ...data, customerNumber } });
  });
  refresh();
  return { ok: true, message: `Kunde ${created.customerNumber} angelegt`, data: { id: created.id } };
}

/**
 * Kunden werden nicht gelöscht, sondern archiviert: Rechnungen verweisen auf sie
 * und müssen 10 Jahre nachvollziehbar bleiben (GoBD / § 147 AO).
 */
export async function setCustomerArchived(id: string, archived: boolean): Promise<ActionResult> {
  await db.customer.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
  refresh();
  return { ok: true, message: archived ? "Kunde archiviert" : "Kunde wiederhergestellt" };
}
