import { NextResponse, type NextRequest } from "next/server";
import { calendarFeed } from "@/features/calendar/feed";
import { isCalendarToken } from "@/features/calendar/token";
import { recordAccess } from "@/lib/auth/access-log";

/**
 * Kalender-Abo: GET /api/kalender/<schlüssel>.ics. Ohne Anmeldung erreichbar (Kalender-Apps können sich nicht
 * anmelden), deshalb nur mit dem geheimen Schlüssel aus den Einstellungen. Falscher Schlüssel: 404, damit nichts
 * über die Existenz verraten wird.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/i, "");
  if (!isCalendarToken(token)) {
    await recordAccess("calendar", { success: false }, req.headers);
    return new NextResponse("Nicht gefunden", { status: 404 });
  }
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.nextUrl.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  const body = await calendarFeed(`${proto}://${host}`);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="termine.ics"',
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
