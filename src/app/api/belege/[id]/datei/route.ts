import { connection, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { readReceiptFile } from "@/lib/server/receipt-storage";

/** Liefert die Original-Belegdatei aus (inline, nicht cachebar, kein MIME-Sniffing). */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/belege/[id]/datei">) {
  await connection();
  const { id } = await ctx.params;
  const r = await db.receipt.findUnique({ where: { id }, select: { filePath: true, mimeType: true, fileName: true } });
  if (!r?.filePath) return new Response("Datei nicht gefunden", { status: 404 });
  const data = await readReceiptFile(r.filePath).catch(() => null);
  if (!data) return new Response("Datei nicht gefunden", { status: 404 });
  const disposition = req.nextUrl.searchParams.has("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": r.mimeType,
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(r.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
