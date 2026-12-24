"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, BookOpen } from "lucide-react";
import { HelpHint } from "@/components/help/help-hint";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCurrency } from "@/lib/format";
import type { ReportsData } from "./queries";
import { filingDiffers } from "./filing-card";
import { Step } from "./step";

/**
 * Voranmeldung als Datei für Mein ELSTER: herunterladen, dort unter Datenübernahme einlesen, prüfen und absenden.
 * quittiert sendet selbst nichts. Fehlt etwas (Steuernummer, Bundesland), sagt die Karte, wo es hingehört.
 */
export function ElsterStep({ data, year, code, n }: { data: ReportsData; year: number; code: string; n: number }) {
  const [help, setHelp] = useState(false);
  const correction = !!data.filing;
  const differs = filingDiffers(data.filing);
  const href = `/api/berichte/elster?jahr=${year}&zeitraum=${code}`;

  return (
    <Step
      n={n}
      done={correction && !differs}
      title={
        <>
          Mit Mein ELSTER abgeben <HelpHint id="mein-elster-datei" />
        </>
      }
    >
        {data.elsterProblem ? (
          <>
            <p className="text-muted-foreground">{data.elsterProblem}</p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/einstellungen">Zu den Einstellungen</Link>
            </Button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">
              {differs
                ? "Deine Zahlen haben sich seit der Abgabe geändert. Die Datei ist als Berichtigung gekennzeichnet, Mein ELSTER liest sie genauso ein."
                : correction
                ? "Schon abgegeben. Musst du etwas korrigieren, ist die Datei bereits als Berichtigung gekennzeichnet."
                : "Mein ELSTER liest alle Werte aus der Datei ein, du prüfst und sendest dort."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <a href={href} download>
                  <Download aria-hidden /> {correction ? "Berichtigung als Datei" : "Datei für Mein ELSTER"}
                </a>
              </Button>
              <Button variant="outline" size="sm" onClick={() => setHelp(true)}>
                <BookOpen /> So geht’s
              </Button>
            </div>
          </>
        )}
      <Sheet open={help} onOpenChange={setHelp}>
        <SheetContent className="w-full gap-0 sm:max-w-lg">
          <SheetHeader className="border-b p-6">
            <SheetTitle>In Mein ELSTER einlesen</SheetTitle>
            <SheetDescription>Rund zwei Minuten. Gesendet wird erst, wenn du in Mein ELSTER auf „Absenden“ klickst.</SheetDescription>
          </SheetHeader>
          <ol className="min-h-0 flex-1 list-decimal space-y-4 overflow-y-auto p-6 pl-11 text-sm marker:text-muted-foreground">
            <li>Lade die Datei herunter.</li>
            <li>
              Melde dich bei{" "}
              <a href="https://www.elster.de/eportal/start" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
                Mein ELSTER
              </a>{" "}
              an. Unter <span className="font-medium">Formulare &amp; Leistungen</span> öffnest du das Formular <span className="font-medium">Umsatzsteuer-Voranmeldung</span> für das Jahr <span className="num">{year}</span>.
            </li>
            <li>
              Auf der Seite <span className="font-medium">Datenübernahme</span> wählst du <span className="font-medium">XML-Import</span>, dann die Datei und <span className="font-medium">XML-Daten hochladen</span>.
            </li>
            <li>
              Vergleich Zeitraum ({data.period.label}) und Kz 83 mit quittiert: <span className="num font-medium">{formatCurrency(data.vat.payable)}</span>. Dann <span className="font-medium">Prüfen</span> und <span className="font-medium">Absenden</span>.
            </li>
            <li>Zurück in quittiert: „Als abgegeben markieren“. Dann fällt auf, wenn sich später noch etwas ändert.</li>
          </ol>
        </SheetContent>
      </Sheet>
    </Step>
  );
}
