"use server";

import { renderToBuffer } from "@react-pdf/renderer";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { fromDateInput, toDateInput } from "@/lib/dates";
import { deleteReceiptFile, sha256, storeReceiptFile } from "@/lib/server/receipt-storage";
import { logChange } from "@/lib/server/change-log";
import { getCompanySettings } from "@/features/settings/queries";
import { MILEAGE_ACCOUNT, mileageReceiptNumber, mileageSequenceKey, mileageTotal, tripSchema, type TripInput } from "./calc";
import { MileagePdf } from "./mileage-pdf";

const LOCKED = "Für diese Fahrt gibt es schon einen Eigenbeleg. Sie ist festgeschrieben und lässt sich nicht mehr ändern.";

/** Fahrt anlegen oder ändern. Betrag = Kilometer × Satz, auf Cent gerundet. Nur solange es keinen Eigenbeleg gibt. */
export async function saveTrip(id: string | null, input: TripInput): Promise<ActionResult> {
  const parsed = tripSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const d = parsed.data;
  const data = {
    date: fromDateInput(d.date)!,
    startLocation: d.startLocation,
    endLocation: d.endLocation,
    purpose: d.purpose,
    kilometers: d.kilometers,
    ratePerKm: d.ratePerKm,
    totalAmount: mileageTotal(d.kilometers, d.ratePerKm),
  };
  if (id) {
    const existing = await db.mileageTrip.findUnique({ where: { id }, select: { receiptId: true } });
    if (!existing) return { ok: false, message: "Fahrt nicht gefunden" };
    if (existing.receiptId) return { ok: false, message: LOCKED };
    await db.mileageTrip.update({ where: { id }, data });
  } else {
    await db.mileageTrip.create({ data });
  }
  refresh();
  return { ok: true, message: id ? "Fahrt aktualisiert" : "Fahrt erfasst" };
}

/** Löschen nur ohne Eigenbeleg; mit Eigenbeleg verhindert es zusätzlich ein Datenbank-Trigger. */
export async function deleteTrip(id: string): Promise<ActionResult> {
  const t = await db.mileageTrip.findUnique({ where: { id }, select: { receiptId: true } });
  if (!t) return { ok: false, message: "Fahrt nicht gefunden" };
  if (t.receiptId) return { ok: false, message: LOCKED };
  await db.mileageTrip.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Fahrt gelöscht" };
}

/**
 * Erzeugt den Eigenbeleg als PDF, legt ihn unverändert im Beleg-Archiv ab (SHA-256) und verbucht ihn als
 * Betriebsausgabe (SKR03 4673, ohne Vorsteuer, Aufwand am Tag der Fahrt).
 *
 * Das PDF entsteht vor der Transaktion mit der nächsten freien Nummer, damit die SQLite-Schreibsperre nur
 * Millisekunden hält. Die Transaktion vergibt die Nummer nur, wenn sie noch frei ist (optimistisch), legt den
 * Beleg an und verknüpft die Fahrt. Hat inzwischen jemand anderes die Nummer bekommen, entsteht das PDF neu.
 * Scheitert etwas, gibt es weder eine Lücke in der Nummernfolge noch einen halben Beleg oder eine verwaiste Datei.
 */
async function createReceiptFor(id: string, createdAt: Date) {
  const company = await getCompanySettings();
  const trip = await db.mileageTrip.findUnique({ where: { id } });
  if (!trip) throw new UserError("Fahrt nicht gefunden");
  if (trip.receiptId) throw new UserError("Für diese Fahrt gibt es schon einen Eigenbeleg.");
  const year = trip.date.getFullYear();
  const key = mileageSequenceKey(year);
  const t = {
    date: toDateInput(trip.date),
    startLocation: trip.startLocation,
    endLocation: trip.endLocation,
    purpose: trip.purpose,
    kilometers: trip.kilometers.toNumber(),
    ratePerKm: trip.ratePerKm.toNumber(),
    totalAmount: trip.totalAmount.toNumber(),
  };
  const issuer = {
    name: company?.companyName || "Mein Unternehmen",
    owner: company?.ownerName ?? null,
    street: company?.street ?? "",
    zip: company?.zip ?? "",
    city: company?.city ?? "",
    taxId: company?.taxNumber ?? null,
  };

  // Zähler des Jahres anlegen, falls es ihn noch nicht gibt (ändert einen vorhandenen nicht)
  await db.numberSequence.upsert({ where: { key }, update: {}, create: { key, lastNumber: 0 } });

  for (let attempt = 0; attempt < 3; attempt++) {
    const last = (await db.numberSequence.findUniqueOrThrow({ where: { key } })).lastNumber;
    const number = mileageReceiptNumber(year, last + 1);
    const pdf = new Uint8Array(await renderToBuffer(<MileagePdf number={number} createdAt={createdAt.toISOString()} issuer={issuer} trip={t} />));
    const storedPath = await storeReceiptFile(pdf, "application/pdf");
    try {
      const result = await db.$transaction(async (tx) => {
        // Nummer nur vergeben, wenn sie seit dem Rendern frei geblieben ist
        const claimed = await tx.numberSequence.updateMany({ where: { key, lastNumber: last }, data: { lastNumber: last + 1 } });
        if (claimed.count !== 1) return null;
        const fresh = await tx.mileageTrip.findUnique({ where: { id }, select: { receiptId: true } });
        if (!fresh) throw new UserError("Fahrt nicht gefunden");
        if (fresh.receiptId) throw new UserError("Für diese Fahrt gibt es schon einen Eigenbeleg.");
        const receipt = await tx.receipt.create({
          data: {
            status: "BOOKED",
            bookedAt: createdAt,
            supplierName: "Eigenbeleg Fahrtkosten",
            receiptNumber: number,
            receiptDate: trip.date,
            description: `${t.startLocation} → ${t.endLocation}: ${t.purpose} (${t.kilometers.toLocaleString("de-DE")} km)`,
            netAmount: t.totalAmount,
            taxAmount: 0,
            grossAmount: t.totalAmount,
            taxRate: 0,
            skr03Account: MILEAGE_ACCOUNT.code,
            skr03Label: MILEAGE_ACCOUNT.label,
            paidAt: trip.date,
            fileName: `Eigenbeleg-${number}.pdf`,
            filePath: storedPath,
            mimeType: "application/pdf",
            fileSize: pdf.byteLength,
            fileSha256: sha256(pdf),
          },
        });
        await tx.mileageTrip.update({ where: { id }, data: { receiptId: receipt.id } });
        await logChange(tx, {
          entity: "receipt",
          entityId: receipt.id,
          refId: receipt.id,
          action: "book",
          channel: "Fahrten",
          changes: [
            { field: "receiptNumber", label: "Belegnummer", from: null, to: number },
            { field: "receiptDate", label: "Belegdatum", from: null, to: t.date },
            { field: "grossAmount", label: "Brutto", from: null, to: t.totalAmount.toFixed(2) },
          ],
        });
        return { number, receiptId: receipt.id };
      });
      if (result) return result;
      await deleteReceiptFile(storedPath); // Nummer war vergeben: neu rendern
    } catch (e) {
      await deleteReceiptFile(storedPath);
      throw e;
    }
  }
  throw new Error("Eigenbeleg: keine freie Nummer nach 3 Versuchen");
}

class UserError extends Error {}

export async function createMileageReceipt(id: string): Promise<ActionResult<{ receiptId: string }>> {
  try {
    const r = await createReceiptFor(id, new Date());
    refresh();
    return { ok: true, message: `Eigenbeleg ${r.number} erstellt und verbucht`, data: { receiptId: r.receiptId } };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, message: e.message };
    console.error("Eigenbeleg fehlgeschlagen", e);
    return { ok: false, message: "Der Eigenbeleg ließ sich nicht erstellen. Versuch es bitte noch einmal." };
  }
}

/** Alle Fahrten ohne Eigenbeleg auf einmal, älteste zuerst (damit die Nummern der Reihenfolge der Fahrten folgen). */
export async function createAllMileageReceipts(): Promise<ActionResult> {
  const open = await db.mileageTrip.findMany({ where: { receiptId: null }, orderBy: [{ date: "asc" }, { createdAt: "asc" }], select: { id: true } });
  if (!open.length) return { ok: false, message: "Alle Fahrten haben schon einen Eigenbeleg." };
  let done = 0;
  try {
    for (const t of open) {
      await createReceiptFor(t.id, new Date());
      done++;
    }
  } catch (e) {
    console.error("Eigenbelege fehlgeschlagen", e);
    return { ok: false, message: `${done} von ${open.length} Eigenbelegen erstellt, dann trat ein Fehler auf. Versuch es bitte noch einmal.` };
  } finally {
    refresh();
  }
  return { ok: true, message: done === 1 ? "Eigenbeleg erstellt und verbucht" : `${done} Eigenbelege erstellt und verbucht` };
}
