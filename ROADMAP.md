# Roadmap

Woran an quittiert gearbeitet wird und was danach kommen soll. Die Roadmap ist ein Plan, kein Versprechen: Reihenfolge und Umfang können sich ändern, vor allem durch Rückmeldungen. Was schon fertig ist, steht in [`FEATURES.md`](./FEATURES.md), was sich wann geändert hat im [`CHANGELOG.md`](./CHANGELOG.md). Ausarbeitungen zu den einzelnen Vorhaben stehen in [`docs/planung.md`](./docs/planung.md).

Wünsche und Fehler gern als [Issue](https://github.com/dirkschmid/quittiert/issues). Was mehrere Leute brauchen, rückt nach oben.

## Leitlinien

- **Für Selbstständige mit EÜR** in Deutschland, als Kleinunternehmer oder mit Umsatzsteuer. Nicht für Bilanzierung, Lohnabrechnung oder Teams.
- **Selbst betrieben:** Die Daten liegen bei dir, auf Rechner, Server oder NAS. Einen gehosteten Dienst für andere wird es nicht geben.
- **Einfacher Weg zuerst:** Die üblichen Fälle funktionieren ohne Einstellungen. Spezialfunktionen erscheinen erst, wenn man sie nutzt.
- **Nachvollziehbar statt automatisch:** Die App rechnet und schlägt vor, festgeschrieben und abgegeben wird von dir.

## Weg zu 1.0

1.0 ist ein Versprechen: Updates übernehmen deine Daten verlustfrei aus jeder früheren 1.x-Version, und Datenformat, Exporte und Abläufe ändern sich nicht ohne Vorwarnung. Bis dahin zählt die Version einfach weiter, auch über 0.99 hinaus (0.100, 0.101 …), und zwar je Release, nicht je Änderung. Die Nummer ist kein Countdown. 1.0 kommt, wenn diese Punkte erfüllt sind:

- [ ] **Ein ganzes Steuerjahr mit quittiert:** alle Voranmeldungen, Jahresabschluss und die EÜR, die so beim Finanzamt landet. Als Erstes das Jahr 2026.
- [ ] **Andere nutzen es:** mindestens eine Handvoll Selbstständige, die quittiert ohne Hilfe eingerichtet haben und dabeibleiben.
- [ ] **Updates aus alten Versionen erprobt:** von einer deutlich älteren Version direkt auf die aktuelle, und eine Sicherung tatsächlich zurückgespielt.
- [ ] **Die Wege zum Finanzamt und zum Kunden in echt bestätigt:** Voranmeldung per Datei in Mein ELSTER, ZUGFeRD-Rechnungen von Kunden problemlos verbucht.
- [ ] **Ein Blick von außen:** Eine Steuerberaterin oder ein Steuerberater hat Steuer-Paket und EÜR angesehen, ohne grundsätzliche Einwände.
- [ ] **Ruhe im Fundament:** einige Monate ohne grundsätzliche Änderungen an Datenmodell und Exporten.

## In Arbeit

- **Installieren ohne Technikwissen.** Seit 0.87 gibt es eine Anleitung nur im Browser bei einem europäischen Anbieter, mit dauerhaftem Speicher und Sicherung. Als Nächstes mit Selbstständigen ohne Technikhintergrund ausprobieren und die Stolperstellen glätten. [Details](./docs/planung.md#installieren-ohne-technikwissen)

- **Bedienung aus einem Guss.** Jeder Bereich kommt nacheinander auf den Prüfstand, am Handy und am großen Bildschirm getrennt: Was braucht man hier wirklich, sieht man jede Möglichkeit, verhält sich Gleiches gleich? Maßstab sind anerkannte UX- und UI-Regeln und die [`DESIGN_PRINCIPLES.md`](./DESIGN_PRINCIPLES.md). [Stand je Bereich](./docs/planung.md#bedienung-aus-einem-guss)

## Als Nächstes

- **quittiert als Mac-App.** Herunterladen, öffnen, loslegen: die Daten liegen auf dem eigenen Mac, gesichert in einen Ordner wie iCloud Drive. Belege vom Handy kommen über einen Eingangsordner in iCloud Drive mit fertigem Kurzbefehl zum Scannen, im WLAN auch per QR-Code. Zuerst ein Prototyp zum Testen, danach signiert und mit automatischen Updates. Windows später. [Details](./docs/planung.md#quittiert-als-mac-app)

## Später

- **Budget je Monat** für Wartung und Betreuung, auf Wunsch mit Übertrag ungenutzter Stunden, statt eines Gesamtbudgets für das ganze Jahr. [Details](./docs/planung.md#projekte-ausbauen)
- **Bankumsätze automatisch abrufen**, zuerst über die Schnittstelle einzelner Banken, FinTS nur bei großer Nachfrage. [Details](./docs/planung.md#bankumsätze-automatisch-abrufen)
- **Privatanteile berechnen:** private Nutzung von Auto, Telefon und Internet als Entnahme in der EÜR, statt sie nur im Jahresabschluss abzuhaken.
- **Wiederkehrende Ausgaben** wie Miete, Hosting und Abos als Vorlage, die jeden Monat einen Beleg erwartet, danach eine **Liquiditätsvorschau**.
- **Berichte verfeinern:** Vorjahr je EÜR-Zeile, Monatsbalken im Dashboard bis zu den einzelnen Buchungen. [Details](./docs/planung.md#feinschliff-an-den-berichten)
- **Benachrichtigungen** per E-Mail oder Push: zuerst, wenn eine Sicherung fehlschlägt oder ausbleibt, danach zu überfälligen Rechnungen, Voranmeldung und auslaufenden Angeboten. [Details](./docs/planung.md#benachrichtigungen)
- **Belege per „Teilen“** vom iPhone oder Mac direkt in die App, Upload ganzer Ordner.
- **E-Mail-Versand aus der App** statt Paket und Text für das eigene Postfach.
- **AfA-Wahlrechte:** Sammelposten und degressive Abschreibung.
- **Umzug aus anderer Buchhaltungssoftware:** Rechnungen, Belege und Kontakte übernehmen, je Jahr mit Abgleich.
- **Vollständiger Export in offenem Format**, damit ein Wechsel jederzeit möglich ist.
- **Lesezugang für die Steuerberatung**, der nur lesen und exportieren kann. Braucht mehrere Benutzer und ist deshalb ein eigenes Vorhaben.
- **Einkommensteuer-Vorauszahlungen:** Beträge aus dem Bescheid hinterlegen, die vier Termine in Kalender und Dashboard, die Rücklage rechnet damit statt nur mit einem Prozentsatz. [Details](./docs/planung.md#steuern-über-die-voranmeldung-hinaus)
- **Belege in fremder Währung**, etwa Abos in US-Dollar: Betrag in Euro zum Kurs des Zahltags, auch im Bankimport. [Details](./docs/planung.md#steuern-über-die-voranmeldung-hinaus)
- **Mehr für Selbstständige mit Umsatzsteuer**, je nach Rückmeldung: Zusammenfassende Meldung als Datei für das Bundeszentralamt für Steuern, Gewerbesteuer für Gewerbetreibende, Umsatzsteuer auf private Nutzung, Forderungsausfall, Hinweise zu Geschenken und zu fehlenden Pflichtangaben in Eingangsrechnungen. [Details](./docs/planung.md#steuern-über-die-voranmeldung-hinaus)

## Nicht geplant

- **Gehosteter Dienst:** quittiert bleibt Software zum selbst Betreiben.
- **Bilanzierung und Lohnabrechnung:** Dafür gibt es passendere Werkzeuge.
- **Direkte Übermittlung an ELSTER über ERiC:** Hersteller-Registrierung, native Bibliothek je Plattform und jährliche Pflicht-Updates stehen in keinem Verhältnis zu vier bis zwölf Meldungen im Jahr.

## Erledigt

| Version | Meilenstein |
|---|---|
| 0.116 | Ansprache per Sie oder Du und eigene Anrede je Kunde, Rechnungen übernehmen die Anrede aus dem Angebot |
| 0.115 | Sicherung in der App zurückspielen, mit Vergleich vorher und aufgehobenem Stand danach, auch auf einem neuen Server |
| 0.114 | Teile und Abschnitte am Handy anlegen, Altbelege mit normalen Feldern übernehmen, Hauptaktionen überall am selben Platz, einfachere Hilfe |
| 0.113 | Abschläge ohne Zahlungsplan mit Stand je Abschlag, korrigierte Rechnungen zählen weiter am Angebot und belegen ihre Zeiten |
| 0.112 | Ausfüllhilfe für die Steuererklärung: Anlage EÜR und Umsatzsteuererklärung Zeile für Zeile, zum Kopieren in Mein ELSTER |
| 0.111 | Homeoffice-Tage mit Kalender und Vorschlägen aus der Zeiterfassung, als Tagespauschale in EÜR, Steuer-Paket und Jahresabschluss |
| 0.110 | Einkäufe mit Reverse Charge in der Umsatzsteuer-Voranmeldung und in der Datei für Mein ELSTER, EÜR-Zeilen nach dem Vordruck 2026 |
| 0.109 | Rechnungen und Angebote direkt im Dokument schreiben, am Handy Schritt für Schritt: neue Ansicht ist Standard |
| 0.108.2 | Rückfrage bei ungespeicherten Änderungen überall, Fehlerhinweise verschwinden mit der Korrektur, jede Seite beginnt oben |
| 0.108.1 | Beleg am Handy: Zurück und Status oben, Original im Vollbild, größerer Zurück-Knopf auf allen Seiten |
| 0.108 | Bedienung aus einem Guss in allen Bereichen, Rechnungen und Angebote am großen Bildschirm direkt im Dokument schreiben (zum Ausprobieren), „Als versendet markieren“ |
| 0.107.1 | Rechnung am Handy: Bausteine, Leistungskatalog und Belege auf eigener Seite wählen, Datumsfelder untereinander, größere Felder |
| 0.107 | Rechnung am Handy Schritt für Schritt (zum Ausprobieren), Belege als Position weiterberechnen, Belege in fremder Währung erkennen, Mengen ab 1.000 richtig berechnet |
| 0.106.2 | Belege verbuchen, auch wenn nur der Bruttobetrag erkannt ist, Speichern führt zur Übersicht, deutsche Fehlerseite mit eigenem zweiten Versuch |
| 0.106.1 | Lesbare PDFs mit wenigen bekannten Wörtern werden wieder über ihre Textebene gelesen statt per OCR |
| 0.106 | Dashboard mit Handlungsbedarf zuerst, leichtere Bedienung am Handy und per Tastatur, PDFs mit kaputter Textebene per OCR, Teilrechnungen behalten Kennungen |
| 0.105.2 | Anleitungsbilder hell und scharf in doppelter Auflösung als WebP |
| 0.105.1 | Wert der Zeiten auf der Projektseite ohne Cent-Abweichung (erst die Summe wird gerundet) |
| 0.105 | Zahlungsplan im Angebot mit Abschlagsrechnungen und Schlussrechnung (Abzug nach § 14 Abs. 5 UStG), Erinnerung im Dashboard, Stand auf der Projektseite, Anleitungen auf der Hilfe-Seite, Layout-Editor auf dem iPhone |
| 0.104 | Von, Bis und Dauer passen immer zusammen (Rundung schiebt das Ende mit), Start, Ende und Dauer gekoppelt im Formular, Kontingente mit klaren Stufen |
| 0.103 | Zeiten runden nach einer Regel (Schritt und Richtung), „ausgeschöpft“ bei genau erreichtem Kontingent |
| 0.102 | Optionen aus dem Angebot beauftragen (beim Annehmen, später am Angebot, beim Abrechnen), Dashboard ohne unbeauftragte Optionen, Webseite mit einheitlichem Menü |
| 0.101 | Alle 22 Anleitungen „So geht’s“ nach Bereichen, verlinkt in der App und auf der Webseite; laufende Projekte oben im Dashboard; Leistung nur ohne Abschnitt im Angebot |
| 0.100 | Anleitungen „So geht’s“ mit Bildern aus den Demo-Daten, Steuer-Paket als sortierte Ablage mit Übersicht, DATEV-Export mit Belegen, Zeit auf Pauschalen intern |
| 0.99 | Projekt und Angebot verbunden (Budget, Zeiten je Abschnitt mit Satz aus dem Angebot, Stand für den Kunden), ein Knopf „Abrechnen“, Einrichtung in vier Schritten mit Arbeitsweise, Abos und Anlagen als Reiter, Kundenseite nach Stand |
| 0.98 | Anmeldeprotokoll mit Hinweis auf Fehlversuche, Bremse gegen Durchprobieren repariert, mit einem Klick zu blitz.cloud |
| 0.97 | Im ersten Jahr fragt der Jahresabschluss nach Geräten aus Privatbesitz, Geschenke an Kunden als eigene Kategorie mit 50-€-Grenze |
| 0.96 | Neues Aussehen in Schwarz und Limette, aufgeräumtes Menü mit eigenem Punkt für Projekte, Bereichsreiter statt Filteroptik, Stoppuhr auf allen Geräten, ich oder wir in Kundentexten nach Rechtsform, „Alle Belege da“ im Monats- und Jahresabschluss |
| 0.95 | Auswertungen: Kunden mit Zahlungsmoral, Ausgaben, effektiver Stundensatz, Angebote im Verlauf. Kunden- und Projektseiten, Budget in der Zeiterfassung |
| 0.94 | Jahresabschluss mit Checkliste, Offene Posten zum Stichtag als CSV |
| 0.93 | Besser lesbar auf dem Handy: Aktionsleiste unten, PDF statt Mini-Vorschau, kompakte Listen, größere Schrift und Tippflächen |
| 0.92 | Bankimport für jede Bank: Spalten selbst zuordnen, Bankprofile, neun weitere Banken fest eingebaut |
| 0.91 | Rechnungen als ZUGFeRD: die PDF ist zugleich die E-Rechnung |
| 0.90 | Voranmeldung als Datei für Mein ELSTER: einlesen statt abtippen, auch als Berichtigung |
| 0.89 | Angebote in neuen Fassungen, auch nachträglich verknüpft; die Annahmequote zählt nur die letzte Fassung |
| 0.86 | Mit Beispieldaten ausprobieren und mit einem Klick leer starten |
| 0.85 | Online-Demo mit Rückmeldung und anonymer Nutzungsstatistik |
| 0.84 | Online-Demo verlinkt, Fotos von Kassenzetteln besser erkennen, Belege auf dem Handy bedienbar |
| 0.83 | Demo-Modus für eine öffentliche Demo, jede Nacht frisch |
| 0.82 | Steuer-Rücklage: Einzahlungen eintragen statt Summe |
| 0.81 | Sicherung ohne GitHub: nach Zeitplan auch per SFTP, WebDAV und in S3-Speicher |
| 0.80 | Sicherung nach Zeitplan in einen Ordner, verschlüsselt |
| 0.79 | Öffentliches Repository, erstes Release mit Docker-Image, Landingpage. Vorlagen-Farben überarbeitet |
| 0.78 | Englische Dokumente durchgehend, Leistungskatalog auf Englisch |
| 0.77 | Dauerfristverlängerung, Zahlungen ans Finanzamt vollständig |
| 0.75 | EÜR vollständig: Umsatzsteuer-Zahlungen und Erstattungen mit 10-Tage-Regel |
| 0.72 bis 0.73 | Anlagen und Abschreibungen, Aufbewahrungsfristen im Steuer-Paket |
| 0.70 bis 0.71 | KI-Assistenten per MCP anbinden, Konditionen als Liste, einfacher Weg für einfache Angebote |

Alles davor und jede Änderung im Einzelnen: [`CHANGELOG.md`](./CHANGELOG.md).
