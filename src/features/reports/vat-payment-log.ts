import "server-only";
import { toDateInput } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { logChange, type Channel } from "@/lib/server/change-log";

const PURPOSE_LABEL = { ANNUAL: "Jahreserklärung", SPECIAL: "Sondervorauszahlung", OTHER: "ohne Zeitraum" } as const;

type Row = { kind: string; amount: { toString(): string } | number; paidAt: Date; periodKey: string | null; purpose: string | null; assignedYear: number | null };
/** Kurzbeschreibung für das Änderungsprotokoll: „Zahlung 421,50 € am 2026-05-10, Zeitraum 2026-04“ */
export function describeVatPayment(v: Row) {
  const what = v.kind === "PAYMENT" ? "Zahlung" : "Erstattung";
  const scope = v.periodKey ? `Zeitraum ${v.periodKey}` : PURPOSE_LABEL[(v.purpose ?? "OTHER") as keyof typeof PURPOSE_LABEL];
  return `${what} ${formatCurrency(Number(v.amount.toString()))} am ${toDateInput(v.paidAt)}, ${scope}${v.assignedYear ? `, zählt für ${v.assignedYear}` : ""}`;
}

/** Protokolleintrag (GoBD): USt-Zahlungen verändern die EÜR wie ein Beleg */
export async function logVatPayment(tx: Parameters<typeof logChange>[0], id: string, action: "create" | "delete", v: Row, channel: Channel) {
  const text = describeVatPayment(v);
  await logChange(tx, {
    entity: "vat-payment",
    entityId: id,
    refId: id,
    action,
    channel,
    changes: [{ field: "vatPayment", label: action === "create" ? "USt-Zahlung erfasst" : "USt-Zahlung entfernt", from: action === "delete" ? text : null, to: action === "create" ? text : null }],
  });
}

