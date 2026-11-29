import "server-only";
import { db } from "@/lib/db";

export async function listServices({ includeArchived = false } = {}) {
  const rows = await db.serviceItem.findMany({
    where: includeArchived ? {} : { archivedAt: null },
    orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { category: { sort: "asc", nulls: "last" } }, { title: "asc" }],
    include: { _count: { select: { timeEntries: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    titleEn: r.titleEn,
    descriptionEn: r.descriptionEn,
    defaultRate: r.defaultRate.toNumber(),
    unit: r.unit,
    taxRate: r.taxRate.toNumber(),
    category: r.category,
    archived: !!r.archivedAt,
    usage: r._count.timeEntries,
  }));
}

export type ServiceRow = Awaited<ReturnType<typeof listServices>>[number];
