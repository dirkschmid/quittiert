import "server-only";
import { db } from "@/lib/db";

export async function listCustomers() {
  const rows = await db.customer.findMany({
    orderBy: [{ archivedAt: "asc" }, { customerNumber: "desc" }],
    include: { _count: { select: { documents: true } } },
  });
  return rows.map(({ _count, ...c }) => ({ ...c, documentCount: _count.documents }));
}

export type CustomerRow = Awaited<ReturnType<typeof listCustomers>>[number];
