import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { STORAGE_PATHS } from "@/lib/server/storage-root";

/**
 * Liefert hochgeladene Dateien aus storage/uploads aus: /api/files/logos/<datei>, /api/files/receipts/<jahr>/<monat>/<datei>.
 * Nur diese beiden Bereiche und nur bekannte Dateitypen. Datenbank, Archiv und Cache sind
 * von hier aus nicht erreichbar.
 */

const AREAS: Record<string, { root: string; cache: string }> = {
  // Dateiname = Inhalts-Hash → ändert sich nie
  logos: { root: STORAGE_PATHS.logos, cache: "private, max-age=31536000, immutable" },
  receipts: { root: STORAGE_PATHS.receipts, cache: "private, no-store" },
};

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".xml": "application/xml; charset=utf-8",
};

const notFound = () => new Response("Datei nicht gefunden", { status: 404 });

export async function GET(_req: Request, ctx: RouteContext<"/api/files/[...path]">) {
  await connection();
  const [areaName, ...rest] = (await ctx.params).path;
  const area = Object.hasOwn(AREAS, areaName) ? AREAS[areaName] : null;
  if (!area || rest.length === 0 || rest.some((s) => !s || s.startsWith(".") || s.includes("/") || s.includes("\\"))) return notFound();

  const abs = path.resolve(/* turbopackIgnore: true */ area.root, ...rest);
  if (!abs.startsWith(area.root + path.sep)) return notFound(); // kein Path Traversal
  const type = TYPES[path.extname(abs).toLowerCase()];
  if (!type) return notFound();
  const data = await readFile(abs).catch(() => null);
  if (!data) return notFound();

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(path.basename(abs))}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Cache-Control": area.cache,
    },
  });
}
