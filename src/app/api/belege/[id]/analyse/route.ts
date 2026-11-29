import { connection, type NextRequest } from "next/server";
import { analyseReceipt } from "@/features/receipts/analyse";

/** OCR / Textanalyse eines hochgeladenen Belegs. Optional: gerenderte Seite (PNG) für Scans/WebP. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/belege/[id]/analyse">) {
  await connection();
  const { id } = await ctx.params;
  const form = await req.formData().catch(() => null);
  const rendered = form?.get("image");
  const image = rendered instanceof File && rendered.size < 12 * 1024 * 1024 ? Buffer.from(await rendered.arrayBuffer()) : null;
  try {
    const result = await analyseReceipt(id, image);
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Analyse fehlgeschlagen" }, { status: 422 });
  }
}
