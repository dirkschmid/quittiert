import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { isOverdue } from "@/features/documents/status";
import type { DocumentStatusValue } from "@/features/documents/types";
import type { NavCounts } from "./badges";

/**
 * Zähler für das Menü: überfällige Rechnungen, Belege zu prüfen, ungeklärte Bankumsätze.
 * Pro Anfrage nur einmal berechnet (Sidebar und Tab-Leiste teilen sich das Ergebnis).
 */
export const getNavCounts = cache(async (): Promise<NavCounts> => {
  const now = new Date();
  const [open, inbox, bank] = await Promise.all([
    db.document.findMany({
      where: {
        type: "INVOICE",
        status: { in: ["OPEN", "PARTIALLY_PAID", "OVERDUE"] },
      },
      select: { status: true, dueDate: true },
    }),
    db.receipt.count({ where: { status: "INBOX" } }),
    db.bankTransaction.count({ where: { status: "UNMATCHED" } }),
  ]);
  const overdue = open.filter((d) => isOverdue("INVOICE", d.status as DocumentStatusValue, d.dueDate, now)).length;
  return { overdue, inbox, bank };
});
