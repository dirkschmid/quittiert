import { connection, type NextRequest } from "next/server";
import { openItemsCsv } from "@/lib/open-items";
import { loadOpenItems } from "@/features/reports/year-close";

/** /api/berichte/offene-posten?stichtag=2026-12-31 → CSV mit offenen Forderungen und unbezahlten Belegen zum Stichtag */
export async function GET(req: NextRequest) {
  await connection();
  const raw = req.nextUrl.searchParams.get("stichtag") ?? "";
  const cutoff = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) ? raw : `${new Date().getFullYear() - 1}-12-31`;
  const csv = openItemsCsv(await loadOpenItems(cutoff));
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="Offene-Posten_${cutoff}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
