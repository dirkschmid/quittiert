import { connection, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { MAX_RECEIPT_BYTES, sha256, sniffMime, storeReceiptFile } from "@/lib/server/receipt-storage";

const tooLarge = () => Response.json({ error: "Datei ist größer als 15 MB" }, { status: 413 });

/** Upload eines Belegs (multipart/form-data: file, thumbnail?). Erkennt Duplikate per SHA-256. */
export async function POST(req: NextRequest) {
  await connection();
  // Vor dem Lesen: Sehr große Anfragen kommen abgeschnitten an (proxyClientMaxBodySize), die Datei wäre nicht mehr erkennbar
  if (Number(req.headers.get("content-length")) > MAX_RECEIPT_BYTES + 1024 * 1024) return tooLarge();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Keine Datei übermittelt" }, { status: 400 });
  if (file.size > MAX_RECEIPT_BYTES) return tooLarge();

  const buf = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(buf);
  if (!mime) return Response.json({ error: "Nur PDF, JPG, PNG, WebP oder E-Rechnungen (XRechnung/ZUGFeRD als XML) werden unterstützt" }, { status: 415 });

  const hash = sha256(buf);
  const duplicate = await db.receipt.findFirst({ where: { fileSha256: hash }, select: { id: true, supplierName: true } });
  if (duplicate) return Response.json({ id: duplicate.id, duplicate: true, supplierName: duplicate.supplierName });

  const thumb = form?.get("thumbnail");
  const thumbnailDataUrl = typeof thumb === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(thumb) && thumb.length < 300_000 ? thumb : null;

  const filePath = await storeReceiptFile(buf, mime);
  const receipt = await db.receipt.create({
    data: {
      status: "INBOX",
      fileName: file.name.replace(/[^\p{L}\p{N}._ -]+/gu, "_").slice(0, 120) || "beleg",
      filePath,
      mimeType: mime,
      fileSize: buf.byteLength,
      fileSha256: hash,
      thumbnailDataUrl,
    },
  });
  return Response.json({ id: receipt.id, duplicate: false }, { status: 201 });
}
