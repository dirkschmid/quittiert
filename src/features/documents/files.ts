import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { db } from "@/lib/db";
import { IntegrityError, readArchiveFile, writeArchiveFile } from "@/lib/server/document-archive";
import { withEmbeddedLogo } from "@/lib/server/logo-storage";
import { generateXRechnung } from "@/lib/xrechnung";
import { checkXRechnung, hasBlockingErrors } from "@/lib/xrechnung-check";
import { validateXRechnungXml, type ValidationReport } from "@/lib/xrechnung-validator";
import { getCompanySettings } from "@/features/settings/queries";
import { PdfDocument } from "@/features/templates/pdf-document";
import { archiveDocument } from "./archive";
import { draftToXRechnungInput } from "./mappers";
import { getDocument } from "./queries";
import { documentExtra, loadRenderable, safeFileName } from "./render";

/**
 * Versandfassungen eines Dokuments (PDF, XRechnung) – gemeinsam genutzt von den Einzel-Downloads
 * und dem Versand-Paket. Festgeschriebene Dokumente kommen ausschließlich aus dem Archiv.
 */

export type FileResult = { ok: true; data: Uint8Array; fileName: string; sha256?: string } | { ok: false; status: number; error: string; failed?: string[] };

export async function loadDocumentPdf(id: string): Promise<FileResult> {
  const select = { number: true, finalizedAt: true, archivedPdfPath: true, archivedPdfSha256: true } as const;
  let doc = await db.document.findUnique({ where: { id }, select });
  if (!doc) return { ok: false, status: 404, error: "Dokument nicht gefunden" };
  // Altbestand ohne Archiv: einmalig nachholen
  if (doc.finalizedAt && !doc.archivedPdfPath) {
    await archiveDocument(id);
    doc = await db.document.findUnique({ where: { id }, select });
  }
  if (doc?.finalizedAt && doc.archivedPdfPath && doc.archivedPdfSha256) {
    try {
      const data = await readArchiveFile(doc.archivedPdfPath, doc.archivedPdfSha256);
      return { ok: true, data: new Uint8Array(data), fileName: `${safeFileName(doc.number ?? "Dokument")}.pdf`, sha256: doc.archivedPdfSha256 };
    } catch (e) {
      if (e instanceof IntegrityError) {
        console.error(e.message, { expected: e.expected, actual: e.actual });
        return { ok: false, status: 500, error: "Integritätsprüfung fehlgeschlagen – die archivierte Datei wurde verändert." };
      }
      throw e;
    }
  }
  const r = await loadRenderable(id);
  if (!r) return { ok: false, status: 404, error: "Dokument nicht gefunden" };
  const buffer = await renderToBuffer(createElement(PdfDocument, { template: await withEmbeddedLogo(r.template), model: r.model, title: `${r.model.title} ${r.model.number}` }) as Parameters<typeof renderToBuffer>[0]);
  return { ok: true, data: new Uint8Array(buffer), fileName: safeFileName(`${r.model.title}-Entwurf.pdf`) };
}

/**
 * XRechnung (UBL). Ausgeliefert wird die archivierte Fassung; fehlt sie (z. B. weil der Check beim
 * Festschreiben nicht bestanden war), wird sie einmalig erzeugt und archiviert.
 * `archive: false` erzeugt nur, ohne zu speichern (für die Vorschau-Prüfung).
 */
export async function loadDocumentXml(id: string, opts: { archive?: boolean } = {}): Promise<FileResult> {
  const doc = await getDocument(id);
  if (!doc || doc.type === "QUOTE") return { ok: false, status: 404, error: "Rechnung nicht gefunden" };
  if (!doc.number || !doc.finalizedAt) return { ok: false, status: 409, error: "Rechnung zuerst festschreiben – die XRechnung braucht eine Rechnungsnummer." };
  const fileName = `${safeFileName(doc.number)}.xml`;

  const row = await db.document.findUnique({ where: { id }, select: { archivedXmlPath: true, archivedXmlSha256: true, issueDate: true } });
  if (row?.archivedXmlPath && row.archivedXmlSha256) {
    try {
      return { ok: true, data: new Uint8Array(await readArchiveFile(row.archivedXmlPath, row.archivedXmlSha256)), fileName, sha256: row.archivedXmlSha256 };
    } catch (e) {
      if (e instanceof IntegrityError) return { ok: false, status: 500, error: "Integritätsprüfung fehlgeschlagen – die archivierte XRechnung wurde verändert." };
      throw e;
    }
  }

  const company = await getCompanySettings();
  const input = draftToXRechnungInput(doc.draft, doc.number, company, doc.snapshot, documentExtra(doc));
  const checks = checkXRechnung(input);
  if (hasBlockingErrors(checks))
    return { ok: false, status: 422, error: "XRechnung-Check nicht bestanden", failed: checks.filter((c) => !c.ok && c.level === "error").map((c) => `${c.label} (${c.ref})`) };
  const xml = generateXRechnung(input);
  if (opts.archive === false) return { ok: true, data: new TextEncoder().encode(xml), fileName };
  const archived = await writeArchiveFile(row!.issueDate.getFullYear(), `${doc.number}_xrechnung`, "xml", xml);
  await db.document.update({ where: { id }, data: { archivedXmlPath: archived.rel, archivedXmlSha256: archived.sha256, archivedAt: new Date() } });
  return { ok: true, data: new TextEncoder().encode(xml), fileName, sha256: archived.sha256 };
}

/** Strukturprüfung der XML, die der Kunde bekommt (oder bekäme). Schreibt nichts ins Archiv. */
export async function validateDocumentXml(id: string, smallBusiness: boolean): Promise<(ValidationReport & { source: "archive" | "generated" }) | { blocked: string[] } | null> {
  const r = await loadDocumentXml(id, { archive: false });
  if (!r.ok) return r.failed ? { blocked: r.failed } : null;
  const report = validateXRechnungXml(new TextDecoder().decode(r.data), { smallBusiness });
  return { ...report, source: r.sha256 ? "archive" : "generated" };
}
