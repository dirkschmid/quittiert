import { connection, type NextRequest } from "next/server";
import { importBankFile, layoutSchema } from "@/features/bank/import";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Kontoauszug importieren (CAMT.053, Bank-CSV, Bankprofil oder eigene Zuordnung). Felder: `file`, optional
 * `layout` (JSON aus „Spalten zuordnen“), `profileName` (Zuordnung als Bankprofil merken) und `replaceImportId`
 * (falsch gelesenen Import ersetzen). Unbekanntes CSV-Format → 422 mit `needsMapping`.
 */
export async function POST(req: NextRequest) {
  await connection();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Keine Datei übermittelt" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Datei ist größer als 5 MB" }, { status: 413 });

  const field = (k: string) => {
    const v = form?.get(k);
    return typeof v === "string" && v ? v : null;
  };
  let layout;
  const rawLayout = field("layout");
  if (rawLayout) {
    let json: unknown = null;
    try {
      json = JSON.parse(rawLayout);
    } catch {
      /* unten als ungültig gemeldet */
    }
    const parsed = layoutSchema.safeParse(json);
    if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Zuordnung unvollständig" }, { status: 400 });
    layout = parsed.data;
  }

  const r = await importBankFile(new Uint8Array(await file.arrayBuffer()), file.name, { layout, profileName: field("profileName"), replaceImportId: field("replaceImportId") });
  if (!r.ok) return Response.json({ error: r.error, needsMapping: r.needsMapping ?? false }, { status: r.status });
  // `ok` braucht die Oberfläche nicht, der Status sagt es; undefined fällt im JSON weg
  return Response.json({ ...r, ok: undefined });
}
