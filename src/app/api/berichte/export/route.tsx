import { renderToBuffer } from "@react-pdf/renderer";
import { connection, type NextRequest } from "next/server";
import { euerNote } from "@/lib/reports";
import { exportRows, toCsv } from "@/features/reports/export";
import { loadReports } from "@/features/reports/queries";
import { ReportPdf } from "@/features/reports/report-pdf";

/** /api/berichte/export?bericht=euer|ustva&jahr=2026&zeitraum=J|Q1|M03&format=pdf|csv */
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const report = q.get("bericht") === "euer" ? "euer" : "ustva";
  const year = Number(q.get("jahr")) || new Date().getFullYear();
  const data = await loadReports(year, q.get("zeitraum") ?? "J");
  const { title, rows } = exportRows(data, report);
  const base = `${report === "euer" ? "EUER" : data.profile.smallBusiness ? "Umsatzgrenzen" : "UStVA"}_${data.period.key}`;

  if (q.get("format") === "csv") {
    return new Response(toCsv(title, rows, data.companyName), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${base}.csv"`, "Cache-Control": "no-store" },
    });
  }

  const notes =
    report === "euer"
      ? [
          "Zufluss-/Abflussprinzip (§ 11 EStG): Einnahmen nach Zahlungseingang, Ausgaben nach Zahlungsdatum der Belege.",
          data.profile.smallBusiness ? "Kleinunternehmer (§ 19 UStG): Ausgaben brutto, kein Vorsteuerabzug." : "Regelbesteuerung: Ausgaben netto, Vorsteuer als eigene Zeile.",
          euerNote(data.profile, Number(data.period.from.slice(0, 4))),
        ]
      : data.profile.smallBusiness
        ? ["Gemessen an den vereinnahmten Entgelten (netto) nach § 19 Abs. 1 UStG in der Fassung ab 2025."]
        : ["Bemessungsgrundlagen in vollen Euro abgerundet, Steuer aus der abgerundeten Grundlage. Vorsteuer nach Belegdatum (§ 15 UStG)."];
  const pdf = await renderToBuffer(<ReportPdf title={title} company={data.companyName} rows={rows} notes={notes} />);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${base}.pdf"`, "Cache-Control": "no-store" },
  });
}
