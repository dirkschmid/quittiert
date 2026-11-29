import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { connection } from "next/server";
import { headers } from "next/headers";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { calendarEvents } from "@/features/calendar/events";
import { calendarInput } from "@/features/calendar/feed";
import { CalendarLink } from "@/features/calendar/calendar-link";
import { calendarToken } from "@/features/calendar/token";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Kalender" };

async function CalendarContent() {
  await connection();
  const h = await headers();
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || (process.env.NODE_ENV === "production" ? "https" : "http");
  const base = `${proto}://${h.get("x-forwarded-host") || h.get("host")}`;
  const url = `${base}/api/kalender/${calendarToken()}.ics`;
  const input = await calendarInput(base);
  const upcoming = calendarEvents(input).filter((e) => e.date >= input.today).slice(0, 8);

  return (
    <div className="space-y-6">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Termine als Kalender-Abo</CardTitle>
          <CardDescription>
            Steuertermine, fällige Rechnungen und auslaufende Angebote erscheinen in deinem Kalender und aktualisieren sich von selbst.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <CalendarLink url={url} />
          <p className="text-muted-foreground">
            Der Link ist dein Zugang: Wer ihn hat, sieht diese Termine (ohne Beträge), aber nichts anderes aus der App. Gib ihn nicht weiter; im Zweifel erzeugst du einen neuen.
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Die nächsten Termine</CardTitle>
          <CardDescription>So erscheinen sie im Kalender.</CardDescription>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">Gerade stehen keine Termine an.</p>
          ) : (
            <ul className="divide-y text-sm">
              {upcoming.map((e) => (
                <li key={e.uid} className="flex items-baseline gap-4 py-2">
                  <span className="num w-24 shrink-0 text-muted-foreground">{formatDate(e.date)}</span>
                  <span className="min-w-0">
                    <span className="block font-medium">{e.summary}</span>
                    {e.description && <span className="block text-xs text-muted-foreground">{e.description}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>So abonnierst du</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <span className="font-medium">Apple Kalender (Mac, iPhone):</span> „Im Kalender abonnieren“ oder Ablage › Neues Kalenderabonnement, Link einfügen.
            </li>
            <li>
              <span className="font-medium">Google Kalender:</span> Weitere Kalender › Per URL, Link einfügen. Google holt die Termine von seinen Servern ab; das geht nur, wenn die App aus dem Internet erreichbar ist.
            </li>
            <li>
              <span className="font-medium">Outlook:</span> Kalender hinzufügen › Aus dem Internet abonnieren.
            </li>
          </ul>
          <p className="text-muted-foreground">Kalender-Apps fragen etwa alle paar Stunden neu nach; neue Termine erscheinen also nicht sofort.</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Page() {
  return (
    <Reveal fallback={<Skeleton className="h-[480px] w-full rounded-lg" />}>
      <CalendarContent />
    </Reveal>
  );
}
