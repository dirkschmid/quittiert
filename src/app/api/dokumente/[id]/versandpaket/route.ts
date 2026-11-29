import { connection, type NextRequest } from "next/server";
import { loadDocumentPdf, loadDocumentXml } from "@/features/documents/files";
import { db } from "@/lib/db";
import { createZip } from "@/lib/zip";

/**
 * Versand-Paket für den manuellen E-Mail-Versand (z. B. Proton Mail):
 * ZIP mit `<Nummer>.pdf` und – bei Rechnungen – `<Nummer>.xml` (XRechnung). Beides aus dem Archiv.
 * Ist die XRechnung (noch) nicht erzeugbar, enthält das Paket nur das PDF; der Header sagt es.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  const doc = await db.document.findUnique({ where: { id }, select: { number: true, type: true, finalizedAt: true } });
  if (!doc) return Response.json({ error: "Dokument nicht gefunden" }, { status: 404 });
  if (!doc.finalizedAt || !doc.number) return Response.json({ error: "Erst festschreiben – das Paket enthält die endgültige Fassung mit Nummer." }, { status: 409 });

  const pdf = await loadDocumentPdf(id);
  if (!pdf.ok) return Response.json({ error: pdf.error }, { status: pdf.status });
  const xml = doc.type === "QUOTE" ? null : await loadDocumentXml(id);

  const files = [{ name: pdf.fileName, data: pdf.data }];
  if (xml?.ok) files.push({ name: xml.fileName, data: xml.data });
  const zip = createZip(files);
  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${pdf.fileName.replace(/\.pdf$/, "")}.zip"`,
      "Cache-Control": "no-store",
      "X-Package-Contents": files.map((f) => f.name).join(", "),
    },
  });
}
