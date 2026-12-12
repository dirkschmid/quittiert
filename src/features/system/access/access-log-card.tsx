import { Ban, CircleCheck, ShieldAlert } from "lucide-react";
import { connection } from "next/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ACCESS_KIND_LABEL, KEEP_DAYS } from "@/lib/auth/access-log";
import { loadAccessLog, RECENT_DAYS, type AccessEntry } from "@/lib/auth/access-log-queries";
import { ALL_ADDRESSES, PER_ADDRESS } from "@/lib/auth/brake";
import { isDemo } from "@/lib/demo";
import { formatCount, formatDateTimeShort } from "@/lib/format";
import { cn } from "@/lib/utils";

const UNKNOWN = "unbekannt";
const MINUTE_MS = 60_000;
/** Zeitfenster der Bremse als Text: „je Minute“, „in 10 Minuten“ */
const per = (windowMs: number) => (windowMs === MINUTE_MS ? "je Minute" : `in ${formatCount(windowMs / MINUTE_MS, "Minute", "Minuten")}`);

/** Ergebnis eines Versuchs, immer mit Symbol und Text, nie nur über die Farbe (DESIGN_PRINCIPLES §5) */
function Outcome({ entry }: { entry: AccessEntry }) {
  const [Icon, label, tone] = entry.success
    ? [CircleCheck, "Angemeldet", "text-status-paid"]
    : entry.blocked
      ? [Ban, "Gebremst", "font-medium text-status-overdue"]
      : [ShieldAlert, "Fehlversuch", "font-medium text-status-overdue"];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", tone)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {label}
    </span>
  );
}

const door = (e: AccessEntry) => (e.kind ? ACCESS_KIND_LABEL[e.kind] : e.rawKind);

/** Einstellungen › System: wer wann versucht hat hereinzukommen. In <Reveal>/<Suspense> verwenden. */
export async function AccessLogCard() {
  await connection();
  if (isDemo())
    return (
      <Card id="anmeldungen" className="scroll-mt-20 shadow-none lg:col-span-2">
        <CardHeader>
          <CardTitle>Anmeldungen</CardTitle>
          <CardDescription>
            In deiner eigenen Installation steht hier jeder Versuch, mit Passwort, Einrichtungs-Code, KI-Schlüssel oder Kalender-Abo hereinzukommen, mit Zeitpunkt, Adresse
            und Programm. Die Demo hält nichts fest, weil alle Besucher dieselbe App sehen.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  const log = await loadAccessLog();
  const { logins, failures, addresses } = log.recent;
  return (
    <Card id="anmeldungen" className="scroll-mt-20 shadow-none lg:col-span-2">
      <CardHeader>
        <CardTitle>Anmeldungen</CardTitle>
        <CardDescription>
          Jeder Versuch, mit Passwort, Einrichtungs-Code, KI-Schlüssel oder Kalender-Abo hereinzukommen. Erfolgreiche Abrufe von KI-Assistenten und Kalendern stehen nicht
          hier, nur deren Fehlversuche. Einträge bleiben {KEEP_DAYS} Tage, die letzte Anmeldung immer.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className={cn("flex items-start gap-2 text-sm", failures ? "text-status-overdue" : "text-muted-foreground")}>
          {failures ? <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-status-paid" aria-hidden />}
          <span>
            Letzte {RECENT_DAYS} Tage: {formatCount(logins, "Anmeldung", "Anmeldungen")},{" "}
            {failures ? `${formatCount(failures, "Fehlversuch", "Fehlversuche")} von ${formatCount(addresses, "Adresse", "Adressen")}` : "keine Fehlversuche"}.
            {log.lastLogin && <> Letzte Anmeldung am {formatDateTimeShort(log.lastLogin)} Uhr.</>}
          </span>
        </p>
        {log.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Noch keine Einträge. Ab jetzt wird jeder Versuch festgehalten.</p>
        ) : (
          <>
            {/*
              Handy: Liste mit drei kurzen Zeilen je Versuch statt einer zu breiten Tabelle. Bewusst nicht ListRow
              (DESIGN_PRINCIPLES §5): dessen Zeilen öffnen immer eine Seite oder einen Dialog, Protokolleinträge führen
              nirgendwohin und wären sonst Knöpfe ohne Wirkung.
            */}
            <ul className="divide-y rounded-lg border text-sm sm:hidden" aria-label="Anmeldeprotokoll">
              {log.entries.map((e) => (
                <li key={e.id} className="space-y-0.5 px-3 py-2">
                  <p className="flex justify-between gap-3">
                    <span className="num">{formatDateTimeShort(e.at)}</span>
                    <Outcome entry={e} />
                  </p>
                  <p className="text-muted-foreground">
                    {door(e)}, {e.client ?? UNKNOWN}
                  </p>
                  <p className="num break-all text-muted-foreground">{e.ip ?? UNKNOWN}</p>
                </li>
              ))}
            </ul>
            <div
              // Schmale Fenster: seitlich scrollbar, dann per Tastatur erreichbar und benannt (WCAG 2.1.1)
              role="region"
              aria-label="Anmeldeprotokoll"
              tabIndex={0}
              className="hidden overflow-x-auto rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring sm:block"
            >
              <table className="w-full text-sm">
                <caption className="sr-only">Die letzten {log.entries.length} Versuche, neueste zuerst</caption>
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Zeitpunkt</th>
                    <th scope="col" className="px-3 py-2 font-medium">Ergebnis</th>
                    <th scope="col" className="px-3 py-2 font-medium">Über</th>
                    <th scope="col" className="px-3 py-2 font-medium">Adresse</th>
                    <th scope="col" className="px-3 py-2 font-medium">Programm</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {log.entries.map((e) => (
                    <tr key={e.id}>
                      <td className="num px-3 py-2 whitespace-nowrap">{formatDateTimeShort(e.at)}</td>
                      <td className="px-3 py-2">
                        <Outcome entry={e} />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{door(e)}</td>
                      <td className="num px-3 py-2 break-all">{e.ip ?? UNKNOWN}</td>
                      <td className="px-3 py-2">{e.client ?? UNKNOWN}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Bei vielen Fehlversuchen bremst quittiert: höchstens {PER_ADDRESS.max} {per(PER_ADDRESS.windowMs)} von einer Adresse und {ALL_ADDRESSES.max}{" "}
          {per(ALL_ADDRESSES.windowMs)} insgesamt. „Gebremst“ heißt: abgewiesen, ohne das Passwort zu
          prüfen. Fehlversuche stehen auch im Protokoll des Servers (bei Fly.io: <code>fly logs</code>), dort zusätzlich die mit falschem Sicherungs-Schlüssel.
        </p>
      </CardContent>
    </Card>
  );
}
