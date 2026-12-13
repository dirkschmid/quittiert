import { connection, type NextRequest } from "next/server";
import { buildDatevCsv, encodeDatev } from "@/lib/datev";
import { fromDateInput } from "@/lib/dates";
import { invoiceBookings, receiptBookings } from "@/features/export/datev-export";
import { getCompanySettings } from "@/features/settings/queries";
import { createFiling, fileExpenses, fileIncome } from "@/features/reports/ablage";
import { checksumEntry } from "@/lib/checksums";
import { createZip } from "@/lib/zip";

/**
 * GET /api/export/datev?art=rechnungen|belege&von=YYYY-MM-DD&bis=YYYY-MM-DD[&dateien=1]
 * Mit `dateien=1` ein ZIP: Buchungsstapel und die Rechnungen bzw. Belege im Aufbau der Ablage (`ablage.ts`),
 * Dateinamen mit derselben Nummer wie im Belegfeld 1, dazu Übersicht.csv und Prüfsummen.
 */
export async function GET(req: NextRequest) {
  await connection();
  const sp = req.nextUrl.searchParams;
  const art = sp.get("art");
  const von = sp.get("von") ?? "";
  const bis = sp.get("bis") ?? "";
  const from = fromDateInput(von);
  const toDay = fromDateInput(bis);
  if ((art !== "rechnungen" && art !== "belege") || !from || !toDay)
    return Response.json({ error: "Parameter art, von und bis erforderlich" }, { status: 400 });
  if (von.slice(0, 4) !== bis.slice(0, 4) || from > toDay)
    return Response.json({ error: "Zeitraum muss innerhalb eines Wirtschaftsjahres liegen" }, { status: 400 });

  from.setHours(0, 0, 0, 0);
  const to = new Date(toDay);
  to.setHours(23, 59, 59, 999);

  const company = await getCompanySettings();
  const bookings = art === "rechnungen" ? await invoiceBookings(from, to) : await receiptBookings(from, to);
  const months = von.slice(5, 7) === bis.slice(5, 7) ? von.slice(5, 7) : `${von.slice(5, 7)}-${bis.slice(5, 7)}`;
  const label = `${art === "rechnungen" ? "Ausgangsrechnungen" : "Eingangsbelege"} ${months}/${von.slice(0, 4)}`;
  const csv = buildDatevCsv(
    { consultantNumber: company?.datevConsultantNumber ?? 1001, clientNumber: company?.datevClientNumber ?? 1, from: von, to: bis, label },
    bookings,
  );
  const name = `EXTF_Buchungsstapel_${art === "rechnungen" ? "Rechnungen" : "Belege"}_${von}_${bis}.csv`;
  const data = new Uint8Array(encodeDatev(csv));

  if (sp.get("dateien") === "1") {
    const filing = createFiling();
    if (art === "rechnungen") await fileIncome(filing, { gte: from, lte: to });
    else await fileExpenses(filing, { gte: from, lte: to });
    const enc = new TextEncoder();
    const entries = [{ name, data }, ...filing.entries, { name: "Übersicht.csv", data: enc.encode(filing.overview()) }];
    if (filing.missing.length) entries.push({ name: "Nicht_enthalten.txt", data: enc.encode(filing.missing.join("\r\n") + "\r\n") });
    entries.push(checksumEntry(entries));
    const zipName = name.replace(/^EXTF_Buchungsstapel_/, "DATEV_").replace(/\.csv$/, ".zip");
    return new Response(new Uint8Array(createZip(entries)), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipName}"`,
        "Cache-Control": "no-store",
        "X-Booking-Count": String(bookings.length),
      },
    });
  }

  return new Response(data, {
    headers: {
      "Content-Type": "text/csv; charset=windows-1252",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
      "X-Booking-Count": String(bookings.length),
    },
  });
}
