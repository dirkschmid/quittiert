import "server-only";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";

export async function listTrips() {
  const rows = await db.mileageTrip.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: { receipt: { select: { id: true, receiptNumber: true } } },
  });
  return rows.map((t) => ({
    id: t.id,
    date: toDateInput(t.date),
    purpose: t.purpose,
    startLocation: t.startLocation,
    endLocation: t.endLocation,
    kilometers: t.kilometers.toNumber(),
    ratePerKm: t.ratePerKm.toNumber(),
    totalAmount: t.totalAmount.toNumber(),
    receipt: t.receipt ? { id: t.receipt.id, number: t.receipt.receiptNumber } : null,
  }));
}

export type TripRow = Awaited<ReturnType<typeof listTrips>>[number];

/** Für die Belegansicht: Ist dieser Beleg der Eigenbeleg einer Fahrt? */
export async function tripForReceipt(receiptId: string) {
  const t = await db.mileageTrip.findUnique({ where: { receiptId } });
  if (!t) return null;
  return {
    date: toDateInput(t.date),
    purpose: t.purpose,
    startLocation: t.startLocation,
    endLocation: t.endLocation,
    kilometers: t.kilometers.toNumber(),
    ratePerKm: t.ratePerKm.toNumber(),
    totalAmount: t.totalAmount.toNumber(),
  };
}
