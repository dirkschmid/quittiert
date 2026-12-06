# Funktionen

Was quittiert heute kann, nach Bereichen. Wann etwas dazukam und was dabei zu beachten ist, steht im [`CHANGELOG.md`](./CHANGELOG.md). Betrieb und Technik stehen in [`docs/betrieb.md`](./docs/betrieb.md) und [`docs/entwicklung.md`](./docs/entwicklung.md).

## Überblick & Bedienung
- **Tastenkürzel:** `?` öffnet die Liste aller Kürzel (auch über die Suche und die Hilfe); Strg/⌘ K Suche, Strg/⌘ B Seitenleiste, Strg/⌘ S Speichern, Strg/⌘ Enter Beleg verbuchen, `/` Kundensuche. Die Suche in der Kopfzeile ist ein schmaler Knopf; die Stoppuhr zeigt unter 1536 px das Kundenkürzel.
- **Dashboard:** drei Karten (Netto-Umsatz des Monats mit Vergleich zum Vormonat bis zum selben Tag, Verfügbares Netto aus EÜR-Überschuss minus Steuer-Rücklage minus darin enthaltener Umsatzsteuer, Offene Forderungen), Balkendiagramm Einnahmen/Ausgaben der letzten 6 Monate und „Handlungsbedarf“ (überfällige Rechnungen, Belege zur Prüfung, fällige Abos, Wochenlimit, Sicherung, Entwürfe, USt-Voranmeldung).
- **Laufende Projekte** (Abrechnungs-Wächter): Kontingente aus angenommenen Angeboten als Balken je Abschnitt (ab 80 % Amber, über 100 % Rose), offene Zeiten mit Direktweg in die Monatsabrechnung.
- **Monatsabschluss** (1. bis 10.): Karte für den Vormonat mit automatischen Häkchen (hochgeladene Belege verbucht, Klärung, Bank, Zeiten, Voranmeldung, Rücklage) und „Alle Belege da“ zum Bestätigen, weil quittiert nicht sehen kann, was nie hochgeladen wurde. Monatliche Lieferanten, deren Beleg fehlt, stehen dabei (drei Monate in Folge ein Beleg, im vierten keiner). Links zu offenen Punkten und ruhige Abschlusszeile erst nach deiner Bestätigung.
- **Globale Suche** mit ⌘K bzw. Strg+K über Rechnungen, Angebote, Kunden, Projekte, Belege und Beträge, dazu Schnellaktionen.
- **Wochenlimit für abgerechnete Stunden** (Nebentätigkeit): Einstellung, Karte in der Zeiterfassung, Hinweis im Rechnungseditor und im Dashboard. Stunden einer Rechnung verteilen sich über ihren Leistungszeitraum. Nur Hinweis, keine Sperre.
- **Zähler am Menü:** überfällige Rechnungen, Belege zu prüfen, offene Bankumsätze; eingeklappt als kleine Zahl an der Icon-Ecke.
- **Sicherung nach Zeitplan** (Einstellungen, System): täglich, wöchentlich oder monatlich in einen Ordner (etwa eine NAS-Freigabe), per SFTP (mit gemerktem Server-Schlüssel), WebDAV oder in einen S3-Speicher (AWS, Backblaze B2, Cloudflare R2, Hetzner, MinIO); verschlüsselt im Format von `scripts/backup-crypt.sh`, mit Aufbewahrung (ältere Sicherungen löscht die App), „Jetzt sichern“, „Verbindung prüfen“ und Nachholen verpasster Termine; Zugangsdaten nur in `storage/config/`, nicht in der Datenbank.
- **Sicherung außerhalb des Servers**: zusätzlich nächtlicher, verschlüsselter Abruf über GitHub aus einem privaten Repository, Alarm auf dem Dashboard nach 3 Tagen ohne Sicherung, Status unter Einstellungen, System (`docs/backup.md`).
- **Hilfe & Nachvollziehbarkeit** (`/hilfe`): Steuerbegriffe von A bis Z in einfachem Deutsch und „Wie die App rechnet“ (alle Regeln mit Begründung, früher `/regeln`). Dieselben Erklärungen öffnet das ⓘ neben Feldnamen in der App.
- **Erweiterte Funktionen** (Einstellungen): YAML-Angebote, Altbeleg-Import und Wochenlimit nur bei Bedarf eingeblendet.
- **„Neu“-Menü** in der Kopfzeile für Rechnung, Angebot, Beleg und Kunde.
- **Auf dem Handy:** Tab-Leiste mit Übersicht, Angebote, Rechnungen und „Mehr“ (Punkt, wenn dort etwas wartet), „+“ zum Anlegen. Auf Detail- und Editorseiten eine feste Aktionsleiste über der Tab-Leiste, PDF statt Mini-Vorschau, kompakte Listen, 13-px-Kleintext und größere Tippflächen.
- **Als App installierbar** (PWA): auf dem iPhone über Teilen, „Zum Home-Bildschirm“, danach im Vollbild mit eigenem Icon. PDFs und andere Dateien öffnen dort in einer eigenen Ansicht mit „Schließen“ und „Teilen“ (In Dateien sichern, Mail, AirDrop), statt das App-Fenster zu verlassen.
- **Hell- und Dunkelmodus** in Schwarz und Limette: Hauptaktionen in Fast-Schwarz (dunkel: Limette), Limette als Fläche für die aktive Navigation und die wichtigste Kennzahl; Umschalter als Segmented Control. Einheitliche Fortschrittsbalken (Indigo, ab 80 % Amber, ab 100 % Rose, fertig Emerald), Status als weiche Pillen, Tipps in Sky. Alle Seiten funktionieren ab 390 px Breite; auf dem Smartphone liegt die Navigation in einer unteren Tab-Leiste (Heute, Rechnungen, „+“, Belege, Mehr), Belege fotografierst du direkt mit der Kamera.
- Entwürfe lassen sich direkt in der Übersicht löschen (mit Rückfrage); versendete Angebote werden als abgelehnt markiert, nicht gelöscht.

## Kunden & Projekte
- Kunden (Firma oder Privat) mit Kundennummer, Kürzel, Zahlungsziel, USt-IdNr. und Leitweg-ID für Behörden. Archivieren statt Löschen.
- **Kundenseite** (`/kunden/[id]`): im Jahr in Rechnung gestellt (netto), Offenes und Überfälliges, Zahlungsdauer im Schnitt, die letzten zehn Angebote und Rechnungen, Projekte mit Budget, Kontakt und Notiz; Links zu den nach dem Kunden gesuchten Listen (mit Summe der Treffer). Bearbeiten im Dialog.
- **Projektseite** (`/projekte/[id]`): Budget, Stunden, berechnet (netto laut Rechnungen) und noch nicht abgerechnet, effektiver neben vereinbartem Stundensatz, ein Satz zum Unterschied zwischen Wert der Zeiten und Berechnetem (Nachlass, Pauschale), Zeiten nach Monat mit Abrechnungsstand (Klick bearbeitet bzw. öffnet die Rechnung), Rechnungen des Projekts (anteilig, wenn eine Rechnung mehrere Projekte enthält). Bearbeiten im Projektdialog.
- Prüfung beim Anlegen: Anschrift vollständig, PLZ, E-Mail, Telefon, USt-IdNr.-Format, Leitweg-ID mit Prüfziffer.
- Projekte mit Budget in Stunden oder Euro und Fortschrittsanzeige; Karten mit Berechnetem und effektivem Stundensatz; Hinweis, wie viele pausierte oder abgeschlossene Projekte der Filter ausblendet. Neues Projekt auch über das Plus-Menü.

## Angebote & Rechnungen
- **Listen nach Dringlichkeit:** Rechnungen gruppiert in Überfällig, Offen, Entwürfe, Bezahlt, Storniert (mit Anzahl und Summe), Angebote nach Stand. Fälligkeit als Satz („46 Tage überfällig“) und eine passende Aktion je Zeile.
- Editor mit Live-Vorschau, mehrseitig wie im PDF, aufgebaut in der Reihenfolge des Dokuments (Empfänger, Betreff und Einleitung, Positionen, Bedingungen und Schluss, eingeklappt Weitere Angaben). Vorschau und Editor sind verknüpft: das Feld im Fokus ist in der Vorschau markiert, ein Klick in die Vorschau springt zum Feld; Vorschau breiter oder ausblendbar. Positionen aus dem Leistungskatalog (nach Kategorie gruppiert, mit Suche) oder aus offenen Zeiten; Rabatt und Artikelnummer nur bei Bedarf; Leistungszeitraum mit Schnellwahl „Vormonat“.
- **Entwurf → Festschreiben:** Die Nummer wird erst beim Festschreiben vergeben, danach ist das Dokument gesperrt (GoBD) und als PDF und XRechnung archiviert. Die PDF ist dabei eine ZUGFeRD-Rechnung (PDF/A-3 mit eingebetteter `factur-x.xml`, Profil EN 16931), sobald der E-Rechnung-Check erfüllt ist.
- **Pflichtangaben nach § 14 UStG** werden vor dem Festschreiben geprüft, einschließlich § 14a und Kleinbetragsrechnung (§ 33 UStDV).
- **Englische Angebote und Rechnungen:** Sprache je Dokument und als Kundenstandard; Beschriftungen, Zahlen, Datum, Standardtexte und E-Mail-Text auf Englisch. Textbausteine, Leistungskatalog und Vorlagen-Texte (Einleitung, Schlusstext) mit englischer Fassung über einen Umschalter DE | EN, den deutschen Text als Vorlage daneben; Hinweis „EN fehlt“ in den Listen. Katalog-Positionen kommen im englischen Dokument auf Englisch und tauschen beim Sprachwechsel mit; Rechnungen aus der Zeiterfassung übernehmen die Sprache des Kunden. Die englischen Felder erscheinen erst mit „Dokumente auch auf Englisch“ (Firmendaten), das sich einschaltet, sobald ein Kunde oder Dokument auf Englisch steht.
- **EU Reverse Charge** (Steuerart im Editor, Option beim Kunden): 0 %, Steuerkategorie AE, Pflichthinweis auf Deutsch oder Englisch, beide USt-IdNrn., XRechnung mit `AE`/`VATEX-EU-AE`, auch für Kleinunternehmer.
- **Angebote nachfassen:** Erinnerung im Dashboard 5 Tage vor „gültig bis“ (ohne Gültigkeit 14 Tage nach dem Versand), fertiger Nachfass-Text per Sie auf Deutsch oder Englisch, danach eine Woche Ruhe. Absage mit Grund und Notiz, **Annahmequote** des Jahres mit Volumen und Absagegründen über der Angebotsliste.
- **Angebote in Fassungen:** „Neue Fassung anlegen“ kopiert ein gesendetes oder abgelehntes Angebot als Entwurf; beim Abschließen gilt das alte als „Ersetzt“. Ältere Angebote lassen sich nachträglich mit „Ersetzt durch …“ mit einer späteren Fassung an denselben Kunden verknüpfen, die Verknüpfung lässt sich lösen. Ersetzte Fassungen bleiben unverändert erhalten (GoBD), zählen aber nicht in die Annahmequote. Jede Verknüpfung steht im Protokoll des Angebots.
- Angebot in Rechnung umwandeln, Stornorechnung mit einem Klick und direkt danach eine korrigierte Rechnung als Entwurf (Kunde, Texte, alle Positionen), Status direkt in der Liste ändern.
- **E-Rechnung-Check** (gilt für ZUGFeRD und XRechnung) nur bei Kunden mit Leitweg-ID farbig, sonst leise; fehlt etwas, entsteht eine normale PDF.
- **Zahlungen** und Teilzahlungen; der Status ergibt sich daraus.
- **ZUGFeRD 2.3 / Factur-X** (CII, Profil EN 16931) eingebettet in die Rechnungs-PDF: eine Datei für den Kunden, gegen das Factur-X-Schema geprüft. Versand-Paket und E-Mail-Text legen die XRechnung dann nur noch für Behörden bei.
- **XRechnung 3.0** (UBL) mit Live-Check im Editor und Strukturprüfung der fertigen XML; PDF nach DIN 5008 mit Falzmarken und Folgeseiten. Die Pflicht-Käuferreferenz (BT-10) füllt sich ohne Leitweg-ID selbst (Bestellnummer, Kundennummer oder Rechnungsnummer), damit auch normale Firmenkunden eine XRechnung bekommen.
- **Versenden:** Versand-Paket (ZIP mit PDF und XML) und fertiger E-Mail-Text zum Kopieren, z. B. für Proton Mail.
- **Steuer-Rücklage**: Satz in den Einstellungen mit Voreinstellungen 25 %, 35 % (Standard), eigener Wert oder aus, inklusive Vorschau, erst ab Zahlungseingang; Fenster „Rücklage ansehen“ in der Dashboard-Karte mit „noch zurückzulegen“, Monat, erwarteter Rücklage; neue Einzahlungen per „Betrag zurückgelegt“ (Vorschlag: was noch fehlt), die Summe per „Stand korrigieren“; Hinweis an jeder Rechnung und bei der Zahlung.
- **Altbeleg-Import** (`/altbeleg`): von Hand erstellte, verschickte Rechnungen und Angebote mit Originalnummer und Original-PDF (unverändert archiviert), festgeschrieben, mit Zahlung bzw. Angebotsstatus; Marke „Altbeleg“, Storno wie bei jeder Rechnung.
- Nummern mit eigenem Firmenkürzel: `ABC-R-20261112-0001` (Rechnung), `ABC-A-…` (Angebot), `ABC-S-…` (Storno), je Dokumentart fortlaufend gezählt; Vorlagen in den Einstellungen anpassbar.
- **Einfach oder gegliedert:** Ein neues Angebot ist eine einfache Positionsliste; „In Teile gliedern“ macht ein Projektangebot daraus, „Gliederung auflösen“ wieder eine Liste. Wer meist Projektangebote schreibt, stellt in den Einstellungen „Neue Angebote gegliedert beginnen“ ein.
- **Mehrteilige Angebote:** Teile und Abschnitte (A1, A2 …, Kennungen automatisch), Positionen direkt im Abschnitt, je Abschnitt eine Art (fest, Richtwert, Option, laufend), alles auch ohne YAML; mit Zeitraum, Ergebnis-Box, Hinweisen, Abrechnungsinfo und Abschnittssummen; unverbindliche **Richtwerte** (auch als Pauschale mit Spanne), **Optionen** und **laufende Kosten** außerhalb der Angebotssumme, Abo aus dem Angebot; Kostenhinweise, Konditionen und „nicht enthalten“.
- **Textbausteine für Konditionen** (Einstellungen › Textbausteine), auf Deutsch und Englisch: Grundbestand per Sie inklusive Haftung und Abnahme, in der Ich-Form oder bei Firmen (GmbH, UG …) automatisch in der Wir-Form, eingefügt in der Sprache des Dokuments, beim Sprachwechsel automatisch getauscht, im YAML über ihr Kürzel. Im Editor als **Liste** mit fertigem Text (Platzhalter wie `{zahlungsziel}` schon ausgefüllt), je Punkt bearbeiten, verschieben, entfernen, dazu eigene Punkte.
- **Ich oder wir in allen Kundentexten:** Vorlagentexte, Konditionen, E-Mails, Mahnungen, Nachfass-Text und Storno schreiben per Sie in der Ich-Form (keine Rechtsform, Einzelunternehmen, Freiberufler, e. K.) oder in der Wir-Form (GmbH, UG, GbR …), passend zur Rechtsform in den Firmendaten. Unveränderte Standardtexte wechseln beim Ändern der Rechtsform mit.
- **YAML (Format 3)** für Angebote und Rechnungen aus dem Chat (z. B. Claude): einfach mit Positionen oder gegliedert, Rechnungen mit Leistungszeitraum und optionalem Bezug auf ein Angebot; einfügen oder Datei wählen, Kunde wird gefunden oder angelegt; „Als YAML kopieren“ für den Rückweg ([Format](./docs/angebot-yaml.md)).
- **KI-Assistenten anbinden (MCP)** unter *Einstellungen › KI-Assistenten*: Claude (claude.ai, Claude-App, Claude Code) oder jeder andere Assistent mit MCP liest Kunden, Leistungskatalog, Textbausteine, Angebote mit Abschnitten, offene Rechnungen, Umsatz, Steuer-Rücklage und Kontingente, holt sich das YAML-Format selbst, prüft Entwürfe wie die Import-Vorschau und legt Angebote und Rechnungen als Entwurf an (Link zum Entwurf, Marke „von … angelegt“). Eigener Schlüssel je Zugang, jederzeit sperrbar; festschreiben und versenden bleibt in der App.
- **Leistungsangebot** als PDF: Übersicht, Teile je Seite, Abschnitte mit Stundenkontingent, Tagessatz, Pauschale oder Richtwert, Kostenübersicht, Anmerkungen, „Nicht enthalten“.
- **Teil- und Monatsabrechnung** aus mehrteiligen Angeboten: einzelne Abschnitte übernehmen oder einen Monat abrechnen (Zeiten aus der Zeiterfassung je Projekt einem Abschnitt zuordnen, gemerkt pro Angebot), Pauschalen ganz oder anteilig, Abrechnungsstand je Abschnitt (Kontingent, Anteil).
- **Wiederkehrende Rechnungen** (Abos, Retainer): monatlich, quartalsweise, jährlich, als Entwurf oder direkt festgeschrieben, mit Fälligkeits-Banner.
- **Mahnwesen:** Zahlungserinnerung, 1. Mahnung, letzte Zahlungsaufforderung als PDF im Vorlagen-Design, mit Mahnhistorie und Mahntext zum Kopieren.

## Layoutdesigner (`/vorlagen`)
- Logo, Farben (Primärfarbe für Kopf, Titel und Linien; Akzentfarbe für den Gesamtbetrag in jeder Variante, zu helle Töne dort automatisch lesbar abgedunkelt; acht geprüfte Farbschemata), Schrift (Modern Sans, Klassisch Serif, Technical Mono, Roboto Mono, Neutral Sans; eine Schrift je Vorlage), Infoblock, Spalten, Texte, Fußzeile.
- Vorschau als Rechnung, Angebot oder mehrteiliges Angebot.
- Fußzeile als „Spalten“ oder „Editorial Mono“ (Akzentbalken, Mono-Raster mit Kontakt, Steuer- und Bankdaten), Preset „Editorial Mono“.
- Fünf Design-Varianten als kompakter Mini-Seiten-Picker: **Studio Clean**, **Editorial Mono**, **Leiste** (Angaben in einer getönten Leiste, SEPA-GiroCode neben der Summe), **Kopfband** (Farbband mit Logo, Gesamtbetrag farbig hinterlegt), **Akzent** (großer Titel mit Strich in der Akzentfarbe). Farben bleiben beim Wechsel erhalten. Tabellenabstände luftig oder kompakt.

## Belege
- Upload von PDF und Bildern, Texterkennung offline; Fotos werden vorher aufbereitet (Zettel ausschneiden, Tisch daneben weg, Schatten ausgleichen, lange Kassenzettel in lesbarer Größe), das Vorschaubild zeigt nur den Zettel; Vorschläge für Lieferant, Datum, Beträge und Kategorie, mit Begründung („weil der Lieferant ‚Adobe‘ enthält“).
- **Lieferanten-Gedächtnis:** Kategorie (und Steuersatz, wenn der Beleg keinen hat) wie bei den letzten Belegen desselben Lieferanten, Namen tolerant verglichen; bei Geschäftsessen der letzte Anlass per Klick.
- **Kategorien in Alltagssprache** mit Beispielsatz: 12 häufige zuerst, der Rest unter „Weitere“; SKR03-Konten bleiben im Hintergrund.
- **Hinweise zu Stolpersteinen:** Reverse Charge auf ausländischen Rechnungen, Geräte über 800 € (Abschreibung), Tanken neben der Kilometerpauschale, private Versicherungen, Privatanteil bei Telefon und Internet, Geschäftsessen mit Pflichtangaben, Geschenke an Kunden (eigene Kategorie, Grenze 50 € je Person und Jahr, Empfänger notieren) Anlass und Gäste.
- **Klärungsbedarf:** unsichere Belege mit Notiz parken, ohne Kategorie; eigener Filter und Hinweis im Dashboard.
- **E-Rechnungen** (XRechnung als XML in UBL oder CII, ZUGFeRD/Factur-X als PDF) werden exakt aus der Struktur gelesen, mit Prüfung der Summen, lesbarer Ansicht und XML-Quelltext.
- Netto/Vorsteuer-Aufteilung, mehrere Steuersätze pro Beleg, als bezahlt markieren.

## Anlagen und Abschreibungen (`/anlagen`)
- **Als Anlage erfassen** am Beleg über 800 €: Der Kaufpreis (netto, als Kleinunternehmer brutto) zählt nicht sofort als Ausgabe, sondern als Abschreibung (AfA) über die Nutzungsdauer; die Vorsteuer bleibt sofort abziehbar.
- **Lineare AfA, monatsgenau** ab dem Anschaffungsmonat, auf den Cent genau über alle Jahre; **Computer, Peripherie und Software** laut BMF mit einem Jahr, voll im Anschaffungsjahr. Nutzungsdauern aus der AfA-Tabelle zur Auswahl (Smartphone, Foto- und Videotechnik, Büromöbel, Pkw) oder selbst angeben.
- **Gerät aus Privatbesitz einlegen:** Einlagewert nach § 6 Abs. 1 Nr. 5 EStG live berechnet (Kaufpreis abzüglich der Zeit bis zur Einlage, höchstens der Zeitwert; älter als drei Jahre: Zeitwert); bei 0 € sagt die App das, statt etwas anzulegen.
- **Abgang:** verkauft (Erlös über eine Rechnung in der App, damit die Umsatzsteuer stimmt), privat entnommen (Zeitwert als Einnahme) oder ausgemustert; AfA bis zum Abgangsmonat, Restbuchwert als Ausgabe, zurücknehmbar.
- **Steuer-Paket und DATEV:** Anlagenverzeichnis je Zeitraum als CSV (wie Anlage AVEÜR: Anfangswert, Zugang, AfA, Abgang, Endwert); im DATEV-Export geht der Beleg einer Anlage auf das Anlagekonto (0490, Pkw 0320), dazu AfA (4830), Einlage (1890), Abgang (2310) und Entnahme (1800 an 8920).
- **Anlagenverzeichnis** mit AfA und Restwert je Jahr, Link zum Beleg; AfA als eigene Zeile in der EÜR mit Drilldown, auch in Dashboard und verfügbarem Netto. Anlegen und Entfernen stehen im Änderungsprotokoll; der Beleg einer Anlage lässt sich nicht löschen.

## Fahrten (`/fahrten`)
- Betriebliche Fahrten mit dem privaten Auto: Start, Ziel, Zweck, Datum, Kilometer, Satz (Standard 0,30 € je km), Betrag live.
- Eigenbeleg als PDF mit fortlaufender Nummer `EB-JJJJ-0001`, archiviert mit SHA-256 und verbucht auf SKR03 4673 ohne Vorsteuer, damit direkt in der EÜR. Danach festgeschrieben (Trigger).

## Bankabgleich
- Import von CAMT.053 und Bank-CSV, fest eingebaut für Sparkasse, Volksbank/VR, ING, DKB, Commerzbank, Deutsche Bank, Fyrst, Postbank, comdirect, N26, Kontist, Qonto, Vivid, Holvi, Revolut Business, Wise und PayPal.
- **Jede andere Bank:** unbekannte CSV-Formate in „Spalten zuordnen“ selbst zuordnen, mit Vorschau vor dem Import und Einstellungen für Kopfzeile, Trennzeichen, Zeichensatz, Datum und Dezimalzeichen; als **Bankprofil** gemerkt und beim nächsten Import an der Kopfzeile erkannt (*Einstellungen › Bankprofile*). „Zuordnung prüfen“ ersetzt einen falsch gelesenen Import, „Zurücknehmen“ entfernt einen Import, solange nichts daraus zugeordnet ist.
- Automatische Zuordnung zu Rechnungen und Belegen mit Trefferstufen, Sammelbestätigung, Teilzahlungen.

- **Beleg direkt aus dem Bankabgleich:** an offenen Abbuchungen hochladen (Betrag und „bezahlt am“ aus dem Umsatz, sofort zugeordnet) oder „Kontoauszug genügt“ für Gebühren ohne eigenen Beleg; Dashboard zeigt Abbuchungen ohne Beleg.
## Zeiterfassung
- **Projekte** mit eigenem Menüpunkt unter Stammdaten (`/projekte`), auf der Kundenseite und aus der Auswahl „Kunde / Projekt“ der Zeiterfassung. Beim Filter auf ein Projekt zeigt die Zeiterfassung dessen Budget mit Warnung ab 80 %.
- Stoppuhr in der Kopfzeile, die bei Seitenwechseln und in mehreren Tabs weiterläuft.
- Schnellerfassung, Filter, Abrechnung offener Zeiten mit einem Klick.

## Steuern & Berichte (`/berichte`)
- **Steuerprofil:** Kleinunternehmer (§ 19 UStG) oder Regelbesteuerung (Ist/Soll, monatlich/vierteljährlich), jeweils mit „Woher weiß ich das?“. Rechnungen, PDF und XRechnung passen sich an; alte Rechnungen behalten ihren Status. Als Kleinunternehmer verschwinden Vorsteuer-Felder, Kennziffern und Reverse Charge aus dem Alltag.
- **Kleinunternehmer-Monitor:** Umsatzgrenzen 25.000 € (Vorjahr) und 100.000 € (laufendes Jahr) mit Frühwarnung, auch auf dem Dashboard. Beim Festschreiben rechnet die App vorsichtig vor (eingegangen + offen + diese Rechnung) und bietet bei Überschreitung den Schnellweg zur Regelbesteuerung.
- **Voranmeldung als Datei für Mein ELSTER:** XML für den Import im Formular „Umsatzsteuer-Voranmeldung“ (Datenübernahme › XML-Import), mit Zeitraum, Steuernummer im ELSTER-Format und allen Kennziffern, nach einer Abgabe als Berichtigung (Kz 10); Anleitung in fünf Schritten. quittiert sendet nichts, geprüft und abgesendet wird in Mein ELSTER. Bundesland des Finanzamts in den Einstellungen, Umrechnung der Steuernummer für alle 16 Länder.
- **Abgegebene Voranmeldung festhalten:** Versionen (Erstmeldung, Berichtigungen), spätere Abweichungen mit Drill-down und Dashboard-To-do, Rückfrage vor Änderungen in gemeldeten Zeiträumen.
- **Änderungsprotokoll** für verbuchte Belege und Zahlungen (wann, wo, alt und neu), unveränderbar.
- **Umsatzsteuer-Voranmeldung:** Klartext („Deine Umsätze zu 19 %“) mit der ELSTER-Kennziffer klein daneben (81, 86, 66, 83 und 0-%-Kennziffern), Kopier-Knopf; Hinweis, wenn noch Belege unverbucht sind.
- **EÜR** nach Zufluss und Abfluss mit Kategorien, 70-%-Regel für Bewirtung und Vorjahresvergleich; Zeilennummern der Anlage EÜR und Konten nur im Export.
- **Umsatzsteuer-Zahlungen in der EÜR** (Regelbesteuerte): Zahlung ans Finanzamt (Zeile 58) und Erstattung (Zeile 18), erfasst an der abgegebenen Voranmeldung, gebucht aus dem Bankabgleich (private Steuern wie die Einkommensteuer werden nicht vorgeschlagen) oder unter der EÜR als Jahreserklärung bzw. Sondervorauszahlung; Liste aller Zahlungen eines Zeitraums mit Löschen, jeder Eintrag im Änderungsprotokoll; 10-Tage-Regel zum Jahreswechsel mit Anzeige und änderbarem Jahr; Dauerfristverlängerung als Einstellung (Fristen in Kalender, Dashboard und Berichten einen Monat später); im DATEV-Export auf 1780, 1781 (Sondervorauszahlung) bzw. 1790 (Jahreserklärung).
- Drill-down auf alle Einzelbelege; Export als PDF und CSV.
- **Steuer-Paket als ZIP** für Monat, Quartal oder Jahr: Rechnungen, Belege, EÜR und Buchungsjournal, mit Prüfsummen (SHA-256) je Datei und Hinweis auf die Aufbewahrungsfristen im LIESMICH.
- **Termine als Kalender-Abo** (Einstellungen › Kalender): Umsatzsteuer-Voranmeldung, Monatsabschluss, fällige Rechnungen und auslaufende Angebote in Apple-, Google- oder Outlook-Kalender, ohne Beträge, mit Erinnerung; Link jederzeit erneuerbar.
- **DATEV-Export** (EXTF 700) für Rechnungen und Belege.

- **Auswertungen** (*Berichte › Auswertungen*): Kunden mit Anteil, Vorjahr und Zahlungsmoral (Tage bis zur Zahlung, pünktlich, überfällig) samt Hinweis auf Klumpenrisiko; Ausgaben nach Kategorie oder Lieferant mit Vorjahr; effektiver Stundensatz je Projekt; Angebotssumme gegen Abgerechnetes und Angebote je Quartal mit Annahmequote, Antwortzeit und Absagegründen. Jede Zeile öffnet die Belege dahinter.
- **Jahresabschluss** (Reiter *Berichte › Jahresabschluss*): Checkliste aus den Daten (Belege, Klärung, Bank, Entwürfe, Zeiten, alle Voranmeldungen) plus Punkte zum Abhaken (alle Belege des Jahres da, mit Lücken monatlicher Lieferanten; im ersten Jahr Geräte aus Privatbesitz eingelegt, mit Knopf direkt zur Einlage; Privatanteile; Offene Posten), „Jahr abschließen“ und wieder öffnen; das Jahr in Zahlen; Steuer-Paket, EÜR als PDF und DATEV-Export an einem Ort; Karte im Dashboard vom 1. Dezember bis Ende Juli.
- **Offene Posten zum Stichtag** als CSV: offene Forderungen (mit Teilzahlungen und Stornos bis zum Stichtag) und unbezahlte Belege, für Excel und die Steuerberatung.

## Einstellungen
- Firmendaten, Steuernummern, Finanzamt, Bankverbindung, Standards (Zahlungsziel, Stundensatz), Nummernkreise, DATEV-Nummern, Leistungskatalog mit Kategorien.

## Betrieb
- **Einrichtung im Browser:** Eine neue Installation braucht keine `.env`. Beim ersten Aufruf Passwort festlegen, abgesichert mit einem Einrichtungs-Code aus dem Server-Protokoll oder selbst gewählt per `SETUP_CODE`; danach „Erste Schritte“ im Dashboard (Firmendaten, Steuern, Bankverbindung, Rechnungsvorlage, Sicherung), die sich selbst abhaken.
- **Mit Beispieldaten ausprobieren:** In einer leeren Installation lädt ein Klick die ausgedachte Muster Digital GmbH mit Rechnungen, Belegen und Zeiten. Ein Hinweisband bleibt sichtbar, „Beispieldaten entfernen“ löscht danach alles und startet leer; Passwort und Sicherungseinstellungen bleiben. Laden geht nur, solange nichts eingetragen ist, Entfernen nur mit der Markierung vom Laden.
- **Selbst betreiben mit Docker:** `docker-compose.yml`, fertiges Image für Intel und ARM (GitHub Container Registry) mit Release je Version, Anleitung ohne Fachjargon (`docs/selbst-hosten.md`).
- **Hinweis auf neue Versionen** in der Seitenleiste und unter *Einstellungen → Datensicherung & System*, mit Anleitung zum Aktualisieren; einmal am Tag, abschaltbar.
- **Anmeldung** mit Passwort (Einzelbenutzer), Schutz aller Seiten und Schnittstellen, Abmelden in der Sidebar.
- **Versionsanzeige** in der Sidebar und unter *Einstellungen → Datensicherung & System* (Version, Build, Erstellungszeit).
- **Datensicherung** per Klick (Datenbank, Belege, Archiv als ZIP) und Systemzustand unter *Einstellungen → Datensicherung & System*.
- **Automatisierte Tests:** Unit- und Integrationstests (Vitest), End-to-End-Durchläufe (Playwright), darunter „Erste zehn Minuten“ gegen eine frische Installation ohne Passwort und ohne Daten, CI auf GitHub.
- **Sanfte Bewegung:** Seitenwechsel, Platzhalter zu Inhalt, Dashboard, Kopieren, Tab-Leiste am Handy. Ruhig und kurz (120 bis 300 ms), ohne neue Bibliothek, mit Rücksicht auf „weniger Bewegung“ im Betriebssystem.
- **Barrierefreiheit:** Jede Hauptseite wird in der CI nach WCAG 2.2 AA geprüft (axe), hell und dunkel, Desktop und Smartphone.
- Alle Daten liegen lokal in `storage/` (Datenbank, Uploads, Archiv) und landen nie im Git-Repository.
- `npm install && npm run setup && npm run dev` reicht für eine neue Installation.
- **Sichere Updates:** Vor jedem Produktionsstart wird die Datenbank automatisch gesichert, dann migriert; Docker-Image für Server und NAS.
- **Betrieb auf Fly.io** (Frankfurt, unter 5 $/Monat) mit einem Befehl (`npm run deploy:fly`), nächtliche Sicherung auf das eigene NAS.
- **Ohne Technik einrichten:** Anleitung nur im Browser bei Sliplane (Berlin, Server in Deutschland, tägliche Sicherung des Speichers), mit den nötigen Werten für andere Anbieter wie Nodion (`docs/einrichten-ohne-technik.md`). Läuft quittiert bei Sliplane, zeigen Einrichtung und Update-Hinweis die passenden Schritte dort statt Docker-Befehlen.
- **Demo-Modus** (`DEMO=1`): öffentliche Vorführung mit Beispieldaten, ohne Anmeldung, beim Start und jede Nacht zurückgesetzt, Sicherung nach Zeitplan und KI-Zugang abgeschaltet, Schutz gegen versehentliches Löschen echter Daten. Anleitung für Fly.io und Render in `docs/demo.md`, öffentliche Demo unter https://quittiert-latest.onrender.com. Optional anonyme Nutzungsstatistik (Umami, ohne Cookies, nur mit `DEMO_ANALYTICS_ID`) und „Rückmeldung geben“ als GitHub-Formular.
- **Deployment auf eigene Linux-Server** (`npm run deploy:nas`), ohne Test- oder Beispieldaten.

## Noch nicht vorhanden
Was geplant ist, steht in der [`ROADMAP.md`](./ROADMAP.md).
