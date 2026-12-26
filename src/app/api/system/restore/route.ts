import { cookies } from "next/headers";
import { connection, type NextRequest } from "next/server";
import { authMode, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { DEMO_BLOCKED_MESSAGE } from "@/lib/demo";
import { RestoreError } from "@/features/system/restore/database";
import { MAX_CHUNK, receiveChunk } from "@/features/system/restore/restore";

/**
 * Nimmt eine Sicherung zum Zurückspielen in Stücken entgegen (`?id=…&offset=…&total=…`, Rohdaten im Body).
 * Nur für die angemeldete Sitzung: Der Backup-Schlüssel darf lesen, nie zurückspielen.
 * Der Proxy prüft die Anmeldung schon, hier ein zweites Mal wie beim Herunterladen.
 */
export async function POST(req: NextRequest) {
  await connection();
  if (authMode() === "demo") return Response.json({ error: DEMO_BLOCKED_MESSAGE }, { status: 403 });
  const allowed = authMode() === "off-dev" || (authMode() === "on" && (await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value)));
  if (!allowed) return Response.json({ error: "Du bist nicht mehr angemeldet. Melde dich neu an und versuch es noch einmal." }, { status: 401 });
  // Dieser Inhaltstyp geht nicht aus fremden Formularen
  if (req.headers.get("content-type") !== "application/octet-stream") return Response.json({ error: "Falscher Inhaltstyp" }, { status: 415 });
  const q = req.nextUrl.searchParams;
  const data = new Uint8Array(await req.arrayBuffer());
  if (!data.length || data.length > MAX_CHUNK) return Response.json({ error: "Die Übertragung ist fehlerhaft. Versuch es noch einmal." }, { status: 413 });
  try {
    await receiveChunk(q.get("id") ?? "", Number(q.get("offset")), Number(q.get("total")), data);
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof RestoreError) return Response.json({ error: e.message }, { status: 409 });
    console.error("Sicherung hochladen", e);
    return Response.json({ error: "Das Hochladen hat nicht geklappt. An deinen Daten hat sich nichts geändert." }, { status: 500 });
  }
}
