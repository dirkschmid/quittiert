import { cookies } from "next/headers";
import { connection, type NextRequest } from "next/server";
import { isValidBackupToken } from "@/lib/auth/backup-token";
import { authMode, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { createBackup } from "@/features/system/backup";
import { recordBackup } from "@/features/system/backup-status";

/**
 * Vollständige Datensicherung (Datenbank, Uploads, Archiv) als ZIP.
 * Zugriff: angemeldete Sitzung oder Backup-Schlüssel (`Authorization: Bearer …`, für den nächtlichen Abruf).
 * Der Proxy prüft das schon; hier ein zweites Mal, falls die Route je anders erreichbar wäre.
 */
export async function GET(req: NextRequest) {
  await connection();
  const allowed =
    authMode() === "off-dev" ||
    authMode() === "demo" ||
    isValidBackupToken(req.headers.get("authorization")) ||
    (authMode() === "on" && (await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value)));
  if (!allowed) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });

  const b = await createBackup();
  // Zeitpunkt merken, damit die App warnen kann, wenn die Sicherung ausbleibt. Ein Fehler hier darf die Sicherung nie verhindern.
  await recordBackup(isValidBackupToken(req.headers.get("authorization")) ? "pull" : "download").catch((e) => console.error("Backup-Zeitpunkt nicht gespeichert", e));
  return new Response(b.stream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${b.fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
