import { connection, type NextRequest } from "next/server";
import { globalSearch } from "@/features/search/queries";
import { normalizeQuery, type SearchResponse } from "@/lib/search";

/** GET /api/search?q=… – globale Suche für die Befehlspalette (⌘K). */
export async function GET(req: NextRequest) {
  await connection();
  const q = normalizeQuery(req.nextUrl.searchParams.get("q"));
  const empty: SearchResponse = { query: q, documents: [], contacts: [], receipts: [] };
  if (!q) return Response.json(empty, { headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json(await globalSearch(q), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Suche fehlgeschlagen", e);
    return Response.json({ ...empty, error: "Suche fehlgeschlagen" }, { status: 500 });
  }
}
