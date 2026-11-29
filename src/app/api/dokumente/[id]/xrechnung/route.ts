import { connection, type NextRequest } from "next/server";
import { loadDocumentXml } from "@/features/documents/files";

/** XRechnung 3.0 (UBL 2.1) – Rechnungen (380) und Stornorechnungen (384), aus dem Archiv. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/dokumente/[id]/xrechnung">) {
  await connection();
  const { id } = await ctx.params;
  const r = await loadDocumentXml(id);
  if (!r.ok) return Response.json({ error: r.error, ...(r.failed ? { failed: r.failed } : {}) }, { status: r.status });
  return new Response(new Uint8Array(r.data), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${r.fileName}"`,
      "Cache-Control": "no-store",
      ...(r.sha256 ? { "X-Archive-SHA256": r.sha256 } : {}),
    },
  });
}
