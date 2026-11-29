import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { writeArchiveFile } from "@/lib/server/document-archive";
import { generateXRechnung } from "@/lib/xrechnung";
import { checkXRechnung, hasBlockingErrors } from "@/lib/xrechnung-check";
import { PdfDocument } from "@/features/templates/pdf-document";
import { withEmbeddedLogo } from "@/lib/server/logo-storage";
import { draftToXRechnungInput } from "./mappers";
import { documentExtra, loadRenderable } from "./render";

/**
 * Archiviert PDF (und bei Rechnungen/Stornos die XRechnung) eines festgeschriebenen Dokuments –
 * genau so, wie es versendet wurde. Läuft einmalig; die Datenbank-Trigger verhindern ein Überschreiben.
 */
export async function archiveDocument(id: string) {
  const r = await loadRenderable(id);
  if (!r || !r.doc.number || !r.doc.finalizedAt) return null;
  if (r.doc.archive.pdfSha256) return { pdf: true, xml: !!r.doc.archive.xmlSha256 };

  const year = new Date(r.doc.draft.issueDate).getFullYear();
  const title = `${r.model.title} ${r.model.number}`;
  const pdfBuffer = await renderToBuffer(<PdfDocument template={await withEmbeddedLogo(r.template)} model={r.model} title={title} />);
  const pdf = await writeArchiveFile(year, r.doc.number, "pdf", new Uint8Array(pdfBuffer));

  let xml: { rel: string; sha256: string } | null = null;
  if (r.doc.type !== "QUOTE") {
    const input = draftToXRechnungInput(r.doc.draft, r.doc.number, r.company, r.doc.snapshot, documentExtra(r.doc));
    // XML nur archivieren, wenn sie formal gültig ist – sonst bleibt der Export bis zur Klärung gesperrt
    if (!hasBlockingErrors(checkXRechnung(input))) xml = await writeArchiveFile(year, `${r.doc.number}_xrechnung`, "xml", generateXRechnung(input));
  }

  await db.document.update({
    where: { id },
    data: {
      archivedAt: new Date(),
      archivedPdfPath: pdf.rel,
      archivedPdfSha256: pdf.sha256,
      ...(xml ? { archivedXmlPath: xml.rel, archivedXmlSha256: xml.sha256 } : {}),
    },
  });
  return { pdf: true, xml: !!xml };
}
