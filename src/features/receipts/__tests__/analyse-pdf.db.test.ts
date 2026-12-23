import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { analyseReceipt } from "../analyse";

/** Textebene oder OCR: welche Quelle die Analyse eines PDFs nimmt. Datei, Textebene und OCR sind ersetzt. */
const mocks = vi.hoisted(() => ({ pdfText: "", ocr: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("@/lib/server/ocr", () => ({ recognizeImage: mocks.ocr }));
vi.mock("@/lib/server/receipt-storage", async (orig) => ({ ...(await orig<typeof import("@/lib/server/receipt-storage")>()), readReceiptFile: async () => Buffer.from("") }));
vi.mock("@/lib/server/einvoice-extract", () => ({ extractEInvoice: async () => null }));
vi.mock("@/lib/pdf-text-core", async (orig) => ({ ...(await orig<typeof import("@/lib/pdf-text-core")>()), extractPdfTextFromBuffer: async () => ({ text: mocks.pdfText, pages: 1 }) }));

assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
let n = 0;
const image = Buffer.from("bild");

async function analyse(text: string, rendered: Buffer | null = image) {
  mocks.pdfText = text;
  const r = await db.receipt.create({ data: { status: "INBOX", fileName: "x.pdf", filePath: "x.pdf", mimeType: "application/pdf", fileSize: 1, fileSha256: `ana-${RUN}-${++n}` } });
  const res = await analyseReceipt(r.id, rendered);
  return { source: res.source, gross: (await db.receipt.findUniqueOrThrow({ where: { id: r.id } })).grossAmount?.toNumber() };
}

const SALAT = "4NUO @HM NI 7JSU Pa JRVWJNR VWU\nJHMRXR VRX JU/ JHMRXR VIFWX\n4NJ SP JRIJR 7JGbMUJR JUIJR SR IJU NS NHJV";

describe("Quelle der PDF-Analyse", () => {
  beforeEach(() => {
    mocks.ocr.mockReset();
    mocks.ocr.mockResolvedValue({ text: "Rechnung\nDatum 23.12.2026\nGesamtbetrag 14,24 €", confidence: 90 });
  });

  it("Buchstabensalat: OCR vom gerenderten Bild", async () => {
    expect(await analyse(SALAT)).toEqual({ source: "ocr", gross: 14.24 });
  });

  it("wenige bekannte Wörter, aber ein Betrag: Textebene, keine OCR", async () => {
    expect(await analyse("Online-Reise ICE\nBerlin Hbf - Hamburg Hbf 12.12.2026\nFlexpreis 1 Erwachsener BahnCard 50\nSumme 45,90 €")).toEqual({ source: "pdf-text", gross: 45.9 });
    expect(mocks.ocr).not.toHaveBeenCalled();
  });

  it("Buchstabensalat ohne Bild: Textebene wie bisher", async () => {
    expect((await analyse(SALAT, null)).source).toBe("pdf-text");
  });

  it("fremde Währung: Betrag bleibt leer statt als Euro zu gelten", async () => {
    expect((await analyse("Shop LLC\nInvoice\nDate of issue November 16, 2026\nTotal $17.85\nAmount due $17.85 USD")).gross).toBeUndefined();
  });
});
