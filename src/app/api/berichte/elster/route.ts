import { connection, type NextRequest } from "next/server";
import { buildUstvaFile } from "@/features/reports/elster";

/** /api/berichte/elster?jahr=2026&zeitraum=M10|Q3 → Voranmeldung als XML für den Import in Mein ELSTER */
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const year = Number(q.get("jahr")) || new Date().getFullYear();
  const file = await buildUstvaFile(year, q.get("zeitraum") ?? "");
  if (!file.ok) return new Response(file.message, { status: 422, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": "application/xml; charset=ISO-8859-15",
      "Content-Disposition": `attachment; filename="${file.fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
