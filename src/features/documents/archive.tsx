import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { writeArchiveFile } from "@/lib/server/document-archive";
import { generateXRechnung } from "@/lib/xrechnung";
import { generateFacturX } from "@/lib/zugferd";
import { embedFacturX } from "@/lib/zugferd-pdf";
import { checkXRechnung, hasBlockingErrors } from "@/lib/xrechnung-check";
import { PdfDocument } from "@/features/templates/pdf-document";
import { withEmbeddedLogo } from "@/lib/server/logo-storage";
import { draftToXRechnungInput } from "./mappers";
import { documentExtra, loadRenderable } from "./render";

/**
 * Archiviert PDF (und bei Rechnungen/Stornos die XRechnung, eingebettet als ZUGFeRD und als eigene Datei) eines festgeschriebenen Dokuments –
 * genau so, wie es versendet wurde. Läuft einmalig; die Datenbank-Trigger verhindern ein Überschreiben.
 */
export async function archiveDocument(id: string) {
  const r = await loadRenderable(id);
  if (!r || !r.doc.number || !r.doc.finalizedAt) return null;
  if (r.doc.archive.pdfSha256) return { pdf: true, xml: !!r.doc.archive.xmlSha256, zugferd: r.doc.archive.zugferd };

  const year = new Date(r.doc.draft.issueDate).getFullYear();
  const title = `${r.model.title} ${r.model.number}`;
  // Rechnungen und Stornos: E-Rechnung nur, wenn sie formal gültig ist – sonst bleibt der Export bis zur Klärung gesperrt
  const input = r.doc.type !== "QUOTE" ? draftToXRechnungInput(r.doc.draft, r.doc.number, r.company, r.doc.snapshot, documentExtra(r.doc)) : null;
  const einvoice = input && !hasBlockingErrors(checkXRechnung(input)) ? input : null;

  // Mit gültiger E-Rechnung wird die PDF selbst zur E-Rechnung: PDF/A-3 mit eingebetteter factur-x.xml (ZUGFeRD)
  let pdfBytes: Uint8Array = new Uint8Array(await renderToBuffer(<PdfDocument template={await withEmbeddedLogo(r.template)} model={r.model} title={title} pdfa={!!einvoice} />));
  let zugferd = false;
  if (einvoice) {
    try {
      pdfBytes = await embedFacturX(pdfBytes, generateFacturX(einvoice));
      zugferd = true;
    } catch (e) {
      // Ohne Anhang bleibt es eine normale PDF; die XRechnung liegt trotzdem bei
      console.error("ZUGFeRD konnte nicht eingebettet werden", e);
    }
  }
  const pdf = await writeArchiveFile(year, r.doc.number, "pdf", pdfBytes);
  const xml = einvoice ? await writeArchiveFile(year, `${r.doc.number}_xrechnung`, "xml", generateXRechnung(einvoice)) : null;

  await db.document.update({
    where: { id },
    data: {
      archivedAt: new Date(),
      archivedPdfPath: pdf.rel,
      archivedPdfSha256: pdf.sha256,
      archivedPdfZugferd: zugferd,
      ...(xml ? { archivedXmlPath: xml.rel, archivedXmlSha256: xml.sha256 } : {}),
    },
  });
  return { pdf: true, xml: !!xml, zugferd };
}
