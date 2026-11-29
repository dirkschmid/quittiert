import { connection, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { DUNNING_LEVELS, type DunningLevel } from "@/lib/dunning";
import { IntegrityError, readArchiveFile } from "@/lib/server/document-archive";
import { safeFileName } from "@/features/documents/render";

/** Archivierte Zahlungserinnerung / Mahnung als PDF (Integrität per SHA-256 geprüft). */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string; noticeId: string }> }) {
  await connection();
  const { id, noticeId } = await ctx.params;
  const n = await db.dunningNotice.findFirst({ where: { id: noticeId, documentId: id }, include: { document: { select: { number: true } } } });
  if (!n?.archivedPdfPath || !n.archivedPdfSha256) return new Response("Mahnung nicht gefunden", { status: 404 });
  try {
    const data = await readArchiveFile(n.archivedPdfPath, n.archivedPdfSha256);
    const name = safeFileName(`${n.document.number}_${DUNNING_LEVELS[n.level as DunningLevel].short}.pdf`);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${req.nextUrl.searchParams.has("inline") ? "inline" : "attachment"}; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof IntegrityError) return new Response("Integritätsprüfung fehlgeschlagen – die archivierte Mahnung wurde verändert.", { status: 500 });
    throw e;
  }
}
