import "server-only";
import { detectEInvoiceSyntax } from "@/lib/einvoice";

/** Übliche Namen der eingebetteten Rechnung in ZUGFeRD 1/2, Factur-X und XRechnung-Hybrid-PDFs. */
const PREFERRED = ["factur-x.xml", "zugferd-invoice.xml", "xrechnung.xml", "zugferd_invoice.xml", "zugferd-invoice.xml"];

export type ExtractedEInvoice = { xml: string; embedded: boolean; fileName: string | null };

/**
 * Holt die strukturierte Rechnung aus einer Datei:
 *  - XML-Datei → direkt
 *  - PDF → eingebettete Datei (PDF/A-3-Anhang) per pdf.js, wenn sie eine E-Rechnung ist
 */
export async function extractEInvoice(buf: Uint8Array, mime: string): Promise<ExtractedEInvoice | null> {
  if (mime === "application/xml") {
    const xml = new TextDecoder("utf-8").decode(buf);
    return detectEInvoiceSyntax(xml) ? { xml, embedded: false, fileName: null } : null;
  }
  if (mime !== "application/pdf") return null;

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true });
  try {
    const doc = await task.promise;
    // pdf.js liefert je nach Version ein Objekt oder eine Map; ab v6 kommt der Inhalt erst per getAttachmentContent(id)
    type Attachment = { filename: string; content?: Uint8Array };
    type Doc = typeof doc & { getAttachmentContent?: (id: string) => Promise<Uint8Array | null> };
    const raw = (await doc.getAttachments()) as Map<string, Attachment> | Record<string, Attachment> | null;
    const all = raw instanceof Map ? [...raw.entries()] : Object.entries(raw ?? {});
    const files = all.filter(([, a]) => a?.filename?.toLowerCase().endsWith(".xml"));
    files.sort(([, a], [, b]) => rank(a.filename) - rank(b.filename));
    for (const [id, f] of files) {
      const content = f.content ?? (await (doc as Doc).getAttachmentContent?.(id)) ?? null;
      if (!content?.length) continue;
      const xml = new TextDecoder("utf-8").decode(content);
      if (detectEInvoiceSyntax(xml)) return { xml, embedded: true, fileName: f.filename };
    }
    return null;
  } catch {
    return null; // beschädigtes PDF: normale Analyse übernimmt
  } finally {
    await task.destroy();
  }
}

const rank = (name: string) => {
  const i = PREFERRED.indexOf(name.toLowerCase());
  return i < 0 ? PREFERRED.length : i;
};
