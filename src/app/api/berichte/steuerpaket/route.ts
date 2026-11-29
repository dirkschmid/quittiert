import { connection, type NextRequest } from "next/server";
import { buildTaxPackage } from "@/features/reports/tax-package";

/** /api/berichte/steuerpaket?jahr=2026&zeitraum=J|Q1…Q4|M01…M12 → ZIP mit Einnahmen, Ausgaben und Auswertung */
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const year = Number(q.get("jahr")) || new Date().getFullYear();
  const pkg = await buildTaxPackage(year, q.get("zeitraum") ?? "J");
  return new Response(new Uint8Array(pkg.zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(pkg.fileName)}`,
      "Cache-Control": "no-store",
      "X-Package-Counts": `${pkg.counts.invoices} Rechnungen, ${pkg.counts.receipts} Belege, ${pkg.counts.missing} fehlend`,
    },
  });
}
