import { connection, type NextRequest } from "next/server";
import { loadDocumentPdf } from "@/features/documents/files";

/**
 * Festgeschriebene Dokumente: ausschließlich die archivierte Versandfassung (Integrität per SHA-256 geprüft).
 * Entwürfe: Live-Rendering mit ENTWURF-Wasserzeichen.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/dokumente/[id]/pdf">) {
  await connection();
  const { id } = await ctx.params;
  const r = await loadDocumentPdf(id);
  if (!r.ok) return new Response(r.error, { status: r.status });
  const disposition = req.nextUrl.searchParams.has("inline") ? "inline" : "attachment";
  return new Response(new Uint8Array(r.data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${r.fileName}"`,
      "Cache-Control": "no-store",
      ...(r.sha256 ? { "X-Archive-SHA256": r.sha256 } : {}),
    },
  });
}
