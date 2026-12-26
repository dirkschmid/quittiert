# Planung

Ausarbeitungen zu den Vorhaben aus der [Roadmap](../ROADMAP.md): wie etwas gedacht ist, was zu klären ist, grober Aufwand und was vor der Freigabe geprüft wird. Für alle, die mitentwickeln oder ein Vorhaben genauer verstehen wollen. Reihenfolge und Umfang stehen in der Roadmap.

## Backup ohne GitHub: Zeitplan und Ziele in der App

Die App sichert selbst, unabhängig von GitHub und von Fly.io: eigener Zeitplan, eigene Ziele, verschlüsselt wie bisher (AES-256, PBKDF2, `scripts/backup-crypt.sh`). Unter *Einstellungen › System › Sicherung nach Zeitplan*: Rhythmus (täglich, wöchentlich, monatlich), Aufbewahrung (wie viele Kopien), Ziele, „Jetzt sichern“ und „Verbindung testen“.

Warum: Artefakte in öffentlichen Repositorys kann jeder mit GitHub-Konto herunterladen, geplante Workflows schaltet GitHub dort nach 60 Tagen ohne Aktivität ab, und im kostenlosen Plan sind private Artefakte auf 500 MB begrenzt. Außerdem betreiben nicht alle auf Fly.io.

- **Auslöser:** Bei Docker und NAS ein interner Timer. Auf Fly.io hält die App im Leerlauf an; dort richtet `npm run deploy:fly` einen täglichen Fly-Zeitplan-Rechner ein, der die App aufweckt (zu prüfen: `fly machine run --schedule daily`). Beim Start holt die App Verpasstes nach.
- **Ziele in Stufen:** (1) **Zusätzlicher Ordner**, etwa eine eingebundene NAS-Freigabe: keine Einrichtung, nur ein Pfad. (2) **SFTP, WebDAV oder S3-kompatibel** (Hetzner Storage Box, Nextcloud, Backblaze B2, Cloudflare R2, MinIO). (3) Optional eine kleine **Notfallkopie per E-Mail** (nur Datenbank, nur wenn sie klein genug ist); als Hauptweg ungeeignet wegen Größenlimit, Zustellung und weil Buchhaltungsdaten im Postfach liegen.
- **GitHub bleibt Zusatz** im privaten Betriebs-Repository. Selbsthoster legen ein privates Repository an, statt zu forken (gehört in `docs/backup.md`), dazu eine kurze Anleitung für den Abruf per Cron mit `scripts/backup-fetch.sh`.

**Stand: erledigt mit 0.81.0.** Zeitplan, Ordner als Ziel, Verschlüsselung, Aufbewahrung, „Verbindung prüfen“ und „Jetzt sichern“ seit 0.80.0 (`src/features/system/scheduled-backup`), SFTP (mit gemerktem Server-Schlüssel), WebDAV und S3 seit 0.81.0 (`targets/`), getestet gegen kleine Gegenstellen in `src/test/fake-backup-servers.ts`. Einstellungen und Zugangsdaten liegen in `storage/config/sicherung.json`, nicht in der Datenbank. Die Meldung per E-Mail ist zurückgestellt und steht unter [Benachrichtigungen](#benachrichtigungen). Noch offen, ohne festen Termin: Weckzeitplan auf Fly.io (bis dahin weckt der nächtliche GitHub-Abruf oder jeder Aufruf die App, die verpasste Termine nachholt) und ein Test gegen echte Anbieter.

## Sicherung in Clouds

**Dezember 2026:** Gefragt waren Dropbox, iCloud und Co. Stand und Plan:

- **iCloud, erledigt als Anleitung:** Kurzbefehl auf dem iPhone holt `/api/system/backup` mit dem Backup-Schlüssel täglich ab und legt die Datei in iCloud Drive (`docs/backup.md`). Heute ein unverschlüsseltes ZIP, deshalb nur mit erweitertem Datenschutz. Mit der Mac-App geht es direkt über einen Ordner in iCloud Drive.
- **Als Nächstes, klein (etwa ½ Tag):** verschlüsselte Variante des Abrufs (Format wie die Sicherung nach Zeitplan, `scripts/backup-crypt.sh`), damit in der Cloud nur Verschlüsseltes liegt, egal wie sie eingestellt ist. Dazu in den Einstellungen bei der Sicherung ein Abschnitt „In iCloud Drive (per Kurzbefehl)“ mit fertiger Adresse.
- **WebDAV-Anbieter beim Namen nennen:** MagentaCLOUD, GMX und WEB.DE Online-Speicher, HiDrive, pCloud, Koofr, Nextcloud funktionieren heute schon über WebDAV; in den Einstellungen mit vorbelegter Adresse anbieten, je Anbieter vorher mit Testkonto prüfen.
- **Dropbox** (OAuth mit PKCE, App-Ordner, etwa 1 bis 2 Tage) erst bei Nachfrage. **Google Drive** braucht eine Prüfung durch Google, **OneDrive** liegt dazwischen.

## Benachrichtigungen

**Zuerst die Sicherung:** eine Mail, wenn eine Sicherung nach Zeitplan fehlschlägt (einmal je Ausfall, nicht bei jeder Wiederholung), wenn es zu lange gar keine Sicherung gibt (dieselbe Regel wie der rote Hinweis im Dashboard) und eine Entwarnung, sobald es wieder klappt. Wählbar eine wöchentliche Mail „alles in Ordnung“, standardmäßig aus. Ohne Beträge, Kundennamen und Zugangsdaten in der Nachricht.

**Versandweg:** der SMTP-Zugang des eigenen Postfachs mit Anmeldung über Port 587 oder 465 (`nodemailer`), kein Fremddienst. Das funktioniert auch auf Fly.io, weil die App nicht selbst zustellt, sondern sich beim Anbieter anmeldet. Einstellungen unter *Einstellungen › System* mit „Test-Mail senden“, Passwort in `storage/config/`, alternativ als Umgebungsvariable `SMTP_URL`. Aufwand etwa ein halber bis ein Tag, getestet gegen einen kleinen SMTP-Testserver.

**Danach:** überfällige Rechnungen, Voranmeldung und ablaufende Angebote über denselben Weg. Nur angehen, wenn der Bedarf real ist; das Kalender-Abo und das Dashboard decken vieles schon ab. Als zweiter Kanal Push per ntfy, mit QR-Code zum Abonnieren, ohne Konto.

## Auswertungen: Kunden, Projekte, Ausgaben, Angebote

Seit 0.95 umgesetzt (Logik in `src/lib/analytics.ts`). Unter *Berichte* ein dritter Reiter „Auswertungen“, ruhig und ohne neue Dashboard-Kacheln, ein Zeitraum für alle Ansichten. Grundlage beim Umsatz ist „in Rechnung gestellt (netto)“ aus festgeschriebenen Rechnungen (Stornos gegengerechnet, Entwürfe zählen nicht), klar getrennt von der EÜR, die nach Zahlungseingang rechnet.

- **Kunden:** Umsatz je Kunde mit Anteil am Gesamtumsatz und Vorjahreszeitraum, Drilldown auf die Rechnungen. Ein Satz, wenn ein Kunde einen großen Teil ausmacht („62 % des Umsatzes von einem Kunden“). Dazu die **Zahlungsmoral**: durchschnittliche Tage bis zur Zahlung, Anteil pünktlich bezahlter Rechnungen, offen Überfälliges.
- **Projekte:** erfasste Stunden, darauf entfallender Rechnungsbetrag (anteilig nach den Minuten der abgerechneten Zeiten) und der **effektive Stundensatz** über alle erfassten Stunden, auch die nicht abrechenbaren.
- **Angebote:** je Angebot die Angebotssumme gegen das daraus Abgerechnete (über „aus Angebot“); im Verlauf je Quartal gesendet, angenommen, abgelehnt, Annahmequote, Tage bis zur Entscheidung und die Absagegründe.
- **Ausgaben:** nach Kategorie und Lieferant (nach Belegdatum), mit Vorjahreszeitraum.

Keine Datenbankänderung. *Prüfen:* Storno, Teilrechnungen aus einem Angebot, Rechnung ohne Angebot, Zeitraum über den Jahreswechsel, Rechnung mit Zeiten aus zwei Projekten.

## Projekte ausbauen

Heute hängen Projekte nur an Zeiten: Stundensatz, Budget (Stunden oder Euro) mit Warnung ab 80 %, „Nach Projekt“ beim Abrechnen, effektiver Stundensatz in den Auswertungen. Zu finden unter *Projekte* (eigener Menüpunkt seit 0.96), auf der Kundenseite und seit dem Projektfilter auch in der Zeiterfassung samt Budget. Ausbaustufen, jede einzeln sinnvoll:

**Befund Dezember 2026 (Bedienung, kein Projektmanagement):** Abrechnen war auf drei Stellen verteilt. Die Projektseite zeigte den offenen Betrag, schickte zum Abrechnen aber in die Zeiterfassung; nach Abschnitten ging es nur im Angebot. Projekt und Angebot kennen sich nicht, deshalb gibt es zwei Budgets (Projektbudget und Kontingente im Angebot), die sich widersprechen können. Die Zeitenliste war lang und flach, ohne Summe je Tätigkeit oder offenen Betrag je Monat. Für Wartung passt ein Gesamtbudget nicht (Demo: 163 %). Daraus:

- **A, erledigt:** „Offene Zeiten abrechnen“ auf der Projektseite und im Menü der Projektkarte (`?abrechnen` öffnet den Dialog), der Dialog zeigt nur dieses Projekt.
- **C, erledigt:** Zeiten je Monat mit offenem Betrag und „Abrechnen“ nur für diesen Monat, ganz abgerechnete Monate eingeklappt, Karte „Stunden nach Tätigkeit“ (gleiche Beschreibungen zusammengefasst).
- **B, erledigt:** Stufe 2 unten, dazu Budget aus dem angenommenen Angebot statt eigenem Feld (`project-quotes.ts`: Stunden aus den Stunden-Abschnitten, Tage × 8 nur, wenn das Angebot keine Stunden hat (sonst behalten Tagessätze wie ein Einsatz vor Ort ihr eigenes Kontingent in Tagen, und Zeit darauf zählt nicht gegen das Stundenbudget; seit Dezember 2026), sonst Netto; mehrere verbindliche Angebote gleicher Art zählen zusammen), „In Rechnung umwandeln“ auf der Projektseite öffnet die Teilabrechnung des Angebots, Monatsknöpfe im Modus „Monat“. Kontingente als gemeinsamer Baustein `QuoteSectionMeters` (Dashboard und Projektseite), „Laufende Projekte“ verlinkt das Projekt. Das eigene Budget im Projekt bleibt gespeichert und gilt wieder, wenn die Zuordnung gelöst wird. Tests: `complex-quote.ts` ist die gemeinsame Gliederung für Demo (`seed-demo.ts`), `convert-complex.db.test.ts`, den Beispieldaten-Test und `e2e/angebot-komplex.spec.ts` (Daten über `e2e/komplex-anlegen.mts`). Offen: Projekt im YAML-Format und für KI-Assistenten (MCP), Vorbelegung der Abschnitte in der Monatsabrechnung, wenn die Zeiten zum Projekt des Angebots gehören.
- **D:** Budget je Monat (Wartung, Betreuung), optional mit Übertrag ungenutzter Stunden; Anzeige als Balken je Monat.
- **E:** Abschlagsrechnungen (eigener Abschnitt unten), sinnvollerweise nach B, damit Abschläge am Projekt hängen.

1. **Projektseite:** seit 0.95 erledigt (`/projekte/[id]`, Rechnungen über die Zeiten). Angebote kommen mit Stufe 2 dazu.
2. **Projekt an Angebot und Rechnung (erledigt mit B):** optionales Feld `projectId` an `Document`, im Editor neben dem Kunden wählbar (nur Projekte dieses Kunden), beim Umwandeln Angebot → Rechnung und bei Teilrechnungen übernommen. Damit zählen auch Festpreis-Rechnungen ohne Zeiten zum Projekt. Datenbankänderung: eine Spalte; nicht im GoBD-Trigger, weil es die Zuordnung und nicht den Inhalt betrifft. Etwa 1 Tag.
3. **Stundenbudget je Angebotsposition (erledigt, je Abschnitt statt je Position):** `TimeEntry.quoteId` und `quoteSection` (eigene Migration). Beim Erfassen „Abschnitt im Angebot“, nur bei verbindlichem Angebot mit Stunden- oder Tagesabschnitten; Vorbelegung mit dem zuletzt genutzten Abschnitt des Projekts, die Stoppuhr übernimmt ihn ohne eigenes Feld in der Kopfzeile. Serverseitig geprüft: Angebot gehört zum Projekt, Abschnitt existiert, sonst ohne Abschnitt. Projektseite: Balken misst die erfasste Zeit, „davon abgerechnet“ darunter. Monatsabrechnung belegt mit dem Abschnitt vor. „Stand für den Kunden“ (`status-report.ts`, Text und PDF) mit angeboten, erfasst, Rest; Richtwerte gekennzeichnet, Tage zu 8 h in der Summe. Offen: Abschnitt auch im YAML-Format und für KI-Assistenten, Abschnitt in der Zeiterfassung als Filter. Ursprünglicher Plan: Für Angebote nach Aufwand („Konzeption 12 h“, „Umsetzung 40 h“) wird aus dem angenommenen Angebot ein Projekt mit einem Budget je Position. Beim Erfassen wählst du optional die Position, die Zeiterfassung zeigt je Position „9 von 12 h“ und warnt ab 80 %. Für das Gespräch mit dem Kunden gibt es eine kurze Übersicht als PDF oder Text: geplant, erfasst, Rest, je Position. Datenbankänderung: Positionsbudgets am Projekt und ein optionaler Positionsbezug am Zeiteintrag. Etwa 2 Tage.

*Prüfen:* Teilrechnungen aus einem Angebot, Projektwechsel eines Zeiteintrags, Angebotsfassungen (Budget aus der angenommenen Fassung), Position ohne Stundeneinheit.

## Übersicht und Bedienung (Landkarte)

**Dezember 2026:** Die App war so gewachsen, dass selbst der Autor nicht mehr sah, was wo geht. Bestandsaufnahme aller Aufgaben, Wege und Begriffe (Landkarte, 13 Aufgaben). Befunde: Zeiten abrechnen über fünf Stellen mit zwei Dialogen, sieben Beschriftungen fürs Abrechnen, fünf Namen für Abos, Anlagen und Abos ohne Menüpunkt, fast alles für alle sichtbar. Belege, Bankabgleich, Voranmeldung, Jahresabschluss und Nachfassen waren klar. Entscheidungen:

- **E1, erledigt:** ein Verb „Abrechnen“ auf Projekt, Angebot, Zeiterfassung und Dashboard; Dialogtitel „Abrechnen“, Knopf „Rechnungsentwurf erstellen“, im Editor „Zeiten übernehmen“. Der Dialog ergibt sich aus dem Kontext (Angebot mit Abschnitten oder Zeiten); intern bleiben `ConvertDialog` und `BillTimeDialog`.
- **E2, erledigt:** Hauptort fürs Abrechnen ist das Projekt. Die Zeiterfassung weist bei Zeiten aus Projekten mit Angebot darauf hin („Im Projekt abrechnen“), Dashboard und Monatsabschluss führen ins Projekt.
- **E3, erledigt:** Abos als Reiter in Rechnungen (`INVOICE_SECTIONS`), Anlagen als Reiter in Belegen neben Fahrten (`RECEIPT_SECTIONS`), beide in der Befehlspalette.
- **E4, erledigt:** Begriffe vereinheitlichen: Dokumente „festschreiben“, Zeiträume „abschließen“; „Zahlung erfassen“ statt „Als bezahlt buchen/markieren“; „Abo“ als einziger Name, im Angebot „laufende Kosten“, Kalender „verbinden“; „Textbausteine“ auch im Angebot; „Layout“ für das Aussehen der PDFs; „Budget“ fürs Projekt, „Kontingent“ je Abschnitt.
- **E5, erledigt:** Einrichtungsassistent in vier Schritten, jeder speichert sofort, Fortschritt und Zurück: 1. Firma (Pflicht: Name, Anschrift, Rechtsform; Steuernummer oder USt-IdNr. optional mit Hinweis, das Festschreiben prüft sie ohnehin), 2. Steuern (Pflicht: Kleinunternehmer oder Umsatzsteuer, Ist oder Soll, Zeitraum der Voranmeldung, je mit ⓘ), 3. Bank (überspringbar, Erinnerung vor der ersten Rechnung), 4. Wie arbeitest du (Pflicht: Stunden, Projekte, Auto, regelmäßige Rechnungen; blendet Bereiche ein oder aus, in den Einstellungen änderbar). „Mit Beispieldaten ausprobieren“ überspringt alles, die Demo bleibt ohne Assistenten, bestehende Installationen bekommen nur Schritt 4 einmal.
- **E6, erledigt:** „Laufende Projekte“ im Dashboard zeigt „erfasst“ je Abschnitt wie die Projektseite.

Bis E3 bis E5 erledigt sind, keine neuen Funktionen (Zeitleiste, Abschlagsrechnungen zurückgestellt).

## Bedienung aus einem Guss

Jeder Bereich wird einmal ganz hinterfragt, am Handy und am großen Bildschirm getrennt. Das Vorgehen je Bereich:

1. **Hinterfragen:** Wozu kommt man her, was davon ist selten, was fehlt? Weglassen zählt so viel wie Umbauen.
2. **Gegenprüfen:** anerkannte UX- und UI-Regeln nachlesen, dann die [`DESIGN_PRINCIPLES.md`](../DESIGN_PRINCIPLES.md). Neue Erkenntnisse kommen dort hinein, damit sie überall gelten.
3. **Vereinheitlichen:** gemeinsame Bausteine statt Einzellösungen. Findet sich ein Fehler an einem Baustein, wird er am Baustein behoben.
4. **Ansehen:** 390, 1024 und 1440 px, leere und volle Zustände, dazu die Prüfung der Barrierefreiheit. Zum Schluss mit echten Daten auf einem echten Handy.

| Bereich | Stand |
|---|---|
| Gemeinsame Bausteine (Felder, Knöpfe, Dialoge) | umgestellt |
| Rechnungen und Angebote schreiben | umgestellt, zuschaltbar; wird Standard, wenn es sich mit echten Daten bewährt |
| Belege (Liste, Formular, Hochladen) | umgestellt |
| Kunden, Projekte | umgestellt |
| Zeiterfassung, Dashboard, Berichte (Kopf und Filter), Einstellungen (Firmendaten) | umgestellt |
| Fahrten, Anlagen | umgestellt |
| Berichte (Inhalte), Jahresabschluss | umgestellt |
| Bankabgleich | umgestellt |
| Regeln, Bankprofile | umgestellt |
| Abos, Mahnwesen | umgestellt |
| Übrige Einstellungen (Leistungen, Textbausteine, Kalender, KI, System), Layouts (Übersicht) | umgestellt |
| Layout-Editor | umgestellt |
| Ansicht festgeschriebener Rechnungen und Angebote | umgestellt, mit „Als versendet markieren“ |
| Einrichtung, Anmeldung, Hilfe | umgestellt |

## Anleitungen „So geht's“

**Ziel:** Die Vereinfachung (Landkarte) sorgt dafür, dass man sich weniger verirrt; sie erklärt nicht, wie die Teile zusammenhängen. Dafür kurze Anleitungen nach Aufgaben, mit Bildern, die sich selbst erneuern.

- **Inhalt:** 10 bis 15 Anleitungen, je 4 bis 6 Schritte, jeder Schritt ein Satz und ein Bild, die Stelle zum Klicken markiert. Zuerst: erste Rechnung schreiben, Angebot schreiben und nachfassen, Projekt aus einem Angebot, Zeiten erfassen und abrechnen, Angebot in Teilen abrechnen, Stand für den Kunden, Beleg fotografieren und verbuchen, Kontoauszug abgleichen, Voranmeldung abgeben, Monats- und Jahresabschluss, Sicherung einrichten.
- **Bilder automatisch:** Ein Playwright-Durchlauf auf den Demo-Daten (wie die E2E-Tests mit `SHOT_DIR`) erzeugt die Bilder neu, beim Release nur für Anleitungen, deren Bereich sich sichtbar geändert hat. Scheitert ein Schritt, weil ein Knopf anders heißt, fällt die Anleitung sofort auf statt bei einem Leser. Keine handgemachten Screenshots, keine Videos (veralten, nicht durchsuchbar).
- **Ort:** in der App unter *Hilfe › So geht's*, auf der Webseite, in der Suche (⌘K: „Teilrechnung“ findet die Anleitung). Verlinkt an der passenden Stelle, etwa im leeren Zustand der Projekte oder im Dialog „Abrechnen“ (DESIGN_PRINCIPLES §6a: kurzer Text in der Oberfläche, der Rest einen Klick entfernt).
- **Reihenfolge:** Nutzertest davor oder parallel; Aufgaben, bei denen Leute hängen bleiben, bekommen zuerst eine Anleitung.
- **Aufwand:** etwa 2 bis 3 Tage für Gerüst, automatisches Fotografieren und die ersten sechs Anleitungen, jede weitere klein.
- **Stand Dezember 2026:** 22 Anleitungen in fünf Bereichen (`GUIDE_AREAS`), Texte in `src/features/guides/guides.ts`. Bilder über `npm run anleitungen`: eigener Server mit den Beispieldaten aus `prisma/seed.ts`, bewusst ohne Demo-Modus (Sicherung nach Zeitplan und KI-Assistenten sind dort echt, kein Demo-Hinweis), Anmeldung mit dem E2E-Passwort; Pfade des Rechners werden vor jedem Bild ersetzt. CI-Job „Anleitungen“ spielt sie bei jedem PR durch. Seiten `/hilfe/so-gehts`, Treffer in ⌘K, ausgeblendete Bereiche blenden ihre Anleitungen mit aus. Verweise „So geht’s“ (`GuideLink`) im Dialog „Abrechnen“, beim Bankabgleich, bei der Sicherung nach Zeitplan und in den leeren Zuständen von Projekten, Abos, Fahrten und Anlagen. Webseite: `scripts/site-anleitungen.mts` baut `site/anleitungen/` (Übersicht und eine Seite je Anleitung, einzeln auffindbar) und den Abschnitt „So einfach geht’s“ der Startseite aus denselben Texten; Bilder nur einmal im Repository (`public/anleitungen`), der Pages-Workflow kopiert sie.

## Kundenseite

**Dezember 2026:** Mit Projekten und Fassungen wurde der Verlauf (letzte zehn Dokumente nach Datum) unübersichtlich; ersetzte Fassungen verdrängten das Wichtige, Zeilen nannten nur die Nummer.

- **A, erledigt:** Fassungen an der aktuellen zusammengefasst („2 ältere Fassungen“), je Zeile Betreff, Projekt, Fälligkeit (`history-groups.ts`).
- **B, erledigt:** nach Stand gruppiert mit `ListGroup`/`ListRow`: Offen, Angenommen, Erledigt (eingeklappt, höchstens 15, der Rest über „Alle Rechnungen“/„Alle Angebote“).
- **C, zurückgestellt:** Filter nach Projekt als Pillen über der Liste. Bei vielen Projekten wird die Reihe lang; die Dokumente eines Projekts stehen ohnehin auf der Projektseite, die Zeilen nennen das Projekt.
- **D, offen:** Zeitleiste dessen, was beim Kunden passiert ist (gesendet, angenommen, Stand erstellt, Mahnung, Zahlung). Vollständig erst mit dem E-Mail-Versand aus der App; bis dahin kennt quittiert nur „als gesendet markiert“ und erstellte PDFs.

## Offene Posten zum Stichtag (CSV)

Seit 0.94 erledigt: im Jahresabschluss (*Berichte › Jahresabschluss*), Stichtag wählbar, CSV unter `/api/berichte/offene-posten?stichtag=…`. Logik in `src/lib/open-items.ts`.

## Feinschliff an den Berichten

- Vorjahr auch je EÜR-Zeile, nicht nur bei Gewinn und Summen.
- Monatsbalken im Dashboard anklickbar bis zu den einzelnen Zahlungen und Belegen, wie der Drilldown in der EÜR.

## Ausprobieren ohne Installation

- **Online-Demo** mit Beispieldaten (fiktive Firma, wie auf den Screenshots), die sich jede Nacht zurücksetzt. Das stärkste Argument, um es auszuprobieren.
- **In der eigenen Installation mit Demo-Daten starten** und sie später mit einem Klick wieder entfernen.

**Stand:** Der Demo-Modus (`DEMO=1`) ist seit 0.83.0 fertig: Beispieldaten beim Start, Zurücksetzen jede Nacht um 3 Uhr, ohne Anmeldung, Sicherung nach Zeitplan und KI-Zugang abgeschaltet, Schutz gegen echte Daten (`src/lib/demo.ts`, `src/lib/server/demo-reset.ts`). Anleitung für Fly.io (mit `fly.demo.toml`) und Render in [`docs/demo.md`](./demo.md); Koyeb ist für neue Konten nicht mehr kostenlos. Die Online-Demo läuft seit 0.84.2 unter https://quittiert-latest.onrender.com (Render, kostenlos) und ist auf Website und README verlinkt. Seit 0.86.0 lassen sich die Beispieldaten auch in der eigenen Installation laden und mit einem Klick wieder entfernen (`src/features/sample-data/`). Damit ist das Vorhaben erledigt.

## Installieren ohne Technikwissen

Die Zielgruppe sind Selbstständige, die mit Servern nichts zu tun haben wollen. Die Leitlinie „Selbst betrieben“ bleibt: Die App läuft im eigenen Konto bei einem Anbieter, nicht bei quittiert.

- **Schritt für Schritt bei einem günstigen Anbieter,** nur im Browser, ohne Terminal: Konto anlegen, quittiert mit einem Knopf oder wenigen Feldern starten, dauerhaften Speicher anhängen, Einrichtungs-Code finden, Passwort festlegen.
- Kosten offen nennen (einige Euro im Monat) und wie man kündigt, ohne Daten zu verlieren.
- Sicherung von Anfang an: Sicherung nach Zeitplan in einen Cloud-Speicher, damit die Daten nicht nur beim Anbieter liegen.
- Updates: wie eine neue Version ankommt, ohne Befehle.

**Stand:** Seit 0.87.0 Anleitung `docs/einrichten-ohne-technik.md` für Sliplane (Sliplane GmbH, Berlin; Server in Deutschland; Starter 9 € netto mit 1 GB RAM, Volume mit täglicher Sicherung 7 Tage; Anmeldung per GitHub; Demo-Server 48 Stunden ohne Zahlungsdaten). Nur europäische Anbieter: Render (USA) bewusst nicht. Sliplane setzt `SLIPLANE_SERVICE_ID`; daran erkennt die App die Betriebsart (`src/lib/hosting.ts`) für die Hinweise zu Einrichtungs-Code und Update. Verglichen: Nodion (Stuttgart, günstiger, keine Anbieter-Sicherung beschrieben), PikaPods (Malta, Hetzner; nimmt Apps auf Anfrage in den Katalog, 20 % Umsatzbeteiligung), Koyeb (zu teuer), Clever Cloud und Scalingo (kein fester Speicher für Docker-Apps). Offen: Durchlauf mit echten Nutzern auf dem Demo-Server, Anfrage bei PikaPods für eine Ein-Klick-Installation.

**Dezember 2026, blitz.cloud:** In der Anleitung jetzt erste Empfehlung (BlitzWorks UG, Regensburg; Server bei Hetzner in Deutschland; Pro-App 3 € mit 512 MB oder 5 € mit 1 GB inkl. MwSt.). Getestet: fertiges Image direkt, Port und `/app/storage` aus `EXPOSE`/`VOLUME` erkannt, Daten überstehen Neustarts, `:latest` kommt nachts von selbst. Kostenloser Tarif: App schläft nach 30 Minuten, Leiste oben verschiebt die Kopfzeile, keine Sicherung der Dateien. blitz.cloud erkannte `DATABASE_URL` im Image als Bedarf für PostgreSQL; seit 0.97.1 setzt das Image die Variable nicht mehr, und quittiert ignoriert Adressen ohne `file:`. Deploy-Knopf mit dem Haupt-Repo: blitz.cloud erkennt über `org.opencontainers.image.source` das fertige Image und bietet es statt eines Builds an; ein eigenes Deploy-Repo ist nicht nötig. Offen: Affiliate-Programm (15 % für 12 Monate, auf Einladung), eigenes Mail-Relay `smtp.bltz.sh` für spätere Benachrichtigungen.

**Verworfen: apply.build** (Codebite Oy, Helsinki): baut nur aus Git, der Build aus dem Quellcode scheitert im kostenlosen Paket am Speicher, und im Test überstand der Speicher keinen Redeploy.

## quittiert als Mac-App

Für Freundinnen und Freunde ohne Server: eine App für den Mac, die den Server im Hintergrund startet und die Daten im eigenen App-Ordner hält.

1. **Prototyp ohne Signatur** zum Testen (Fenster, Server im Hintergrund, Datenablage, Migrationen, kein Passwort, weil nur lokal). Erster Start über „Rechtsklick, Öffnen“ mit kurzer Anleitung.
2. **Bauen bei jedem Release** für Apple Silicon und Intel, Dateien am Release.
3. **Signieren und automatische Updates:** Apple-Entwicklerkonto (99 $ im Jahr), Notarisierung, Updates über die Releases.
4. **Sicherung** gleich beim Einrichten in einen Ordner wie iCloud Drive vorschlagen, weil die Daten nur auf einem Gerät liegen.
5. **Belege vom Handy** (siehe unten).

Grenzen: nur ein Rechner, Rechnungen und Angebote nur am Mac. Windows später, wenn der Mac-Weg trägt.

### Belege vom Handy zur Mac-App

Die Mac-App ist von außen nicht erreichbar, und einen eigenen Dienst zum Weiterreichen soll es nicht geben. Deshalb zwei Wege, die ohne Server auskommen:

- **Eingangsordner (Standard):** Die App beobachtet einen Ordner, etwa `iCloud Drive/quittiert/Eingang`, übernimmt jede Datei als Beleg „zu prüfen“ und verschiebt sie danach nach `Übernommen`. Auf dem iPhone über „Teilen › In Dateien sichern“ aus jeder App. Dazu ein fertiger Kurzbefehl „Beleg scannen“ (Dokumentenscanner, PDF in den Eingang) für den Home-Bildschirm. Funktioniert unterwegs und bei ausgeschaltetem Mac; übernommen wird beim nächsten Start. Android und andere Ordner (Google Drive, Dropbox, Syncthing) genauso. Doppelte Dateien erkennt die App am Prüfwert.
- **Im WLAN per QR-Code (Ergänzung):** Die App zeigt einen QR-Code mit Adresse und einmaligem Schlüssel; das Handy öffnet eine schlanke Upload-Seite mit „Foto aufnehmen“ und „Datei wählen“. Nur im selben Netz und solange der Mac wach ist, dafür sofort sichtbar.

Nicht geplant: eigener Server zum Weiterreichen (wäre ein gehosteter Dienst mit fremden Belegen), eigene iPhone-App (App Store und Pflege für etwas, das Kurzbefehl und Ordner leisten). Später denkbar: Abruf aus einem Postfach per IMAP für Rechnungen, die ohnehin per Mail kommen.

Der Eingangsordner erledigt auch „Belege per Teilen“ und „Upload ganzer Ordner“ aus der Roadmap, und er nützt der Server-Version genauso (Ordner auf dem NAS).

## Abschlagsrechnungen und Zahlungsplan im Angebot

Umgesetzt (unveröffentlicht). Entscheidungen:

- **Plan im Angebot:** `structure.paymentPlan` (Abschläge in Prozent der Angebotssumme oder als Betrag netto, Anlass, optionales Datum; Anlass der Schlussrechnung). Teil der Gliederung, damit GoBD-geschützt, im PDF und im YAML. Rechnungen übernehmen ihn nicht.
- **Abschlagsrechnung:** gewöhnliche Rechnung über den Anteil, bei mehreren Steuersätzen anteilig je Satz. `Document.installmentKind = "DOWN"`, `installmentNo` = Nummer der Rate, Bezug über `sourceDocumentId`.
- **Schlussrechnung:** alle Leistungen (nach Angebot oder erfassten Zeiten) plus je festgeschriebener, nicht stornierter Abschlagsrechnung und Steuersatz eine Abzugszeile mit Menge −1 (§ 14 Abs. 5 UStG). So sind ihre Summen der Rest, und Berichte, Ist- und Soll-Versteuerung, EÜR und DATEV zählen ohne Sonderfall richtig. Gestellt erst, wenn kein Entwurf mehr offen ist.
- **Freie Abschläge:** auch ohne Plan oder zusätzlich dazu, `installmentNo` zählt hinter den Raten des Plans weiter. Eine Rate lässt sich beim Stellen in Anlass und Höhe ändern, der Plan im Angebot bleibt. Mehr als die Angebotssumme warnt nur (Richtwerte zählen nicht in die Summe).
- **Schutz:** Gewöhnliches Abrechnen lehnt ab, wenn danach nichts mehr offen wäre und die Abschläge nie abgezogen würden. Korrigierte Abschlags- und Schlussrechnungen hängen weiter am Angebot, die korrigierte Schlussrechnung zieht die Abschläge vom Stand der Korrektur ab. `allBilled` (`billing-progress.ts`) entscheidet, ob noch etwas offen ist.
- **Erinnerung:** Dashboard „Abschlag stellen“, sobald das Datum einer Rate erreicht ist und es noch keine Rechnung dazu gibt.

- **Projektseite:** Stand des Plans und fällige Abschläge in der Karte „Angebot“ (dieselbe Zählung wie im Angebot, `planStatus`).

Nicht geplant: Abschläge vorab als Anzahlung ohne Rechnung (Zahlungseingang vor Rechnung) gibt es bewusst nicht.

## Bankimport: Spalten selbst zuordnen und weitere Banken

Seit 0.92 erledigt: „Spalten zuordnen“ mit Vorschau, Bankprofile, „Zuordnung prüfen“, Import zurücknehmen und neun weitere Banken. Offen:

- **Echte Exporte sammeln:** Die neuen Banken sind nach öffentlich beschriebenen Formaten nachgebaut. Kopfzeilen echter Exporte (ohne Umsätze) aus Rückmeldungen in die Tests übernehmen.
- **Saldo prüfen:** Wo die Datei einen Saldo hat, könnte quittiert nach dem Import vergleichen, ob die Summe der Umsätze dazu passt, und Lücken zwischen zwei Auszügen melden.

## Bankumsätze automatisch abrufen

- **Vivid Business API** (offene Beta, API-Schlüssel, letzte 90 Tage): einfach anzubinden, keine TAN. Laut Dokumentation fehlen bei Überweisungen aber Verwendungszweck sowie Name und IBAN des Gegenübers; Zahlungseingänge ließen sich dann nur über Betrag und Datum zuordnen. Erst mit echtem Schlüssel prüfen, welche Felder kommen; bis dahin bleibt der CSV-Export. Der Zugang setzt einen kostenpflichtigen Tarif voraus. Ein erster Einbau liegt im Branch `feat/bankabruf-vivid` und ruht, bis ihn jemand mit einem solchen Konto prüfen kann.
- **FinTS** für klassische Banken (Sparkassen, Volksbanken …): Produktregistrierung bei der Deutschen Kreditwirtschaft, TAN-Verfahren, Eigenheiten je Bank; etwa zwei bis vier Wochen. Nur, wenn sich viele Nutzer das wünschen.

## Voranmeldung an ELSTER übergeben

Seit 0.90 schreibt quittiert die Voranmeldung als Datei für den XML-Import von Mein ELSTER (Formular „Umsatzsteuer-Voranmeldung“ › Datenübernahme). Die Kopier-Knöpfe für einzelne Kennziffern bleiben. Offen:

1. **Einmal mit einem echten Konto prüfen:** Datei hochladen, Werte und Kz 10 bei Berichtigungen vergleichen, Rückmeldungen von Mein ELSTER zu Format oder Feldern einarbeiten.
2. **Jahreserklärungen:** Mein ELSTER bietet den XML-Import nur für die Voranmeldung an. Für die Umsatzsteuer-Jahreserklärung und die Anlage EÜR bleibt es beim Übertragen der Werte.
3. **Nicht geplant: direkte Übermittlung über ERiC.** Braucht eine Hersteller-ID bei ELSTER, eine native Bibliothek je Plattform (Lizenz für ein öffentliches Projekt unklar), das Zertifikat des Nutzers in der App und jedes Jahr ein Pflicht-Update. Mehrere Wochen Aufwand plus dauerhafte Pflege, zu viel für vier bis zwölf Meldungen im Jahr.

## Steuern über die Voranmeldung hinaus

Was Selbstständige mit Umsatzsteuer erwarten würden und quittiert noch nicht oder nur als Hinweis kann. Umgesetzt wird nach Rückmeldung; die ersten beiden Punkte betreffen auch Kleinunternehmer.

- **Einkommensteuer-Vorauszahlungen:** Quartalsbetrag aus dem Bescheid hinterlegen (10.3., 10.6., 10.9., 10.12.), im Kalender und auf dem Dashboard wie die Voranmeldung. Die Rücklage zieht bereits Gezahltes ab und vergleicht mit dem Prozentsatz, damit eine Nachzahlung früh sichtbar wird.
- **Fremde Währung:** Belege mit Betrag und Währung, umgerechnet zum Kurs des Zahltags (Referenzkurse der EZB, änderbar); der Bankimport überspringt solche Umsätze heute. In EÜR, Voranmeldung und DATEV-Export nur der Euro-Betrag.
- **Zusammenfassende Meldung:** Umsätze mit Reverse Charge an Firmen in der EU je USt-IdNr. und Zeitraum, als CSV für den Import im Portal des Bundeszentralamts für Steuern. Frist am 25. des Folgemonats im Kalender. Heute nur ein Hinweis in der Hilfe.
- **Ausfüllhilfe für die Jahreserklärungen, jedes Jahr:** Die Seite „Steuererklärung“ kennt die Zeilen der Anlage EÜR 2025 und 2026 und der Umsatzsteuererklärung 2026 (`src/lib/tax-forms.ts`). Für 2027 beide Vordrucke des BMF vergleichen, Zeilen anpassen und das Jahr freischalten. Offen: Anlage AVEÜR je Gerät, Erlöse aus verkauften Anlagen von selbst in Zeile 19.
- **Gewerbesteuer:** Im Steuerprofil Freiberuf oder Gewerbe. Bei Gewerbe Hebesatz der Gemeinde, Freibetrag 24.500 € und Anrechnung auf die Einkommensteuer (§ 35 EStG) in der Rücklage; Vorauszahlungstermine im Kalender.
- **Umsatzsteuer auf private Nutzung:** Gehört zu den Privatanteilen. Wo Vorsteuer gezogen wurde, entsteht auf die private Nutzung Umsatzsteuer, die in die Voranmeldung gehört.
- **Forderungsausfall:** Rechnung als uneinbringlich ausbuchen; die Umsatzsteuer wird in der Voranmeldung korrigiert (§ 17 UStG), vor allem bei Soll-Versteuerung.
- **Hinweise am Beleg:** Geschenke über 50 € je Person und Jahr ohne Abzug und ohne Vorsteuer, wie der Bewirtungshinweis. Bei Rechnungen über 250 € ein leiser Hinweis, wenn Steuernummer oder USt-IdNr. des Lieferanten fehlen, weil sonst die Vorsteuer wackelt.

## Technik

- **Barrierefreiheitsprüfung mit mehreren Workern:** Seit Dezember 2026 laufen die vier Durchgänge in der CI mit 4 Workern parallel (`E2E_WORKERS=4`), lokal weiter nacheinander. Vorher brauchte der Job gut 5 Minuten und bestimmte die Dauer der CI. Offen: Laufzeit über einige Läufe beobachten; wenn es stabil ist, auch andere nur lesende E2E-Dateien parallel laufen lassen.
- **Vorlagen für Issues:** Fehler mit Version und Betriebsart (Docker, NAS, Fly.io, lokal), Wunsch mit Anwendungsfall, damit Meldungen ohne Rückfrage verständlich sind.
