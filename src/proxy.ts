import { NextResponse, type NextRequest } from "next/server";
import { BACKUP_PATH, isValidBackupToken } from "@/lib/auth/backup-token";
import { clientIp } from "@/lib/auth/request-origin";

const CALENDAR_PATH = "/api/kalender/";
const MCP_PATH = "/api/mcp";
import { authMode, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

/**
 * Zugangsschutz für alle Seiten und /api/*. Nicht angemeldet: Seiten → /login, API → 401.
 * Ohne Passwort bleibt die App in der Entwicklung offen; im Produktivbetrieb führt dann alles zur Einrichtung.
 * Die eigentliche Prüfung des Passworts passiert in der Server-Action von /login.
 */
export async function proxy(req: NextRequest) {
  const mode = authMode();
  const { pathname, search } = req.nextUrl;
  // Einrichtung nur, solange es kein Passwort gibt; danach zur Startseite (bzw. zur Anmeldung)
  if (pathname === "/einrichtung") {
    if (mode !== "on" && mode !== "demo") return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (mode === "demo") {
    // Demo: ohne Anmeldung, aber ohne Zugang für KI-Assistenten (MCP)
    if (pathname === MCP_PATH || pathname.startsWith(`${MCP_PATH}/`)) return NextResponse.json({ error: "In der Demo nicht verfügbar" }, { status: 404 });
    return NextResponse.next();
  }
  if (mode === "off-dev") return NextResponse.next();
  // Kalender-Abo: Kalender-Apps können sich nicht anmelden; die Route prüft den geheimen Schlüssel im Pfad selbst
  if (pathname.startsWith(CALENDAR_PATH) && req.method === "GET") return NextResponse.next();
  // KI-Assistenten (MCP): melden sich mit eigenem Schlüssel an, den die Route prüft (ohne Schlüssel 401)
  if (pathname === MCP_PATH || pathname.startsWith(`${MCP_PATH}/`)) return NextResponse.next();
  // Automatischer Backup-Abruf mit Schlüssel – nur dieser eine Endpunkt, nur lesend
  if (pathname === BACKUP_PATH && req.method === "GET") {
    const authorization = req.headers.get("authorization");
    if (isValidBackupToken(authorization)) return NextResponse.next();
    // Falscher Sicherungs-Schlüssel: nur ins Server-Log (der Proxy schreibt nicht in die Datenbank)
    if (authorization) console.warn(`[anmeldung] Fehlversuch (Sicherungs-Schlüssel) von ${clientIp(req.headers)}`);
  }
  const ok = mode === "on" && (await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value));
  if (ok) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: mode === "setup" ? "Noch nicht eingerichtet: Passwort unter /einrichtung festlegen" : "Nicht angemeldet" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  // Noch kein Passwort: alles führt zur Einrichtung
  if (mode === "setup") {
    url.pathname = "/einrichtung";
    url.search = "";
    return NextResponse.redirect(url);
  }
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?weiter=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Alles außer Login, Next-Interna und statischen Dateien aus /public (favicon, pdf.worker …).
  // Dateiendungen sind nur außerhalb von /api frei – sonst wären z. B. /api/files/receipts/….png ungeschützt.
  matcher: ["/((?!login|_next/static|_next/image|favicon\\.ico|(?!api/)[^?]*\\.(?:svg|png|jpg|webp|ico|mjs|txt|webmanifest)$).*)"],
};
