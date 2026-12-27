# Changelog

Alle Änderungen an quittiert, neueste zuerst. Jede Version listet, was neu ist, was sich geändert hat, was behoben wurde und was du dazu wissen solltest. Den Funktionsumfang im Überblick findest du in [`FEATURES.md`](./FEATURES.md).

## Unveröffentlicht

**Behoben**
- Im PDF stand die Nummer neben „Rechnung“, „Angebot“ und „Stornorechnung“ etwas höher als der Titel. Jetzt stehen beide auf einer Linie, wie in der Vorschau. Bereits festgeschriebene Dokumente bleiben unverändert.

## 0.116.0 · 27.12.2026 · Per Sie oder per Du

Dokumente und E-Mails sprechen deine Kunden so an, wie du es tust.

**Neu**
- **Per Sie oder per Du:** Beim Kunden stellst du die Ansprache einmal ein, auf Wunsch mit eigener Anrede wie „Liebe Anna,“. Danach richten sich neue Angebote, Rechnungen, E-Mail-Texte und Zahlungserinnerungen. Im einzelnen Dokument kannst du sie neben der Anrede ändern. Texte, die du selbst geschrieben hast, bleiben, wie sie sind.

**Verbessert**
- Steht beim Ansprechpartner nur ein Name ohne „Herr“ oder „Frau“, heißt es jetzt „Guten Tag Erika Muster,“ statt „Sehr geehrte Damen und Herren,“. Bereits festgeschriebene Dokumente ändern sich nicht.
- Abschlags- und Schlussrechnungen übernehmen die Anrede aus dem Angebot, ebenso Abos aus einem Angebot.
- Fremdpakete aktualisiert, für die Sicherheitslücken gemeldet waren. Sie betrafen Werkzeuge für Bau, Tests und Datenbank-Updates, nicht die laufende App.

## 0.115.0 · 27.12.2026 · Sicherung zurückspielen

Eine Sicherung holst du jetzt direkt in der App zurück, auch auf einem neuen Server.

**Neu**
- **Sicherung zurückspielen** (Einstellungen › Datensicherung & System): Du wählst die ZIP-Datei, quittiert prüft sie und zeigt sie neben deinem jetzigen Stand, auch welche Rechnungen und Belege darin fehlen. Erst nach deiner Bestätigung werden die Daten getauscht. Dein bisheriger Stand bleibt aufgehoben, „Zurückholen“ macht alles rückgängig.
- Das geht auch mit verschlüsselten Sicherungen, mit Sicherungen aus älteren Versionen und auf einem neuen Server, dort gleich beim Einrichten.

**Behoben**
- Die Anleitung zum Wiederherstellen verlangte Zugriff auf die Dateien des Servers. In Docker und auf Fly.io ging das so nicht.
- Belege zwischen 10 und 15 MB ließen sich nicht hochladen, es erschien nur „Keine Datei übermittelt“.

## 0.114.0 · 26.12.2026 · Angebote am Handy gliedern

Angebote mit Teilen und Abschnitten baust du jetzt auch am Handy, und die ganze App bedient sich einheitlicher.

**Neu**
- **Angebote am Handy gliedern:** Teile und Abschnitte, Optionen, Richtwerte und laufende Kosten legst du jetzt auch am Handy an, ordnest sie mit „Sortieren“ und entfernst sie wieder. Der Stift am Abschnitt öffnet alle Angaben. In Rechnungen mit Abschnitten geht das genauso.

**Verbessert**
- **Alte Rechnungen und Angebote übernehmen** (Altbeleg): Positionen haben jetzt normale Felder statt einer Textzeile mit Trennstrichen, die Summe rechnet mit. Den Kunden legst du direkt dort an, das PDF ziehst du hinein, und fehlt etwas, steht der Hinweis am Feld. Die Umsatzsteuer wählst du je Position, bisher galten immer 19 %.
- **Hauptaktion immer am selben Platz:** „Kunde anlegen“, „Neues Projekt“, „Fahrt erfassen“ und die Knöpfe im Leistungskatalog und bei den Textbausteinen stehen am großen Bildschirm oben rechts, wie „Rechnung schreiben“. Auf Kunden- und Projektseiten liegen die Hauptaktionen am Handy unten beim Daumen.
- **Namen werden am Handy nicht mehr abgeschnitten**, sondern brechen um: Kunden, Projekte, Leistungen, Zeiten und Auswertungen.
- **Einstellungen:** Jede Seite trägt den Namen ihres Bereichs. Die Texte zu Datensicherung und Bankprofilen kommen ohne Technik aus.
- **DATEV-Export** erscheint bei Rechnungen und Belegen erst, wenn du unter Einstellungen › Steuern Berater- und Mandantennummer eingetragen hast.
- **Belege:** Ist alles bezahlt, steht die Liste offen statt zugeklappt. Dasselbe gilt für Rechnungen und Angebote mit nur einer Gruppe.
- **„Wie die App rechnet“** (Hilfe) erklärt nur noch, was du beim Benutzen wissen willst, in einfacher Sprache. Regeln zu Entwicklung und Betrieb sind raus. Ganz unten steht, was quittiert noch nicht kann und wie du heute damit umgehst.
- Zurück-Knopf in der Hilfe und beim Hochladen von Belegen. Leere Seiten bei Abos und Bankprofilen führen direkt weiter. Die Suche zeigt am Handy keine Tastenkürzel mehr.

**Behoben**
- Eine Adresse, die es nicht gibt, zeigte eine leere englische Seite. Jetzt steht dort auf Deutsch, was los ist, und ein Knopf führt zum Dashboard.

## 0.113.0 · 26.12.2026 · Abschläge ohne Zahlungsplan

Abschläge gehen jetzt bei jedem Angebot, und nach Storno und Korrektur stimmt die Abrechnung am Angebot wieder.

**Neu**
- **Abschlag ohne Zahlungsplan:** In jedem festgeschriebenen Angebot steht jetzt die Karte „Abschläge“. „Abschlag stellen“ fragt nach Prozent oder Betrag und Anlass, zeigt, was vom Angebot offen bleibt, und legt den Rechnungsentwurf an.
- **Weitere Abschläge** neben dem Zahlungsplan, und geplante lassen sich beim Stellen anpassen.
- **Stand auf einen Blick:** Das Angebot zeigt je Abschlag, ob er offen, überfällig oder bezahlt ist, und die Summen gestellt, bezahlt und offen.

**Behoben**
- Eine stornierte und korrigierte Abschlagsrechnung verlor die Verbindung zum Angebot, die Schlussrechnung zog sie nicht ab. Jetzt bleibt sie verknüpft. Frühere Korrekturen verknüpft das Update nachträglich. Hast du schon eine Schlussrechnung dazu gestellt, prüf dort die Abzüge.
- **Korrigierte Rechnungen zählen am Angebot:** Nach Storno und Korrektur sah das Angebot aus, als wäre nichts abgerechnet. Jetzt gilt die korrigierte Rechnung, auch für frühere Korrekturen. Wurde das Angebot inzwischen neu abgerechnet, warnt quittiert beim Anlegen der Korrektur. Liegt bei dir noch ein alter Korrekturentwurf, den du nicht mehr brauchst, lösche ihn: Er zählt jetzt am Angebot mit.
- **Stunden nicht mehr doppelt abrechenbar:** Nach einem Storno waren die Zeiten der Rechnung wieder frei und blieben es auch, wenn du sie mit der korrigierten Rechnung neu gestellt hast. Jetzt belegt die Korrektur sie wieder. Stehen sie inzwischen in einer anderen Rechnung, warnt quittiert. Bei Rechnungen, die du vor diesem Update storniert hast, prüf deine offenen Zeiten selbst.
- Rote Knöpfe wie „Löschen“ und „Stornorechnung erstellen“ sind besser lesbar, hell wie dunkel. Der Storno-Dialog ist am Handy linksbündig.
- Gibt es Abschläge, rechnet „Abrechnen“ nicht mehr versehentlich den ganzen Rest ab, ohne sie abzuziehen. quittiert verweist dann auf die Schlussrechnung.
- Eine korrigierte Rechnung nannte ihre stornierte Vorgängerin „Angebot“ und verlinkte ins Leere.

## 0.112.0 · 26.12.2026 · Ausfüllhilfe für die Steuererklärung

Wer die Steuer selbst macht, sieht jetzt Zeile für Zeile, welche Zahl bei ELSTER wohin gehört.

**Neu**
- **Ausfüllhilfe für die Steuererklärung** (Berichte › Jahresabschluss › „Steuererklärung selbst machen“): Zeigt für die Anlage EÜR (2025 und 2026) und die Umsatzsteuererklärung (2026), welche Zahl bei ELSTER in welche Zeile gehört. Ein Tipp kopiert den Betrag, jede Zeile öffnet die Buchungen dahinter.
- **Abschlusszahlung oder Erstattung:** quittiert zieht deine abgegebenen Voranmeldungen von der Umsatzsteuer des Jahres ab. Fehlen Voranmeldungen, Zahlungsdaten oder Belege, steht das über den Zahlen.

**Gut zu wissen**
- Hast du im Jahr zwischen Kleinunternehmer und Umsatzsteuer gewechselt, warnt die Seite: Für solche Jahre stimmen die Zahlen nicht.
- Private Nutzung, Verpflegungspauschalen, Entnahmen und Einlagen kennt quittiert nicht. Die Seite nennt die Zeilen, die du selbst ergänzt.

## 0.111.0 · 24.12.2026 · Homeoffice-Tage

Arbeitstage zu Hause zählen jetzt als Ausgabe in der EÜR, auch wenn du neben einer Anstellung selbständig bist.

**Neu**
- **Homeoffice-Tage** (Belege › Homeoffice): Für jeden Tag, an dem du zu Hause für deine Selbständigkeit gearbeitet hast, zählen 6 € als Ausgabe, höchstens 1.260 € im Jahr. quittiert schlägt Tage mit erfasster Zeit vor, du bestätigst sie im Kalender.
- **Neben einer Anstellung:** Du gibst an, wie viele Homeoffice-Tage du schon im Hauptjob ansetzt, sie gehen von der Höchstzahl ab.
- Die Tage stehen in der EÜR in der amtlichen Zeile (2026: 67, bis 2025: 66), die Liste liegt im Steuer-Paket, und der Jahresabschluss erinnert an offene Tage.

**Gut zu wissen**
- Der DATEV-Export enthält die Tagespauschale nicht, weil es dazu keinen Beleg gibt. Die Liste im Steuer-Paket reicht deiner Steuerberatung.

## 0.110.0 · 24.12.2026 · Reverse Charge in der Voranmeldung

Einkäufe bei Anbietern im Ausland stehen jetzt in der Umsatzsteuer-Voranmeldung, und die EÜR nennt die Zeilen des Vordrucks 2026.

**Neu**
- **Einkäufe mit Reverse Charge** (z. B. Adobe, Google oder Figma aus Irland) stehen jetzt in der Umsatzsteuer-Voranmeldung. Am Beleg wählst du bei 0 % Steuer, ob der Anbieter in der EU sitzt. quittiert trägt die Steuer ein (Kz 46/47 oder 84/85) und zieht sie als Vorsteuer wieder ab (Kz 67), auch in der Datei für Mein ELSTER.
- **Verbuchte Belege mit Reverse-Charge-Vermerk**, bei denen diese Angabe fehlt, nennt der Bericht zur Voranmeldung. Nach dem Ergänzen zeigt quittiert, ob eine abgegebene Voranmeldung berichtigt werden muss.

**Behoben**
- **EÜR 2026:** Vorsteuer steht in Zeile 58, gezahlte Umsatzsteuer in Zeile 59, wie im amtlichen Vordruck 2026. Bisher nannte quittiert die Nummern von 2025. Die Beträge waren richtig.

**Gut zu wissen**
- quittiert rechnet bei Reverse Charge immer mit 19 %. Waren aus dem EU-Ausland, deutsche Rechnungen nach § 13b (z. B. Bauleistungen) und die Steuer von Kleinunternehmern sind nicht enthalten, und der DATEV-Export kennzeichnet diese Belege noch nicht.

## 0.109.0 · 24.12.2026 · Direkt im Dokument schreiben

Rechnungen und Angebote öffnen jetzt immer in der neuen Ansicht, die bisherige bleibt über das Menü erreichbar.

**Verbessert**
- **Rechnungen und Angebote schreibst du jetzt direkt im Dokument**, am Handy Schritt für Schritt. Die neue Ansicht ist ab sofort Standard. Die bisherige erreichst du im Entwurf über „⋯“ › „Zur bisherigen Ansicht“, quittiert merkt sich das je Browser.
- **Leistungskatalog in der neuen Ansicht:** am Handy mit Suche, am großen Bildschirm auch direkt je Abschnitt. Auch Angebote mit nur einem Teil können eine Überschrift bekommen.
- **Anleitungen** für Rechnung, Angebot, Abschläge und Abo zeigen die neue Ansicht.

## 0.108.2 · 24.12.2026 · Nichts geht still verloren

Ungespeicherte Änderungen sind jetzt überall geschützt, und Hinweise in Formularen verschwinden, sobald sie erledigt sind.

**Verbessert**
- **Nichts geht mehr still verloren:** Wer eine Rechnung, ein Angebot, einen Beleg, ein Layout oder Einstellungen mit ungespeicherten Änderungen verlässt, wird jetzt immer gefragt, auch über Menü, Suche und (je nach Browser) die Zurück-Taste. Speichern geht direkt in der Rückfrage.
- **Festschreiben:** Fehlt noch etwas, springt die Seite zum ersten offenen Feld, statt erst nachzufragen. Der Knopf im Angebot heißt „Festschreiben“, denn versendet wird danach.
- **Leere Entwürfe:** „Speichern“ ist erst möglich, wenn etwas eingetragen ist.
- **Fehlerhinweise in Formularen** verschwinden, sobald du das Feld änderst. Auch die Meldung „Da fehlt noch etwas“ bleibt nicht mehr stehen, wenn es geklappt hat.
- **Berichte und Bankabgleich:** kürzere Einleitungen, am Handy ist mehr vom Inhalt zu sehen.

**Behoben**
- **Neues Projekt:** Es ist kein Kunde mehr vorausgewählt. So landet ein Projekt nicht unbemerkt beim falschen Kunden.
- **Einrichtung am Handy:** Die Namen der Schritte laufen nicht mehr ineinander.
- **Meldungen am Handy** verdecken keine Knöpfe mehr, sie stehen über den Leisten am unteren Rand.
- **Seitenwechsel:** Wer ein Stück gescrollt hatte und dann den Bereich wechselte, sah den Titel der neuen Seite teils unter der Kopfzeile. Jetzt beginnt jede Seite oben, „Zurück“ behält die Position.

## 0.108.1 · 24.12.2026 · Belege am Handy

Am Beleg findest du am Handy sofort zurück, und das Original öffnet groß auf Tipp.

**Verbessert**
- **Beleg am Handy:** Zurück, Lieferant und Status stehen jetzt ganz oben und bleiben beim Scrollen sichtbar. Das Original öffnet mit „Ansehen“ über den ganzen Bildschirm, statt klein über dem Formular zu stehen. Auch Fahrtbelege haben einen Weg zurück.
- **Zurück-Pfeil am Handy** ist auf allen Seiten größer und als Knopf erkennbar.
- **E-Rechnung ohne PDF am Handy:** Bezeichnung, Menge und Preis der Positionen sind lesbar, statt aus dem Bild zu laufen.
- **Beleg oder Entwurf verlassen:** Wer mit ungespeicherten Änderungen zurück zur Übersicht geht, wird gefragt.

## 0.108.0 · 24.12.2026 · Bedienung aus einem Guss

Alle Bereiche sind für Handy und großen Bildschirm überarbeitet und verhalten sich gleich. Rechnungen und Angebote schreibst du auf Wunsch direkt im Dokument.

**Neu**
- **Als versendet markieren:** Nach dem Abschicken über dein Mailprogramm hältst du im Dialog „Versenden“ oder direkt an der Rechnung oder am Angebot fest, dass es raus ist, auch mit früherem Datum. Bis dahin ist „Versenden“ die Hauptaktion, und die Liste zeigt „nicht versendet“. Was vor diesem Update festgeschrieben wurde, gilt als versendet.
- **Rechnung am großen Bildschirm direkt im Dokument schreiben** (zuschaltbar im Rechnungsentwurf mit „Ausprobieren“): Ein Klick auf eine Position macht genau diese Zeile zu Feldern, Kunde, Datum und Texte öffnen sich rechts daneben. Positionen verschiebst du am Griff, mit den Pfeiltasten oder per Knopf. Gegliederte Rechnungen haben links eine Übersicht mit Summen, in der du Teile und Abschnitte anlegst und ordnest. „Prüfen“ zeigt das fertige Dokument und was noch fehlt. Zurück geht es über das Menü „Zur bisherigen Ansicht“.
- **Angebote in den neuen Ansichten, am Handy und am großen Bildschirm** (zuschaltbar mit „Ausprobieren“, gilt gemeinsam mit der Rechnung): Auch große Angebote lassen sich vollständig schreiben. „In Abschnitte gliedern“ legt Abschnitte und Teile an, jeder Abschnitt ist fest, Richtwert, Option oder laufend und zeigt nur die Felder, die dazu gehören. Mengenspannen haben ein eigenes Feld „bis“. Gültigkeit, Zahlungsplan, „Nicht enthalten“ und Kostenhinweise stehen an ihrer Stelle im Dokument. Unter der Summe steht, was nicht mitzählt: Richtwerte, Optionen und laufende Kosten. Am Handy änderst du Positionen, Texte und Zahlungsplan, Abschnitte legst du am großen Bildschirm an.

**Behoben**
- **Zahlung aus der Rechnungsliste:** „Zahlung erfassen“ buchte dort sofort den ganzen Betrag mit dem heutigen Datum. Jetzt öffnet sich derselbe Dialog wie in der Rechnung, mit Betrag und Datum zum Prüfen.
- **Zahlung am Beleg:** „Zahlung erfassen“ in der Belegliste buchte sofort und nahm still das Belegdatum. Jetzt fragt die App nach dem Tag; er entscheidet, in welchem Jahr die Ausgabe zählt.
- **Stichtag im Jahresabschluss:** Nach dem Wechsel des Jahres blieb der Stichtag der Liste „Offene Posten“ beim alten Jahr stehen.
- **Zahlung ans Finanzamt löschen** fragt jetzt nach, weil sich damit die EÜR ändert.
- **Layout-Editor mit Screenreader:** Schieberegler, Textfelder und Auswahlen haben jetzt einen Namen.
- **Leistungen und Textbausteine löschen** fragt jetzt nach, wenn sie danach endgültig weg sind.
- **Doppelter Entwurf:** Wer nach dem Speichern erneut auf „Rechnung schreiben“ oder „Angebot erstellen“ ging, sah noch einmal den alten Entwurf, und Speichern legte ihn doppelt an. Jetzt beginnt jedes neue Dokument leer.
- **Eigenbeleg und Löschen mit Rückfrage:** „Eigenbeleg“ schrieb eine Fahrt mit einem Tipp endgültig fest, Fahrten und leere Projekte waren ohne Nachfrage gelöscht. Jetzt fragt die App vorher.
- **Zahlung entfernen am Handy:** Der Papierkorb war nur mit der Maus zu sehen.
- **Verlauf:** Dort stand „versendet“, obwohl die Rechnung nur festgeschrieben war. Bei Angeboten verwies der Hinweis auf eine Stornorechnung statt auf eine neue Fassung.
- **Listen auf mittleren Bildschirmen:** Das Menü „⋯“ rutschte bei Angeboten in eine eigene Zeile.
- **Einstellungen verwerfen:** „Verwerfen“ stellte Schalter und Auswahlen auf den Stand beim Öffnen der Seite zurück, nicht auf den zuletzt gespeicherten, und das nächste Speichern übernahm das. Jetzt gilt immer der gespeicherte Stand.
- **Gliederung auflösen:** Die Rückfrage sagte, Optionen und laufende Kosten zählten danach zur Summe. Sie bleiben Richtwerte und zählen nicht.
- **E-Rechnung ansehen auf mittleren Bildschirmen:** Der Reiter für das XML war abgeschnitten.
- **Umsatzsteuersatz zurückstellen:** Wer eine Position erst auf 0 % mit Befreiungsgrund und dann wieder auf 19 oder 7 % stellte, konnte den Entwurf nicht mehr speichern.
- **Beleg verbuchen:** Fehlt noch etwas, nennt die Meldung die offenen Angaben und springt zum ersten Feld. Am Handy ist „Verbuchen“ bzw. „Speichern“ so breit wie in den Dialogen, und bei E-Rechnungen überdecken die Hinweise keine Beschriftungen mehr.
- **Kundenliste:** Der Hinweis auf die XRechnung liegt nicht mehr über dem Menü.
- **Projektseite auf mittleren Bildschirmen:** Zeiten und Angebot stehen untereinander statt gequetscht nebeneinander.

**Verbessert**
- **Einstellungen aufgeteilt:** Aus der langen Seite „Unternehmen“ sind vier kurze geworden: Unternehmen (alles, was auf der Rechnung steht), Steuern, Dokumente & Nummern und Wie du arbeitest. Wer mit offenen Änderungen den Bereich wechselt, wird vorher gefragt.
- **Fertige Rechnungen und Angebote ansehen:** Bei Rechnungen stehen der offene Betrag und die Fälligkeit zuerst, danach Mahnwesen und Zahlungen. Doppelte Angaben sind weg. „Versenden“ trägt am Handy seinen Namen, und das Statusmenü entfällt bei Rechnungen, weil der Status den Zahlungen und der Fälligkeit folgt.
- **Voranmeldung abgeben:** Datei für Mein ELSTER, Abgabe festhalten und Zahlung erfassen stehen als drei Schritte in einer Karte, mit der Frist darüber. Der Betrag steht als Summe unter den Zeilen, aus denen er entsteht. Pfeile führen zum vorherigen und nächsten Zeitraum.
- **Jahresabschluss:** Jeder fehlende Monat der Voranmeldung lässt sich einzeln antippen. „Jahr abschließen“ führt zum ersten offenen Punkt, statt gesperrt zu sein.
- **Hilfe durchsuchen:** „Wie die App rechnet“ und die Begriffe von A bis Z haben eine Suche. Die Regeln sind nach Abschnitten zugeklappt, statt am Handy über zwanzig Bildschirme zu laufen.
- **Layouts am Handy bearbeiten:** Einstellungen und Vorschau haben je den ganzen Bildschirm, du wechselst oben zwischen beiden. „Speichern“ erscheint unten, sobald du etwas geändert hast. Auf mittleren Bildschirmen ist die Vorschau größer. Wer mit ungespeicherten Änderungen zurück zur Übersicht geht, wird gefragt.
- **Textbausteine:** Die Knöpfe für Platzhalter sagen, was sie einsetzen, z. B. „Zahlungsziel in Tagen“.
- **Leistung archivieren** lässt sich direkt in der Meldung rückgängig machen. Eine neue Version steht unter „Datensicherung & System“ ganz oben.
- **Auswertungen:** Ein Pfeil zeigt, welche Zeilen sich öffnen lassen, und Projekte führen zur Projektseite.
- **Vom Kunden aus schreiben:** Auf der Kundenseite stehen „Rechnung schreiben“ und „Angebot erstellen“. Kunde, Anschrift, Zahlungsziel, Sprache und Steuerart sind schon eingetragen.
- **Projektseite:** „Zeit erfassen“ steht oben, auch am Handy. Der Kundenname führt zum Kunden.
- **Fahrten:** „Nochmal erfassen“ übernimmt eine frühere Fahrt mit dem heutigen Datum.
- **Anlagen:** Der Restwert ist auch am Handy in der Liste zu sehen, und die Nutzungsdauer steht nur noch einmal im Formular.
- **Kunden archivieren** lässt sich direkt in der Meldung rückgängig machen.
- **Bankabgleich:** Umsatz und Vorschlag stehen zusammen in einer Karte, mit einer deutlichen Bestätigung. Die übrigen Wege liegen darunter, „Ignorieren“ immer an derselben Stelle. „Manuell zuordnen“ zeigt weitere passende Vorschläge zuerst, die Umsatzsteuer-Zahlung fragt in einem eigenen Dialog nach dem Zeitraum.
- **Belege am Handy:** Die Liste beginnt weiter oben, „Bezahlt“ steht direkt bei den Beträgen, und „Speichern“ erscheint erst, wenn du etwas geändert hast.
- **Mahnwesen:** PDF und E-Mail-Text stehen als Knöpfe an jeder Stufe, erstellte Mahnungen erscheinen im Verlauf.
- **Neues Abo aus einer vorhandenen Rechnung:** „Neues Abo“ unter Abos zeigt deine letzten Rechnungen zur Auswahl, und jede festgeschriebene Rechnung hat „Als Abo speichern“ im Menü. Vor dem Löschen eines Abos fragt die App nach.
- **Zeiterfassung am Handy:** „Zeit erfassen“ öffnet große Felder und merkt sich Kunde und Projekt für den nächsten Eintrag, solange die Seite offen ist. Deine Einträge beginnen schon auf dem ersten Bildschirm.
- **Dashboard am Handy:** Die Kennzahlen brauchen weniger Platz, der Handlungsbedarf rückt nach oben. Auf mittleren Bildschirmen stoßen große Beträge nicht mehr an den Rand.
- **Berichte am Handy:** Zeitraum und Export passen in zwei Zeilen, Steuer-Paket, PDF und CSV liegen unter „Export“.
- **Kunden und Projekte** haben auf der Detailseite einen Pfeil zurück zur Liste. Fahrten und Anlagen erklären sich nur noch einmal statt doppelt.
- **Bedienung in allen Bereichen vereinheitlicht:** Eingabefelder und Auswahlen sind am Handy überall groß genug zum Tippen. Aktionen wie „Anpassen“, „DATEV-Export“ oder „Alle anzeigen“ sind als Knöpfe erkennbar, die Auswahl von Kunde, Projekt und Kategorie als Felder. „Anlegen“ steht am Handy auf jeder Liste oben, und Dialoge haben überall denselben Fuß.
- **Rechnung am Handy sortieren:** „Sortieren“ über den Positionen zeigt große Pfeile, am Rand wandert eine Position in den nächsten Abschnitt. Positionen ohne Abschnitt stehen jetzt wie im PDF vor den Teilen, und Knöpfe wie „+ Beschreibung“ sind als Knöpfe erkennbar.
- **Gegliederte Rechnung am Handy:** Jeder Abschnitt zeigt seine Summe und einen Knopf für eine neue Position, und auf der Seite einer Position verschiebst du sie in einen anderen Abschnitt. Teile und Abschnitte selbst änderst du am großen Bildschirm, dafür entfällt „Abschnitte bearbeiten“ am Handy.

## 0.107.1 · 24.12.2026 · Rechnung am Handy besser bedienbar

Korrekturen nach dem ersten Ausprobieren der neuen Rechnung am Handy.

**Verbessert**
- **Rechnung am Handy, größere Felder:** „Weitere Angaben“, Konditionen und „Abschnitte bearbeiten“ haben jetzt Felder in Fingergröße mit gut lesbarer Schrift. Konditionen öffnest du mit einem Tipp, Verschieben und Entfernen stehen groß darunter.

**Behoben**
- **Bausteine am Handy erreichbar:** Die Auswahl der Bausteine öffnete sich teils außerhalb des Bildschirms und jedes Mal an anderer Stelle. Sie ist am Handy jetzt eine eigene Seite, ebenso der Leistungskatalog und „Beleg übernehmen“, auch in Angeboten.
- **Datum und Frist am Handy:** Die Datumsfelder stehen untereinander, statt sich zu überlappen.

## 0.107.0 · 24.12.2026 · Rechnung am Handy und Belege weiterberechnen

Rechnungen lassen sich am Handy Schritt für Schritt schreiben, und ausgelegte Kosten kommen direkt vom Beleg in die Rechnung. Vierstellige Mengen werden wieder richtig berechnet.

**Neu**
- **Rechnung am Handy Schritt für Schritt (zum Ausprobieren):** Statt vieler Felder auf einer langen Seite zeigt der Entwurf eine Übersicht, die sich wie die Rechnung liest. Ein Tipp auf Kunde, Datum oder eine Position öffnet eine eigene Seite mit nur diesen Feldern, die Zurück-Taste schließt sie wieder. „Prüfen“ zeigt vor dem Festschreiben, was noch fehlt, und führt direkt dorthin. Einschalten am Handy im Rechnungsentwurf über „Ausprobieren“, zurück geht es jederzeit im Menü. Angebote und der Editor am großen Bildschirm bleiben vorerst, wie sie sind.
- **Beleg in eine Rechnung übernehmen:** Eine Bahnfahrt, ein Hotel oder Material für einen Kunden kommt mit einem Klick als Position in die Rechnung, am verbuchten Beleg über „In Rechnung übernehmen“ oder im Entwurf über „Beleg übernehmen“. Text und Betrag stehen gleich drin und lassen sich ändern. Übernommen wird der Nettobetrag mit dem Steuersatz deiner Leistung, als Kleinunternehmer der Bruttobetrag. Der Beleg zeigt danach, in welcher Rechnung er steht, und lässt sich kein zweites Mal weiterberechnen. Löschst du die Position oder stornierst du die Rechnung, ist er wieder frei.

**Verbessert**
- **Fehlende Abo-Belege fallen früher auf:** Bei „Software & Abos“, „Telefon & Internet“ und „Miete & Coworking“ genügen jetzt zwei Monate in Folge, damit der Monats- und Jahresabschluss den nächsten Beleg erwartet, sonst wie bisher drei. Unterschiedliche Schreibweisen eines Lieferanten („Limited“, „Ltd“) zählen zusammen.

**Behoben**
- **Mengen ab 1.000:** Beim Verlassen des Mengenfelds wurde aus 1500 (etwa Kilometern) „1.500“ und daraus beim Rechnen 1,5. Der Betrag in Angebot und Rechnung war dann zu niedrig. Jetzt bleibt die Menge erhalten. Prüf ältere Dokumente, wenn du vierstellige Mengen abgerechnet hast.
- **Beträge in fremder Währung werden nicht mehr als Euro übernommen:** Lautet ein Beleg etwa auf US-Dollar, bleibt der Betrag leer, und ein Hinweis nennt den Betrag auf dem Beleg und fragt nach dem abgebuchten Euro-Betrag. Bei schon verbuchten Belegen erscheint der Hinweis, solange der fremde Betrag unverändert drinsteht.
- **Englische Rechnungen:** Die Datumszeile („Date of issue …“) landet nicht mehr als Lieferant, Firmen mit „Limited“ oder „LLC“ werden erkannt und englische Datumsangaben wie „November 16, 2026“ gelesen. Auch Lieferanten, deren Name mit „Tel“ beginnt, werden nicht mehr übersprungen.

## 0.106.2 · 23.12.2026 · Belege ohne Umweg verbuchen

Erkannte Belege lassen sich ohne Nacharbeit an den Beträgen verbuchen, und nach dem Speichern geht es zurück zur Übersicht.

**Verbessert**
- **Verbuchten Beleg speichern führt zurück zur Übersicht:** Nach „Speichern“ blieb der Beleg bisher offen. Jetzt geht es zurück zur Belegliste, der gewählte Filter bleibt. ⌘S und „Zwischenspeichern“ lassen den Beleg weiter offen.
- **Fehlerseite auf Deutsch, die es erst selbst noch einmal versucht:** Lädt eine Seite nicht, etwa weil der Server gerade erst aufwacht oder der Tab noch von der Version vor einem Update stammt, lädt quittiert sie einmal von selbst neu. Hilft das nicht, erscheint statt der englischen Standardseite eine deutsche mit „Erneut versuchen“ und dem Weg zum Dashboard.

**Behoben**
- **Verbuchen ohne „Netto + Vorsteuer ergibt nicht den Bruttobetrag“:** War auf einem Beleg nur der Bruttobetrag erkannt oder fehlten im erkannten Netto etwa die Versandkosten, scheiterte „Verbuchen“. Kleinunternehmer sahen den Grund nicht, weil Netto und Vorsteuer für sie ausgeblendet sind. Für sie rechnet quittiert beides jetzt aus dem Bruttobetrag. Mit Umsatzsteuer ergänzt quittiert fehlende Werte und weist darauf hin, wenn der Steuersatz nicht erkannt wurde; widersprüchliche Beträge zeigt es weiter als Differenz an.

## 0.106.1 · 23.12.2026 · PDFs genauer gelesen

Lesbare PDFs werden wieder direkt ausgelesen, auch wenn sie kurz oder in einer anderen Sprache sind.

**Behoben**
- **Lesbare PDFs gehen nicht mehr unnötig durch die Texterkennung:** Seit 0.106.0 hielt quittiert auch einwandfrei lesbare PDFs für Buchstabensalat, wenn zu wenige bekannte Wörter darin standen, etwa Fahrkarten, Parkbelege oder fremdsprachige Rechnungen. Die Texterkennung ist ungenauer und liest nur die erste Seite. Jetzt zählt der eingebettete Text auch dann, wenn ein Betrag darin steht, und quittiert kennt mehr Wörter.

## 0.106.0 · 23.12.2026 · Handlungsbedarf zuerst

Das Dashboard zeigt zuerst, was zu tun ist, und bedienen lässt sich quittiert am Handy und mit der Tastatur leichter. Dazu lesen sich PDFs mit kaputter Textebene jetzt richtig, und Teilrechnungen behalten ihre Kennungen.

**Verbessert**
- **Dashboard zeigt zuerst, was zu tun ist:** „Handlungsbedarf“ steht jetzt direkt unter den Kennzahlen, am Handy vor den laufenden Projekten, auf breiten Bildschirmen rechts daneben. Am Handy brechen die Zeilen darin um, statt abgeschnitten zu werden.
- **„Erste Schritte“ kürzer:** Die Karte zeigt nur noch, was offen ist, und rückt nach der ersten festgeschriebenen Rechnung unter Kennzahlen und Handlungsbedarf. Die Frage nach der Arbeitsweise ist nur noch eine Zeile mit „Auswählen“ und „Alles behalten“.
- **Knöpfe auf dem Handy leichter zu treffen:** Viele Knöpfe in Kopfzeile, Listen und Menüs reagierten nur auf ihrer sichtbaren Fläche von 32 px. Jetzt reicht die Trefferfläche wie bei den übrigen Knöpfen unsichtbar darüber hinaus, das Aussehen bleibt gleich.
- **Schneller mit der Tastatur:** Der erste Druck auf Tab zeigt „Zum Inhalt springen“ und führt am Menü vorbei. Löschknöpfe haben einen deutlich sichtbaren Fokusrahmen.
- **Bernstein für „offen“ etwas dunkler,** damit es auch auf dem grauen Seitengrund gut lesbar ist. Verweise auf Anleitungen sind unterstrichen und damit als Link erkennbar.
- **Fahrtkosten und Auslagen in der Teilrechnung:** In Rechnungen aus einem gegliederten Angebot gibt es den Knopf „Position ohne Abschnitt“ für alles, was nicht im Angebot steht. Solche Positionen zählen bei keinem Abschnitt als abgerechnet.

**Behoben**
- **PDFs mit zerlegter Textebene werden jetzt per OCR gelesen:** Manche PDFs, etwa aus dem iOS-Druckdialog, sehen richtig aus, haben aber eine Schrift mit falscher Zeichenzuordnung. Der eingebettete Text ist dann Buchstabensalat, und quittiert erkannte keinen Betrag und kein Datum. Jetzt prüft die Analyse, ob die Textebene bekannte Wörter enthält, und liest das PDF sonst wie einen Scan per OCR. Lesbare PDFs laufen wie bisher über ihre Textebene.
- **Teilrechnungen behalten die Kennungen des Angebots:** Wer in einer Teilrechnung nur mit B2 eine Position änderte oder ergänzte, bekam daraus A1. Im Angebot galt dann A1 als abgerechnet und B2 als offen. Jetzt bleibt B2 stehen, und neue Abschnitte bekommen eine Kennung, die im Angebot nicht vorkommt.
- **Beschriftungen gehören jetzt zum Feld:** Bei Belegen, Zahlungen, Projekten, Leistungen und im Angebotseditor waren über 30 Feldnamen nicht mit ihrem Feld verbunden. Screenreader lesen sie jetzt vor, und ein Tipp auf den Namen setzt den Cursor ins Feld. Dazu eine richtige Überschrift auf der Belegseite, das Menü als Navigation und Farbnamen statt Farbcodes in der Projektfarbe.

## 0.105.2 · 18.12.2026 · Klare Bilder

Die Bilder in den Anleitungen „So geht’s“ sind jetzt so hell und scharf wie die App selbst.

**Verbessert**
- **Schärfere und hellere Bilder in den Anleitungen:** Die Markierung der Klickstelle legte einen leichten Grauschleier über das ganze Bild, und die Bilder hatten nur einfache Auflösung. Jetzt bleibt die Seite hell wie in der App, die Bilder sind in doppelter Auflösung scharf auf Retina-Bildschirmen und als WebP trotzdem kaum größer als vorher.

## 0.105.1 · 18.12.2026 · Genau auf den Cent

Die Projektseite zeigt den Wert der Zeiten jetzt auf den Cent genau so, wie er auf der Rechnung steht.

**Behoben**
- **Wert der Zeiten ohne Cent-Drift:** Auf der Projektseite wurde der Wert jedes Zeiteintrags einzeln auf Cent gerundet und dann addiert. Bei krummen Dauern liefen die Rundungen auseinander: 14 h zu 100 € ergaben „Noch nicht abgerechnet: 1.400,01 €“, auf der Rechnung stehen 1.400,00 €. Jetzt wird erst die Summe gerundet, auf der Projektseite, je Monat und je Tätigkeit, so wie es Projektliste, Zeiterfassung und Rechnung schon taten.

## 0.105.0 · 17.12.2026 · Abschläge und Schlussrechnung

Angebote können jetzt einen Zahlungsplan haben: Abschläge stellst du mit einem Klick, die Schlussrechnung zieht sie richtig ab, und Dashboard und Projektseite zeigen, was fällig ist. Dazu die Anleitungen gleich auf der Hilfe-Seite und ein Layout-Editor, der auch auf dem iPhone passt.

**Neu**
- **Abschläge und Schlussrechnung nach Zahlungsplan:** Im Angebot unter „Bedingungen und Schluss“ legst du einen Zahlungsplan an: Abschläge in Prozent der Angebotssumme oder als Betrag, je mit Anlass („bei Auftrag“) und auf Wunsch einem Datum. Der Plan steht im Angebot unter der Summe, mit dem Rest für die Schlussrechnung. Im festgeschriebenen Angebot stellt die Karte „Zahlungsplan“ jeden Abschlag mit einem Klick als Rechnungsentwurf, bei mehreren Steuersätzen anteilig je Satz. Die Schlussrechnung enthält alle Leistungen, nach Angebot oder nach erfassten Zeiten, und zieht jede gestellte Abschlagsrechnung mit Nummer, Datum und Umsatzsteuer ab (§ 14 Abs. 5 UStG). Ihre Summe ist der Rest, Berichte, Voranmeldung, EÜR und DATEV zählen nichts doppelt. Ist das Datum eines Abschlags erreicht, erinnert das Dashboard mit „Abschlag stellen“. Auf der Projektseite steht unter dem Angebot der Stand, etwa „2 von 3 Abschlägen gestellt“, und wie viele Abschläge fällig sind. Auch im YAML-Format als `zahlungsplan`, dazu die Anleitung „Abschläge und Schlussrechnung“.

**Verbessert**
- **Anleitungen gleich auf der Hilfe-Seite:** Wer auf „Hilfe“ klickt, sieht oben direkt alle Anleitungen „So geht’s“ nach Bereichen, ohne Umweg über eine weitere Seite. Darunter folgen wie bisher „Wie die App rechnet“, die Tastenkürzel und die Begriffe von A bis Z.

**Behoben**
- **Layout-Editor auf dem iPhone:** Die Leiste über der Vorschau (Rechnung, Angebot, Mehrteilig, Falzmarken, Zoom) machte die Seite in schmalen Ansichten breiter als den Bildschirm, alles ließ sich seitlich verschieben und „Einpassen“ passte nicht. Die Leiste bricht jetzt um, die Seite bleibt in der Breite des Bildschirms.

## 0.104.0 · 17.12.2026 · Eine Wahrheit je Zeit

Von, Bis und Dauer eines Zeiteintrags passen jetzt immer zusammen, auch mit Rundung, und hängen im Formular aneinander. Die Kontingente zeigen klar, ob etwas fast voll, voll und noch abzurechnen, erledigt oder überschritten ist.

**Verbessert**
- **Eine Wahrheit je Zeiteintrag:** Wird gerundet, rückt das Ende mit: Aus 09:00–11:07 wird mit „auf 15 Minuten aufrunden“ 09:00–11:15, Dauer 2:15. Von, Bis und Dauer passen in der Liste immer zusammen, und auf der Rechnung steht derselbe Wert. Das Formular zeigt vorher „wird gespeichert als 09:00–11:15 (2:15)“.
- **Start, Ende und Dauer hängen zusammen:** Ist ein Start eingetragen, verschiebt eine neue Dauer das Ende. Ein neues Ende rechnet die Dauer neu, ein Start zu einer schon bekannten Dauer setzt das Ende. Bisher löschte eine geänderte Dauer Start und Ende.
- **Kontingente mit klaren Stufen:** Die Balken je Abschnitt unterscheiden jetzt „fast ausgeschöpft“ (Amber), „ausgeschöpft, noch abrechnen“ (dunkel, wenn das Kontingent erfasst, aber noch nicht abgerechnet ist), „erledigt“ (Emerald, geleistet und abgerechnet) und „überschritten“ (Rose), je mit eigenem Symbol. Voll gilt, was als voll angezeigt wird: „3 von 3 h“ ist ausgeschöpft, auch wenn es 2,98 h sind.

## 0.103.0 · 16.12.2026 · Zeiten runden

Erfasste Zeiten lassen sich jetzt nach einer Regel runden, etwa auf 15 Minuten aufrunden, damit die angezeigte Dauer genau die abgerechnete ist. Dazu „ausgeschöpft“, wenn ein Kontingent genau erreicht ist.

**Neu**
- **Zeiten runden:** Unter *Einstellungen › Unternehmen* legst du fest, ob erfasste Zeiten auf 5, 10, 15 oder 30 Minuten gerundet werden, aufrunden, abrunden oder kaufmännisch. Die Regel gilt beim Speichern jeder Zeit, auch von der Stoppuhr, sodass die angezeigte Dauer genau die abgerechnete ist. Von und Bis bleiben, wie sie waren, und das Formular zeigt vorher, worauf gerundet wird. Standard bleibt: ganze Minuten.

**Behoben**
- **„ausgeschöpft“ statt „fast ausgeschöpft“:** Bei genau erreichtem Kontingent, etwa 3 von 3 h, steht jetzt „ausgeschöpft“. Bisher hieß es dort „fast ausgeschöpft“.

## 0.102.0 · 15.12.2026 · Optionen beauftragen

Optionen aus einem Angebot lassen sich jetzt als beauftragt festhalten, beim Annehmen oder später, und zählen dann wie feste Abschnitte. Dazu ein ruhigeres Dashboard ohne unbeauftragte Optionen, Beispieldaten, die immer etwas zum Mahnen haben, und eine Webseite mit einheitlichem Menü.

**Neu**
- **Optionen beauftragen:** Hat ein Angebot Optionen, fragt quittiert beim Annehmen, welche der Kunde mit beauftragt hat. Später ändern geht auf der Angebotsseite unter „Optionen“, und wer eine Option im Dialog „Abrechnen“ mit abrechnet, beauftragt sie damit auch. Beauftragte Optionen zählen wie feste Abschnitte: im Budget von Projekt und Dashboard, beim Erfassen von Zeiten (mit dem Satz aus dem Angebot, Pauschalen intern), im Dialog „Abrechnen“ vorausgewählt und im „Stand für den Kunden“ als „Option, beauftragt“. Jede Änderung steht im Protokoll des Angebots.

**Verbessert**
- **Webseite mit einheitlichem Menü:** Die Anleitungsseiten haben jetzt dieselbe Kopfzeile wie die Startseite (Funktionen, Anleitungen, Fragen, Self-Hosting, GitHub), und im Fuß der Startseite stehen auch die Anleitungen.
- **blitz.cloud mit Empfehlungslink:** README, Anleitung und Webseite verlinken blitz.cloud über einen Empfehlungslink und sagen das dazu, wie bei Sliplane. Am Preis ändert sich nichts.

**Behoben**
- **Optionen nicht mehr im Dashboard:** „Laufende Projekte“ zeigte Optionen eines Angebots mit ihren Stunden, als wären sie beauftragt. Jetzt rechnet das Dashboard wie die Projektseite: Optionen zählen nicht ins Kontingent.
- **Demo und Beispieldaten immer mit überfälliger Rechnung:** Je nach Tag ließen die Beispieldaten manchmal keine Rechnung offen, dann gab es in der Demo nichts zum Erinnern oder Mahnen, und die Anleitung „Zahlungserinnerung“ fand ihren Knopf nicht. Jetzt bleiben in dem Fall die zwei jüngsten Rechnungen mit abgelaufener Frist offen.

## 0.101.0 · 13.12.2026 · Alle Anleitungen

22 Anleitungen mit Bildern, in der App und auf der Webseite, dazu ein „So geht’s“ an den Stellen, wo man es braucht. Im Dashboard stehen die laufenden Projekte jetzt ganz oben, und beim Erfassen von Zeiten fällt eine doppelte Frage weg.

**Neu**
- **Alle Anleitungen „So geht’s“:** Zu den sieben Anleitungen kommen fünfzehn weitere, jetzt nach Bereichen sortiert: Angebot schreiben und nachfassen, Zahlungserinnerung, Rechnung stornieren, E-Rechnung versenden, Abo, Stand für den Kunden, Fahrten, Anlagen, Umsatzsteuer-Voranmeldung, Jahresabschluss, Kunden anlegen, Arbeitsweise, Layout und Texte, Sicherung und KI-Assistent.
- **Hilfe an der richtigen Stelle:** Ein „So geht’s“ führt direkt zur passenden Anleitung, im Dialog „Abrechnen“, beim Bankabgleich, bei der Sicherung nach Zeitplan und dort, wo Projekte, Abos, Fahrten oder Anlagen noch leer sind.
- **Anleitungen auf der Webseite:** Die Webseite hat jetzt den Abschnitt „So einfach geht’s“ mit drei Anleitungen und eine eigene Seite je Anleitung unter *Anleitungen*, gebaut aus denselben Texten und Bildern wie in der App. Auf dem Handy bleibt die Kopfzeile der Webseite einzeilig.

**Verbessert**
- **Laufende Projekte zuerst:** Im Dashboard stehen die laufenden Projekte jetzt direkt unter den Kennzahlen, in voller Breite und bei mehreren Projekten nebeneinander. Handlungsbedarf und Diagramm folgen darunter.
- **Zeit erfassen ohne doppelte Frage:** Ist ein Abschnitt im Angebot gewählt, fragt der Dialog nicht mehr nach der „Leistung“: Satz und Rechnungszeile kommen dann aus dem Angebot. Ohne Abschnitt steht unter „Leistung“, wofür sie gut ist.

**Behoben**
- **Anteil im Dialog „Abrechnen“ auf dem Handy:** Das Feld für den Anteil einer Pauschale war zu schmal, „100“ wurde abgeschnitten.

## 0.100.0 · 13.12.2026 · So geht’s

Kurze Anleitungen mit Bildern direkt in der App, dazu eine Ablage, in der man etwas findet: Das Steuer-Paket ist nach Einnahmen und Ausgaben je Monat sortiert, der DATEV-Export bringt die Belege gleich mit. Zeit auf Pauschalen zählt jetzt intern.

**Neu**
- **Anleitungen „So geht’s“:** Unter *Hilfe › So geht’s* stehen sieben kurze Anleitungen nach Aufgaben: erste Rechnung, Projekt aus einem Angebot, Angebot in Teilen abrechnen, Zeiten erfassen, Beleg verbuchen, Kontoauszug abgleichen und Steuer-Paket. Jeder Schritt hat einen Satz und ein Bild aus der App, die Stelle zum Klicken ist markiert. Die Suche (⌘K) findet sie, etwa mit „Teilrechnung“. Die Bilder entstehen automatisch aus den Demo-Daten und bleiben so aktuell, wenn sich die Oberfläche ändert.

**Verbessert**
- **Zeit auf Pauschalen, intern:** Pauschal-Abschnitte eines Angebots lassen sich beim Erfassen jetzt auch wählen, mit dem Zusatz „Pauschale, intern“. Zeit darauf ist in der Pauschale enthalten: Sie zählt immer als intern, kommt nie auf eine Rechnung und nicht ins Stundenbudget, zeigt dir aber, ob sich der Festpreis lohnt. Das gilt auch für die Stoppuhr.
- **Steuer-Paket als sortierte Ablage:** Rechnungen, Stornos und E-Rechnungen (XRechnung) liegen in eigenen Ordnern, Belege je Monat. Jede Datei heißt nach Datum, Nummer, Partner und Betrag, so ist jeder Ordner von selbst chronologisch. Neu ist eine `Übersicht.csv` mit allen Dateien zum Filtern in Excel oder Numbers.
- **DATEV-Export mit Belegen:** Auf Wunsch kommt der Buchungsstapel als ZIP zusammen mit den Rechnungen bzw. Belegen, im selben Aufbau wie das Steuer-Paket. Im Dateinamen steht dieselbe Nummer wie im Belegfeld der Buchung, so findet die Steuerberatung zu jeder Buchung die Datei.
- **Sicherung oder Ablage?** Bei der Datensicherung steht jetzt, dass sie zum Wiederherstellen gedacht ist, mit einem Link zum Steuer-Paket fürs Aufbewahren und Durchsehen.

## 0.99.1 · 13.12.2026 · Satz nach der Zuordnung

Eine Korrektur: Ordnest du eine Zeit nachträglich einem Abschnitt, Projekt oder einer Leistung zu, passt sich der Satz jetzt an.

**Behoben**
- **Satz folgt der nachträglichen Zuordnung:** Wer eine Zeit erst erfasst (etwa mit der Stoppuhr) und danach Projekt, Abschnitt oder Leistung ändert, bekommt jetzt den passenden Satz. Bisher blieb der beim Erfassen gespeicherte Satz stehen, als wäre er von Hand eingetragen. Ein im Dialog selbst geänderter Satz bleibt weiter, wie er ist.

## 0.99.0 · 13.12.2026 · Projekte mit Angebot

Projekte und Angebote gehören jetzt zusammen: Das Budget kommt aus dem angenommenen Angebot, Zeiten landen auf dessen Abschnitten mit dem vereinbarten Satz, und „Abrechnen“ ist überall ein Knopf. Dazu eine Einrichtung in vier Schritten, die nur zeigt, was du brauchst, und ein Stand für den Kunden als PDF.

**Geändert**
- **Ein Knopf zum Abrechnen:** Wo du bisher „In Rechnung umwandeln“, „Weitere Teilrechnung“, „Offene Zeiten abrechnen“ oder „Monat abrechnen“ gesucht hast, steht jetzt überall „Abrechnen“: auf Projekt, Angebot, Zeiterfassung und im Dashboard. Welcher Dialog kommt, ergibt sich von selbst: mit angenommenem Angebot nach dessen Abschnitten, sonst nach erfassten Zeiten. Der Dialog heißt ebenfalls „Abrechnen“, sein Knopf immer „Rechnungsentwurf erstellen“. Im Rechnungseditor heißt es „Zeiten übernehmen“.
- **Abrechnen gehört ins Projekt:** Gehören offene Zeiten in der Zeiterfassung zu einem Projekt mit Angebot, sagt der Dialog das und führt mit „Im Projekt abrechnen“ dorthin. Auch „Laufende Projekte“ im Dashboard führt zum Projekt und zeigt je Abschnitt „erfasst“ wie die Projektseite.
- **Abos und Anlagen findest du jetzt:** Abos sind ein Reiter neben den Rechnungen, Anlagen ein Reiter neben Belegen und Fahrten. Bisher gab es dafür keinen Menüpunkt, nur Links an anderen Stellen. Beide findet auch die Suche (⌘K).
- **Ein Name je Handlung:** Dokumente werden überall „festgeschrieben“ (auch Angebote, statt „Abschließen & senden“ jetzt „Festschreiben & senden“), „abschließen“ heißt es nur noch für Monat und Jahr. Statt „Als bezahlt buchen“ und „Als bezahlt markieren“ steht „Zahlung erfassen“, im Bankabgleich „Zuordnen“ statt „Match bestätigen“. Regelmäßige Rechnungen heißen überall „Abo“, im Angebot „laufende Kosten“; der Kalender in den Einstellungen heißt „Kalender verbinden“. Das Aussehen der PDFs heißt „Layouts“ statt „Vorlagen“ (Adresse bleibt `/vorlagen`).

**Neu**
- **Einrichtung in vier Schritten:** Nach dem Passwort führt quittiert durch Firma, Steuern, Bankverbindung (überspringbar) und „Wie arbeitest du?“. Jeder Schritt speichert sofort; wer abbricht, landet beim nächsten Aufruf wieder dort. Steuernummer und USt-IdNr. sind dabei optional: Fehlt beides, sagt quittiert es spätestens beim Festschreiben der ersten Rechnung. „Mit Beispieldaten ausprobieren“ überspringt die Einrichtung.
- **Nur sehen, was du brauchst:** Zeiterfassung, Projekte, Fahrten und Abos lassen sich unter *Einstellungen › Wie du arbeitest* ein- und ausschalten. Ausgeschaltetes verschwindet aus Menü, Neu-Menü, Suche, Reitern und Kopfzeile (Stoppuhr); deine Daten bleiben erhalten. Bestehende Installationen fragt das Dashboard einmal danach.
- **Projekt und Angebot verbunden:** Angebote und Rechnungen lassen sich einem Projekt des Kunden zuordnen, im Editor oder nachträglich auf der Seite des Dokuments, auch nach dem Festschreiben (am Dokument selbst ändert sich nichts, die Zuordnung steht im Verlauf). Aus einem Angebot entsteht mit einem Klick ein neues Projekt. Rechnungen aus dem Angebot, Teilrechnungen, neue Fassungen und korrigierte Rechnungen übernehmen das Projekt.
- **Ein Budget statt zwei:** Hat ein Projekt ein angenommenes Angebot, kommt sein Budget von dort (Stunden aus den Aufwand-Abschnitten, Tage mit 8 Stunden, sonst die Angebotssumme) und steht als „laut Angebot“ dabei. Die Projektseite zeigt die Kontingente je Abschnitt wie die Karte „Laufende Projekte“ im Dashboard, und „In Rechnung umwandeln“ öffnet dort dieselbe Teilabrechnung wie im Angebot, je Monat gleich mit dem richtigen Monat.
- **Zeiten auf Abschnitte des Angebots:** Hat das Projekt ein angenommenes Angebot mit Stunden- oder Tagesabschnitten, wählst du beim Erfassen „Abschnitt im Angebot“, etwa „A1 Anforderungen und Workshops“. Vorbelegt ist der zuletzt genutzte; die Stoppuhr übernimmt ihn ebenfalls. Die Projektseite zeigt je Abschnitt „12 von 16 h erfasst“ mit Warnfarbe ab 80 %, und beim Abrechnen nach Monat sind diese Zeiten schon dem richtigen Abschnitt zugeordnet.
- **Stand für den Kunden:** Auf der Projektseite fasst „Stand für den Kunden“ je Abschnitt zusammen, was angeboten, erfasst und noch offen ist, als Text für die Mail oder als PDF zum Anhängen. Richtwerte sind gekennzeichnet; der Stand ist keine Rechnung.
- **Mehrteiliges Beispiel-Angebot in der Demo:** Das Bürgerportal hat jetzt ein angenommenes Angebot in drei Teilen mit allen Abschnittsarten (Stunden, Tagessatz, Pauschale, Richtwert, Option, laufende Kosten). Daran lassen sich Teil- und Monatsabrechnung ausprobieren; automatische Tests wandeln dieselbe Gliederung um.
- **Festpreis-Rechnungen zählen beim Projekt:** Eine dem Projekt zugeordnete Rechnung zählt bei „Berechnet“ ganz mit, auch ohne erfasste Zeiten.

**Verbessert**
- **Kundenseite nach Stand:** Der Verlauf zeigt Angebote und Rechnungen nicht mehr stur nach Datum, sondern gruppiert wie die Listen: „Offen“ (überfällige und offene Rechnungen, Angebote ohne Antwort, Entwürfe), „Angenommen“ und „Erledigt“ (eingeklappt). Ersetzte Fassungen eines Angebots stehen nicht mehr als eigene Zeilen da, sondern als „2 ältere Fassungen“ an der aktuellen. Jede Zeile nennt Betreff, Projekt und wann es weitergeht („23 Tage überfällig“, „gültig noch 24 Tage“).
- **Besser lesbare Kleinschrift:** Beschriftungen von Kennzahlen (etwa „Erfasst“, „Offen“, „Ausgaben netto“) stehen in normaler Schrift statt in kleinen Großbuchstaben, nirgends mehr unter 12 Pixel. Ebenso die Wochen im Wochenlimit, der Filterzähler in der Zeiterfassung und die Namen in der Vorlagen-Auswahl.
- **Hinweise im Beleg einheitlich:** „erkannt“ (Vorschlag der Texterkennung) ist ein Hinweis in Hellblau statt Violett, „aus E-Rechnung“ grün, beide in lesbarer Größe.
- **Projekte direkt abrechnen:** Auf der Projektseite steht „Offene Zeiten abrechnen“, ebenso im Menü jeder Projektkarte. Der Dialog zeigt gleich nur die Zeiten dieses Projekts, der Umweg über die Zeiterfassung entfällt.
- **Zeiten im Projekt übersichtlicher:** Jeder Monat zeigt, was noch offen ist, und lässt sich mit „Abrechnen“ einzeln in Rechnung stellen. Ganz abgerechnete Monate sind eingeklappt. Daneben fasst „Stunden nach Tätigkeit“ gleiche Einträge zusammen, mit dem jeweils offenen Betrag.
- **Zeiten im Projekt wie in der Zeiterfassung:** Jede Zeile zeigt Leistung, Dauer, Wert und Stand mit denselben Plaketten („Offen“, „Intern“, Rechnungsnummer); interne Zeiten sind durchgestrichen. „Zeit erfassen“ öffnet einen Dialog direkt auf der Projektseite, Kunde und Projekt sind schon gewählt.
- **Anmeldungen ruhiger:** Der Hinweis auf Fehlversuche nach dem Anmelden ist amber mit Schild-Symbol statt rot, weil er etwas zum Ansehen ist und kein Fehler. Die Karte unter *Einstellungen › System* ist kürzer, Einzelheiten zu Bremse und Server-Protokoll stehen im ⓘ.

**Behoben**
- **Stundensatz aus dem Angebot:** Wer Zeit auf einen Abschnitt des Angebots erfasst, bekommt jetzt den Satz aus dem Angebot (Stundenpreis, bei Tagessätzen Tagessatz ÷ 8) statt des Projekt- oder Standardsatzes, beim Erfassen, mit der Stoppuhr und in der Vorschau des Betrags. Ein von Hand eingetragener Satz geht weiter vor.
- **„Zeit erfassen“ auf Handy und Desktop:** Bei langen Projekt- oder Abschnittsnamen (etwa einem Projekt, das den Betreff eines Angebots trägt) wurde der Dialog breiter als der Bildschirm, rechts waren Felder und „Speichern“ abgeschnitten. Lange Namen werden jetzt gekürzt, der Dialog bleibt in der Bildschirmbreite.
- **Tagessätze blähen das Stundenbudget nicht mehr auf:** Hat ein Angebot Stunden und Tagessätze, etwa Vorbereitung nach Stunden und einen Einsatz vor Ort pauschal je Tag, zählt das Budget des Projekts nur noch die Stunden. Die Tage behalten ihr eigenes Kontingent, und Zeit auf diesem Abschnitt zählt nicht gegen das Stundenbudget. Bisher kamen die Tage mal 8 Stunden dazu, und das Budget zeigte mehr Stunden, als wirklich vereinbart waren. Angebote nur mit Tagessätzen rechnen wie bisher Tage × 8.

## 0.98.0 · 12.12.2026 · Anmeldungen im Blick

Du siehst jetzt, wer versucht hat, in deine Buchhaltung zu kommen. Dazu eine reparierte Bremse gegen das Durchprobieren von Passwörtern und ein Knopf, mit dem quittiert bei blitz.cloud mit einem Klick startet.

**Neu**
- **Anmeldungen im Blick:** Unter *Einstellungen › System › Anmeldungen* steht jeder Versuch, mit Passwort oder Einrichtungs-Code hereinzukommen, dazu Fehlversuche mit KI-Schlüssel oder Kalender-Abo: Zeitpunkt, Ergebnis, Adresse und Programm (etwa „Safari auf iPhone“ oder „curl“), oben eine Zusammenfassung der letzten 30 Tage. Einträge bleiben 90 Tage, die letzte Anmeldung immer. Gab es seit deiner letzten Anmeldung Fehlversuche, zeigt ein Hinweis nach dem Anmelden, wie viele und von wie vielen Adressen. Fehlversuche stehen außerdem im Protokoll des Servers (bei Fly.io `fly logs`), dort auch die mit falschem Sicherungs-Schlüssel. Die öffentliche Demo hält nichts fest.

**Verbessert**
- **Mit einem Klick zu blitz.cloud:** README, Webseite und die Anleitung „Einrichten ohne Technik“ haben einen Knopf, der quittiert direkt bei blitz.cloud anlegt, mit dem fertigen Image ohne eigenen Build.

**Sicherheit**
- **Bremse gegen Durchprobieren repariert:** Die Adresse für die Bremse kam aus einem Header, den Besucher selbst mitschicken können; wer bei jedem Versuch eine andere Adresse angab, konnte beliebig oft probieren. Jetzt zählt die Adresse, die der eigene Proxy anhängt (bei Fly.io `Fly-Client-IP`). Zusätzlich bremst quittiert alle Adressen zusammen: höchstens 5 Fehlversuche je Minute von einer Adresse und 20 in 10 Minuten insgesamt. Abgewiesene Versuche stehen als „Gebremst“ im Protokoll.

**Intern**
- **Docker-Image in jedem PR:** Die CI baut das Image jetzt bei jedem Pull Request mit. Fehler wie beim ersten Anlauf von 0.97.1, als dem Image eine Datei fehlte, fallen so vor dem Release auf und nicht erst beim Tag.

## 0.97.1 · 07.12.2026 · Läuft auch bei Anbietern mit eigener Datenbank

Eine Korrektur für das Hosting: quittiert startet jetzt auch dort, wo der Anbieter von sich aus eine PostgreSQL-Datenbank einträgt, etwa bei blitz.cloud.

**Behoben**
- **Hosting-Anbieter mit eigener Datenbank:** Manche Anbieter erkennen die Variable `DATABASE_URL` im Image, verlangen eine PostgreSQL-Datenbank und tragen deren Adresse von selbst ein. quittiert startete dann nicht, weil die Migration eine SQLite-Datei erwartet. Jetzt zählt `DATABASE_URL` nur, wenn sie auf eine SQLite-Datei zeigt (`file:…`); sonst liegt die Datenbank wie gewohnt im Speicherordner, mit einem Hinweis im Protokoll. Das Image setzt `DATABASE_URL` nicht mehr, die Datenbank liegt weiter unter `/app/storage/db/database.db`. Bestehende Installationen merken davon nichts.

**Intern**
- **Schnellere Prüfung der Barrierefreiheit:** Die vier Durchgänge (hell, dunkel, Desktop, Smartphone) laufen in der CI gleichzeitig, der Job braucht rund 4 statt gut 5 Minuten. Lokal bleibt es bei einem Durchgang nach dem anderen.

## 0.97.0 · 06.12.2026 · Erstes Jahr und Geschenke

Zwei kleine Helfer für den ersten Jahresabschluss und die Weihnachtszeit, dazu zwei Korrekturen am Aussehen.

**Neu**
- **Erstes Jahr: Geräte aus Privatbesitz:** Im ersten Jahr der Selbstständigkeit fragt der Jahresabschluss, ob du Laptop, Handy oder Monitor eingelegt hast, die du schon vorher hattest. Gerade im ersten Jahr ist der Restwert oft der größte Posten. „Gerät einlegen“ öffnet das Formular unter Anlagen direkt.
- **Geschenke an Kunden:** eigene Kategorie mit Hinweis wie beim Geschäftsessen. Absetzbar bis 50 € je Person und Jahr; darüber zählt das ganze Geschenk nicht. Am Beleg erinnert die App daran, den Empfänger zu notieren, und warnt über 50 €, die Beträge je Person zu prüfen.

**Behoben**
- **Eingeklappte Seitenleiste:** Die roten Zähler (etwa überfällige Rechnungen) wurden am runden Menüknopf abgeschnitten. Jetzt sitzen sie ganz sichtbar an der Ecke des Symbols, mit einem schmalen Rand zur Leiste.
- **Altes Browser-Symbol:** Browser hielten das alte Indigo-Favicon im eigenen Speicher fest, obwohl der Server längst das neue auslieferte. Die Symbole haben jetzt neue Adressen und werden frisch geladen, in der App und auf der Webseite. Der Startbildschirm der installierten App nutzt den neuen hellen Grund.

## 0.96.0 · 05.12.2026 · Limette, aufgeräumtes Menü und Abschluss mit Bestätigung

Ein frischeres Aussehen, ein aufgeräumtes Menü und vieles, was zwei Nutzertests aufgedeckt haben: Eine KI ohne Vorwissen hat die Demo vor und nach den Änderungen mit sieben Alltagsaufgaben durchgespielt.

**Neues Aussehen: Limette**
- **Eigene Farben statt Indigo:** Hauptaktionen in Fast-Schwarz, Limette als Markenfläche für die aktive Navigation und den Monatsumsatz im Dashboard. Indigo war fast dieselbe Farbe wie bei einem großen Buchhaltungsanbieter, Limette mit Schwarz nutzt sonst keiner. Im Dunkelmodus werden die Hauptaktionen limettengrün.
- **Neues Logo:** Kassenbon in Limette mit schwarzem Haken auf Schwarz, auch auf dem Handy-Startbildschirm und als Browser-Symbol.
- **Ruhigere Schrift:** Seitentitel und große Beträge sind größer, aber nicht mehr fett. Karten stehen als Flächen auf einem leicht getönten Grund, Knöpfe und Reiter sind abgerundet wie Pillen.
- **Statusfarben bleiben:** Überfällig, offen, bezahlt und Entwurf sehen aus wie bisher und sind mit Limette auf Kontrast geprüft.
- **Farbschema für Rechnungen und Angebote:** „Schwarz & Limette“ steht in den Vorlagen an erster Stelle und ist die Vorgabe für neue Vorlagen. Im PDF trägt das dunkle Limettengrün den Gesamtbetrag, weil Limette selbst auf Weiß als Schrift zu hell wäre. Bestehende Vorlagen behalten ihre Farben.
- **Webseite:** gleiche Farben und neues Logo. Neue Screenshots.
- **Letzte Reste der alten Farben:** Das Logo in der README auf GitHub, das Browser-Symbol (favicon) und die Farbe der Browserleiste auf dem Handy zeigen jetzt Schwarz und Limette. Ein Test prüft, dass alle Kopien des Logos gleich sind.

**Neu**
- **„Alle Belege da“ zum Bestätigen:** Monats- und Jahresabschluss haben einen neuen Punkt, den du selbst abhakst. Bisher hieß ein automatisches Häkchen „Belege verbucht“, obwohl es nur prüfen konnte, ob der Eingang leer ist. Was nie hochgeladen wurde, kann quittiert nicht sehen. Der Monat gilt erst als abgeschlossen, wenn du bestätigt hast; ein Hinweis bietet „Rückgängig“ an.
- **Fehlende Belege von monatlichen Lieferanten:** Kam von einem Lieferanten drei Monate in Folge jeden Monat ein Beleg (Hosting, Telefon, Abos) und im nächsten keiner, nennt der Abschluss ihn: „Von Hetzner kam bisher jeden Monat ein Beleg, für Oktober fehlt er noch.“ Der Jahresabschluss listet die Lücken je Lieferant und Monat.
- **Ehrliche Beschriftung:** Das automatische Häkchen heißt jetzt „Hochgeladene Belege verbucht“.
- **Stoppuhr auf allen Geräten:** Eine laufende Stoppuhr wird jetzt auch auf dem Server gespeichert. Am Laptop gestartet, läuft sie auf dem Handy weiter und lässt sich dort stoppen. Abgeglichen wird beim Öffnen der App und wenn du zurück in den Tab wechselst. In der öffentlichen Demo bleibt sie im eigenen Browser, weil sich dort alle eine Datenbank teilen.
- **Stoppuhr auf dem Handy:** Start fragt zuerst in einem kleinen Fenster, woran du arbeitest und für welches Projekt. Bisher lief sie dort ohne Projekt los.

**Geändert**
- **Aufgeräumtes Menü:** elf statt zwölf Punkte, klarer gruppiert. Die Zeiterfassung steht im Tagesgeschäft, **Projekte** haben einen eigenen Punkt unter Stammdaten neben Kunden. Fahrten sind ein Reiter unter Belege (sie erzeugen ja Eigenbelege), Vorlagen ein Bereich der Einstellungen. Beide findest du weiter über die Suche (⌘K), und der Menüpunkt darüber bleibt dort markiert.
- **Kunden** zeigt nur noch die Kundenliste, ohne Reiter. Alte Links auf Projekte unter Kunden leiten weiter.
- **Navigation und Filter sehen verschieden aus:** Belege und Fahrten sowie die Berichte (Umsatzsteuer, EÜR, Auswertungen, Jahresabschluss) wechselst du über unterstrichene Reiter unter dem Titel, die Einstellungen haben am Desktop ein Seitenmenü und auf dem Handy eine Auswahl „Bereich“. Vorher sahen Bereiche und Filter gleich aus, und man sah nicht, ob ein Klick die Seite wechselt oder nur filtert. Filter bleiben die Pillen direkt über der Liste. Der Jahresabschluss ist jetzt ein Reiter der Berichte statt eines Knopfs.
- **Ein Klick verhält sich überall gleich:** Hat ein Eintrag eine eigene Seite, öffnet der Klick sie. Sonst öffnet der Klick auf die ganze Zeile das Bearbeiten-Fenster, jetzt auch bei Zeiteinträgen (abgerechnete führen zur Rechnung) und Textbausteinen.
- **Kunden bearbeiten** im Dialog in der Mitte wie alle anderen Formulare, statt im Seitenfenster.
- **Gleiche Namen:** Der Knopf bei überfälligen Rechnungen heißt wie der nächste Schritt im Mahnwesen („Zahlungserinnerung“, „1. Mahnung“, „2. Mahnung“) statt „Mahnen“. „Ohne Angabe“ bei Absagegründen heißt „Kein Grund angegeben“.
- **Budget mit Rest:** Projekte zeigen „44 h von 120 h · noch 76 h“, die Projektseite stellt den effektiven neben den vereinbarten Stundensatz.
- **Projektzahlen widersprechen sich nicht mehr:** Karte und Projektseite zeigen „Berechnet“, also das Netto laut Rechnungen, und den effektiven Stundensatz. Bisher stand auf der Karte der „Wert“ (Stunden × Satz), auf der Seite das Abgerechnete. Weicht beides ab, etwa durch Nachlass oder Pauschale, sagt ein Satz auf der Projektseite, um wie viel.
- **Zeiten auf der Projektseite** öffnen per Klick den Dialog „Zeiteintrag bearbeiten“, abgerechnete ihre Rechnung, wie in der Zeiterfassung.
- **Ausgeblendete Projekte:** Unter der Projektliste steht, wie viele pausierte oder abgeschlossene Projekte der Filter ausblendet, mit „Alle anzeigen“.
- **Umsatz beim Kunden** heißt jetzt „In Rechnung gestellt 2026, netto“, die Beträge der Liste sind als brutto gekennzeichnet. Sucht die Rechnungsliste nach etwas (etwa über „Alle Rechnungen“ vom Kunden), steht darüber die Summe der Treffer netto und brutto.
- **Filterzähler** rechnen die Suche mit ein. Bei den Kunden zählen öffentliche Auftraggeber nicht mehr zusätzlich als Firma. „Überfällig“ steht in den Rechnungen gleich hinter „Alle“.
- **Zeiterfassung:** Die Summen über der Liste sind schlichte Kennzahlen statt umrandeter Pillen, die wie Filter aussahen. „Geschätzter Umsatz“ heißt „Wert der Zeiten“.
- **Brotkrumen** zeigen den Namen (Kunde, Projekt, Rechnungsnummer) statt „Kunde“ oder „Projekt“, und Fahrten liegen unter Belege, Vorlagen unter Einstellungen.
- **Stoppuhr:** In der Kopfleiste steht der Projektname statt Kundenkürzel wie „NM“. Die Auswahl wiederholt den Kundennamen nicht mehr in jeder Gruppe.
- **Plus-Menü** mit „Zeit erfassen“ und „Projekt“.
- **Handy:** Filter- und Reiterreihen, die über den Rand laufen, blenden dort aus, damit man sieht, dass es seitlich weitergeht. Das Demo-Band zeigt nur noch eine Zeile und klappt auf.
- **Kleinigkeiten:** „Dashboard“ heißt überall so (vorher teils „Übersicht“). Die Kundenliste schreibt „Rechnung als PDF“ bzw. „als XRechnung“. Das Mahnwesen sagt „Fällig am …, jetzt überfällig“. Absagegründe bei Angeboten haben eine Überschrift.

**Ansprache in Kundentexten: ich oder wir, passend zur Rechtsform**
- **Einheitlich ich oder wir:** Bisher schrieben Konditionen und englische Texte bei einer GmbH „wir“, E-Mails, Mahnungen, Nachfass-Text, Storno und die deutschen Vorlagentexte aber immer „ich“. Jetzt richten sich alle nach der Rechtsform in den Firmendaten: Wer allein arbeitet (keine Rechtsform, Einzelunternehmen, Freiberufler, e. K.), schreibt „anbei sende ich Ihnen meine Rechnung“. Eine Firma (GmbH, UG, GbR …) schreibt „anbei senden wir Ihnen unsere Rechnung“.
- **Vorlagen wechseln mit:** Änderst du die Rechtsform, wechseln unveränderte Standardtexte der Vorlagen in die passende Form, wie schon die Textbausteine. Eigene Texte bleiben, wie du sie geschrieben hast. Neue Vorlagen beginnen gleich in der richtigen Form.
- **e. K. schreibt „ich“:** Ein eingetragener Kaufmann ist eine Person. Bisher wechselten die Textbausteine bei „e. K.“ in die Wir-Form.
- **Baustein „Datenschutz“** ist neutral formuliert („wird eine Vereinbarung zur Auftragsverarbeitung geschlossen“), weil er sonst auch in der Ich-Form „wir“ sagte. Unveränderte Bausteine werden beim Update angepasst.
- **Hinweis am Feld „Rechtsform“:** Es sagt jetzt, dass es „ich“ oder „wir“ in Kundentexten bestimmt.
- Die App selbst spricht dich weiter überall per du an. Die Prüfung aller Oberflächentexte hat dort kein „Sie“, „ihr“ oder „wir“ gefunden.

**Behoben**
- **Stoppuhr unter einer Minute:** Versehentlich gestartet und gleich gestoppt bucht nichts mehr als volle Minute. Ein Hinweis bietet „Weiterlaufen lassen“ an.
- **Zeiteintrag bearbeiten:** Bei Einträgen unter einer Minute (Von gleich Bis) stand die Dauer als 0:00 in Rot da. Jetzt gilt die gespeicherte Dauer. Auf dem Handy überlappen Von, Bis und Stundensatz nicht mehr.
- **Beleg „Bezahlt“:** Der Schalter heißt jetzt immer „Bezahlt“, darunter steht bei offenen Belegen „Noch offen“. Vorher wechselte die Beschriftung mit dem Zustand, und „aus“ neben „Noch nicht bezahlt“ las sich wie das Gegenteil.
- **Projektzähler:** Der Reiter „Projekte“ zählt jetzt wie der voreingestellte Filter die aktiven Projekte, und der Hinweis „≥ 80 % Budget“ bezieht sich auf die sichtbaren Projekte.
- **Teilbezahlt und überfällig:** Im Kopf einer Rechnung steht beides, nicht erst in der Mahnkarte.
- **Zeitdialog auf dem Handy:** Abbrechen und Speichern bleiben unten sichtbar, statt angeschnitten zu werden.
- **„Mehr“ auf dem Handy:** Beim Öffnen springt kein Tooltip mehr auf, und Escape schließt das Blatt gleich beim ersten Mal. Das X heißt für Screenreader „Schließen“ statt „Close“.
- **Rundung:** Die Projektkarte rundet Stunden wie der Balken darüber (61,75 h statt 61,8 h), und „86 %“ bricht nicht mehr um.
- **Demo:** Der Software-Beleg kommt jetzt von einem deutschen Anbieter. Vorher stand dort ein irischer Anbieter mit deutscher Vorsteuer, obwohl die App solche Rechnungen zu Recht als Reverse Charge erklärt.

**Gut zu wissen**
- Die Datenbank bekommt beim Start zwei kleine neue Tabellen (Migrationen `running_timer` für die Stoppuhr und `month_close` für die Bestätigung im Monatsabschluss), vorher sichert quittiert sie wie immer. Eine dritte Migration passt den Baustein „Datenschutz“ an, sofern du ihn nicht selbst geändert hast.
- Hast du eine Rechtsform wie GmbH oder UG eingetragen, schreiben E-Mails, Mahnungen und unveränderte Vorlagentexte ab jetzt „wir“. Damit auch deine schon gespeicherten Vorlagentexte umschalten, speichere die Firmendaten einmal unter *Einstellungen*.

## 0.95.0 · 05.12.2026 · Auswertungen, Kunden- und Projektseiten

**Neu**
- **Auswertungen** als dritter Reiter unter *Berichte*, für Monat, Quartal oder Jahr, auch auf dem Handy gut lesbar:
  - **Kunden:** Umsatz je Kunde (in Rechnung gestellt, netto, Stornos gegengerechnet) mit Anteil und Vorjahr. Dazu die Zahlungsmoral: nach wie vielen Tagen der Kunde im Schnitt zahlt, wie viel davon pünktlich, was gerade überfällig ist. Ein ruhiger Hinweis, wenn die Hälfte des Umsatzes oder mehr von einem Kunden kommt.
  - **Ausgaben** nach Kategorie oder Lieferant, mit Anteil und Vorjahr. Schreibweisen wie „Adobe“ und „adobe“ zählen zusammen.
  - **Projekte** mit dem effektiven Stundensatz: Was abgerechnet ist, geteilt durch alle erfassten Stunden, auch die nicht abrechenbaren. Enthält eine Rechnung Zeiten aus zwei Projekten, teilt sich der Betrag nach Minuten auf.
  - **Angebote:** Angebotssumme gegen das daraus Abgerechnete, auch bei Teilrechnungen. Dazu das Jahr je Quartal: gesendet, Annahmequote, offene, Tage bis zur Antwort und die Absagegründe.
- Jede Zeile öffnet die einzelnen Rechnungen oder Belege dahinter.
- **Kundenseite:** Ein Klick in der Kundenliste öffnet jetzt eine eigene Seite statt des Bearbeitungsfensters. Dort stehen Umsatz im laufenden Jahr, Offenes (mit dem überfälligen Anteil, auch bei teilbezahlten Rechnungen) und wie schnell der Kunde im Schnitt zahlt, die letzten zehn Angebote und Rechnungen mit Status, die Projekte mit Budget und die Kontaktdaten. „Alle Rechnungen“ und „Alle Angebote“ öffnen die Listen, schon nach dem Kunden gesucht. Bearbeitet wird über „Bearbeiten“ im bekannten Seitenfenster.
- **Projektseite:** Ein Klick auf ein Projekt zeigt Budget, erfasste Stunden, Abgerechnetes, noch nicht Abgerechnetes und den effektiven Stundensatz, darunter die Zeiten nach Monat (mit Hinweis, ob und mit welcher Rechnung sie abgerechnet sind) und die Rechnungen des Projekts. Bearbeiten über „Bearbeiten“.
- **Budget in der Zeiterfassung:** Filterst du auf ein Projekt, steht sein Budget über den Zeiten. Schon ab 80 % sagt die Warnung deutlich, dass es Zeit ist, dem Kunden Bescheid zu geben, nicht erst, wenn das Budget überschritten ist. „Zum Projekt“ führt auf die Projektseite.

**Geändert**
- **Projekte leichter zu finden:** In der Zeiterfassung gibt es oben „Projekte und Budgets“, in der Auswahl „Kunde / Projekt“ unten „Projekte und Budgets verwalten“ bzw. „Projekt anlegen“. Projekte selbst liegen weiter unter *Kunden › Projekte*.
- **Suche:** Kunden und Projekte in der Suche führen auf ihre neuen Seiten.
- **Versionen erst beim Release:** Eine neue Nummer gibt es nicht mehr bei jeder Änderung, sondern nur, wenn ein Release erscheint. Die Version zählt dadurch langsamer und sagt nichts über die Nähe zu 1.0.

**Gut zu wissen**
- Die Auswertungen rechnen nach Rechnungs- bzw. Belegdatum. Die EÜR rechnet weiter nach Zahlungseingang, deshalb weichen die Summen voneinander ab.
- Keine Datenbankänderung.

**Behoben**
- **Dialoge passen immer ins Fenster:** Wird ein Dialog höher als der sichtbare Bereich, etwa „Versenden“ mit langem E-Mail-Text auf einem Laptop mit 800 px Höhe oder auf dem Handy, scrollt er in sich, statt oben und unten abgeschnitten zu werden. Im Versenden-Dialog richtet sich das Textfeld nach der Fensterhöhe und scrollt selbst, „E-Mail-Text kopieren“ bleibt auf dem Handy unten sichtbar.
- Die Kopfzeile der Berichte bricht auf mittelbreiten Bildschirmen (etwa 1280 bis 1600 px) nicht mehr mitten in den Gruppen um: Berichtsart und Zeitraum bleiben zusammen, die Knöpfe stehen geschlossen rechts daneben oder in einer eigenen Zeile.

**Webseite**
- Neuer Abschnitt „Wissen, was sich lohnt“ mit Screenshot der Auswertungen.
- Neue Kacheln für Jahresabschluss, wiederkehrende Rechnungen und Fahrten mit dem eigenen Auto.

## 0.94.0 · 05.12.2026 · Jahresabschluss und Offene Posten

**Neu**
- **Jahresabschluss** unter *Berichte › Jahresabschluss*: eine Checkliste wie der Monatsabschluss. Die Häkchen setzen sich aus den Daten: Belege verbucht, nichts in Klärung, Bankumsätze zugeordnet, keine Rechnungsentwürfe, Zeiten abgerechnet, alle Voranmeldungen abgegeben (mit den fehlenden Monaten oder Quartalen). Zwei Punkte hakst du selbst ab: Privatanteile geklärt und Offene Posten geprüft. Danach „2026 abschließen“.
- **Das Jahr in Zahlen:** Einnahmen, Ausgaben und Überschuss der EÜR, mit Weg zu allen Buchungen.
- **Offene Posten zum Stichtag:** offene Forderungen und unbezahlte Belege zum 31.12. oder einem anderen Tag, als CSV für Excel und die Steuerberatung. Aus den Zahlungsdaten rekonstruiert: Eine Rechnung vom Dezember, im Januar bezahlt, ist zum 31.12. offen; Teilzahlungen zählen bis zum Stichtag; eine Stornorechnung hebt die Rechnung ab ihrem Datum auf.
- **Für die Steuerberatung an einem Ort:** Steuer-Paket des Jahres, EÜR als PDF und, wenn eingerichtet, der DATEV-Export für Rechnungen und Belege.
- **Karte im Dashboard** vom 1. Dezember bis Ende Juli (Abgabefrist): „Jahr 2026 abschließen“ mit Fortschritt, bis das Jahr abgeschlossen ist. Nur wenn es im Jahr schon Rechnungen oder verbuchte Belege gibt, eine frische Installation bleibt ruhig.

**Gut zu wissen**
- Abschließen hält fest, dass alles erledigt ist; Buchungen bleiben änderbar, und „Wieder öffnen“ geht jederzeit. Festgeschriebenes bleibt wie immer festgeschrieben.
- Privatanteile (Auto, Telefon, Internet) rechnet quittiert noch nicht. Der Punkt erinnert daran, sie mit der Steuerberatung zu klären.
- Die Datenbank bekommt beim Start eine neue Tabelle (Migration `year_close`), vorher sichert quittiert sie wie immer.

## 0.93.0 · 04.12.2026 · Besser lesbar auf dem Handy

**Geändert**
- **Angebote und Rechnungen auf dem Handy:** Die Nummer steht vollständig da, statt abgeschnitten („Angebot MD-A-20261130…“). Die Aktionen liegen in einer festen Leiste unten über der Tab-Leiste, die Hauptaktion breit. Statt der A4-Vorschau in Daumengröße gibt es „PDF ansehen“; Zahlungen und Übersicht rücken nach oben.
- **Editor auf dem Handy:** „Speichern“ und „Abschließen“ bleiben in der Leiste unten erreichbar, auch ganz unten im Formular. Die eingebettete Vorschau ist ein Knopf „Vorschau ansehen“.
- **Listen kompakter:** Datum oder Frist und die Aktion (etwa „Als bezahlt buchen“) teilen sich auf dem Handy eine Zeile, statt je eine eigene zu belegen. Gilt für Belege, Angebote, Rechnungen, Kunden, Fahrten, Leistungen und Abos.
- **Größerer Kleintext:** Hinweise, Unterzeilen und Beschriftungen sind auf dem Handy 13 statt 12 px, einzelne 11-px-Beschriftungen gibt es in der Oberfläche nicht mehr.
- **Größere Tippflächen:** Knöpfe, Hilfe-Symbole und Textknöpfe wie „Ausblenden“ haben auf Touch-Geräten eine unsichtbar größere Trefferfläche, Filter-Reiter sind mindestens 36 px hoch.
- **Tab-Leiste:** Übersicht, Angebote, Rechnungen und „Mehr“. Belege liegen unter „Mehr“ und unter „+“ › „Beleg hochladen“; wartet dort etwas, zeigt „Mehr“ einen Punkt. Der erste Tab heißt jetzt wie die Seite: „Übersicht“ statt „Heute“.
- **Ruhigere Kopfzeile:** Die Stoppuhr zeigt auf dem Handy nur den Start-Knopf, solange sie nicht läuft. Hell/Dunkel liegt unter „Mehr“.
- **Beleg ohne Datei** (Kontoauszug genügt): Auf dem Handy kein leeres Feld mehr über dem Formular. Mit Datei ist das Bild etwas kleiner.

**Behoben**
- Im Angebots-Editor ragte „Bedingungen und Schluss“ auf dem Handy rechts aus dem Bild, der Knopf „Bausteine“ war abgeschnitten. Dieselbe Ursache steckte in 68 Rastern der App (Spalten erst ab einem Breakpoint); sie haben jetzt eine feste Handy-Spalte.

**Gut zu wissen**
- Der Handy-Test prüft jetzt auch einzelne Elemente, die über den Rand ragen, und deckt die Editoren für Angebot und Rechnung ab.
- Die Regeln fürs Handy stehen in `DESIGN_PRINCIPLES.md` (Abschnitt 7a).

## 0.92.1 · 04.12.2026 · PDFs auf dem iPhone vom Homescreen

**Behoben**
- **Kein Ausweg aus der PDF auf dem iPhone:** Lief quittiert vom Homescreen (Vollbild ohne Browserleiste), öffneten PDFs von Angeboten, Rechnungen und Mahnungen im App-Fenster, und es gab keinen Weg zurück. Das galt auch für die PDF-Vorschau, die eigentlich ein neues Fenster öffnet. Jetzt zeigt quittiert Dateien dort in einer eigenen Ansicht mit „Schließen“ und „Teilen“. „Teilen“ öffnet das Menü des iPhones: In Dateien sichern, Mail, AirDrop.
- Dasselbe gilt für alle anderen Dateien der App vom Homescreen aus: Versand-Paket, XRechnung, Steuer-Paket, DATEV-Export, ELSTER-Datei, Sicherung und Belege.

**Gut zu wissen**
- Im normalen Browser ändert sich nichts: Dort laden die Knöpfe die Dateien wie bisher herunter.
- Ein Klick-Abfänger in der App erkennt den Vollbild-Modus (`display-mode: standalone` bzw. `navigator.standalone` auf iOS) und gilt für alle Datei-Links, auch künftige.

## 0.92.0 · 04.12.2026 · Bankimport für jede Bank

**Neu**
- **Spalten selbst zuordnen:** Kennt quittiert das CSV-Format einer Bank nicht, öffnet sich „Spalten zuordnen“. Du sagst einmal, welche Spalte Datum, Betrag (oder Soll und Haben), Name, Verwendungszweck, IBAN, Valutadatum und Referenz enthält. Eine Vorschau zeigt die ersten Umsätze, bevor etwas importiert wird. Kopfzeile, Trennzeichen, Zeichensatz, Datumsformat und Dezimalzeichen lassen sich einstellen.
- **Bankprofile:** „Als Bankprofil merken“ speichert die Zuordnung. Beim nächsten Import erkennt quittiert das Format an der Kopfzeile und liest es ohne Nachfrage. Unter *Einstellungen › Bankprofile* lassen sich Profile umbenennen und löschen.
- **Zuordnung prüfen:** Nach jedem CSV-Import öffnet „Zuordnung prüfen“ denselben Schritt mit der verwendeten Zuordnung. Änderst du etwas, ersetzt quittiert den Import.
- **Import zurücknehmen** unter „Bisherige Importe“, solange kein Umsatz daraus zugeordnet oder ignoriert ist.
- **Weitere Banken fest eingebaut:** ING, Commerzbank, Deutsche Bank und Fyrst, Postbank, comdirect, Revolut Business, Wise, PayPal und Holvi, zusätzlich zu Sparkasse, Volksbank, DKB, N26, Kontist, Qonto und Vivid. „Spalten selbst zuordnen“ unter der Upload-Fläche geht für jede Datei.

**Behoben**
- **Glatte Beträge mit Tausenderpunkt** wie „1.190“ (so exportiert die DKB) wurden als 1,19 € gelesen. quittiert erkennt das Dezimalzeichen jetzt aus allen Beträgen der Datei.
- Bei getrennten Spalten für Zahler und Empfänger (DKB, Wise) steht bei Eingängen der Zahler und bei Ausgängen der Empfänger als Gegenseite, nicht mehr der eigene Name.

**Gut zu wissen**
- Ohne Namensspalte (Commerzbank, comdirect) liest quittiert den Namen aus „Auftraggeber:“ oder „Empfänger:“ im Buchungstext.
- Die fest eingebauten Formate sind nach den öffentlich beschriebenen Exporten der Banken nachgebaut und getestet. Weicht eine Bank davon ab, hilft „Spalten selbst zuordnen“, und eine Rückmeldung mit der Kopfzeile verbessert die Erkennung für alle.
- Die Datenbank bekommt beim Start eine neue Tabelle (Migration `bank_profiles`), vorher sichert quittiert sie wie immer.

## 0.91.0 · 04.12.2026 · Rechnungen als ZUGFeRD

**Neu**
- **Die Rechnungs-PDF ist die E-Rechnung:** Beim Festschreiben entsteht die PDF als PDF/A-3 mit eingebetteter Rechnung nach ZUGFeRD 2.3 / Factur-X, Profil EN 16931. Dein Kunde bekommt eine einzige Datei: lesbar wie bisher, und seine Buchhaltung übernimmt die Daten direkt. Das gilt in Deutschland als E-Rechnung.
- **Versand-Paket und E-Mail-Text** passen sich an: Ist die PDF eine ZUGFeRD-Rechnung, liegt keine zweite XML-Datei bei, damit der Kunde die Rechnung nicht doppelt erfasst. Für Behörden (Leitweg-ID) kommt die XRechnung wie bisher dazu, ihre Portale verlangen reines XML.
- Im Menü einer Rechnung heißt der Download dann „PDF herunterladen (ZUGFeRD)“, in der Zeitleiste „Archiviert (PDF mit E-Rechnung + XRechnung)“.
- **Systemcheck:** Die Systemseite prüft auch die ZUGFeRD-Erzeugung mit einer Testrechnung.

**Behoben**
- **Kleinunternehmer ohne USt-IdNr.:** Ohne USt-IdNr. und ohne Handelsregister fehlte der E-Rechnung eine Kennung des Verkäufers (Regel BR-CO-26), auch in der XRechnung. Jetzt steht die Steuernummer zusätzlich als Verkäuferkennung (BT-29) darin, und der E-Rechnung-Check kennt die Regel.
- Ohne Leistungsdatum bleibt kein leeres Lieferelement mehr in der ZUGFeRD-Datei; es gilt das Rechnungsdatum.

**Geändert**
- Die XRechnung enthält die Kundennummer als Käuferkennung (BT-46), wie die ZUGFeRD-Datei.
- Der **XRechnung-Check** heißt jetzt **E-Rechnung-Check**, denn er gilt für ZUGFeRD und XRechnung. Ohne Leitweg-ID bleibt er ruhig; fehlt noch etwas, sagt er „sonst normale PDF“.

**Gut zu wissen**
- ZUGFeRD und XRechnung entstehen aus denselben Daten mit denselben Beträgen. Die eingebettete Datei heißt `factur-x.xml`.
- **Geprüft mit dem Mustang-Validator** (veraPDF für PDF/A-3b, Schematron für EN 16931 und XRechnung): alle fünf Vorlagen mit und ohne Logo, Kleinunternehmer, Storno, Reverse Charge, ohne Leistungsdatum und mit Sonderzeichen im Firmennamen, jeweils als ZUGFeRD-PDF und als XRechnung. Alle gültig, ohne Warnungen.
- Schon festgeschriebene Rechnungen bleiben, wie sie sind: Ihre archivierte PDF ändert sich nie (GoBD). ZUGFeRD gibt es für alles, was ab jetzt festgeschrieben wird.
- Fehlt der Rechnung etwas für die E-Rechnung (etwa die IBAN), entsteht wie bisher eine normale PDF.
- Die Datenbank bekommt beim Start eine neue Spalte (Migration `zugferd`), vorher sichert quittiert sie wie immer.

## 0.90.0 · 04.12.2026 · Voranmeldung als Datei für Mein ELSTER

**Neu**
- **Datei für Mein ELSTER:** In *Berichte › Umsatzsteuer* gibt es zu jedem Monat oder Quartal deines Voranmeldungszeitraums die Karte „Mit Mein ELSTER abgeben“. Die Datei enthält Zeitraum, Steuernummer und alle Kennziffern. Mein ELSTER liest sie im Formular „Umsatzsteuer-Voranmeldung“ unter *Datenübernahme › XML-Import* ein, du prüfst und sendest dort. Kein Abtippen mehr, keine Tippfehler.
- **Berichtigung:** Hast du den Zeitraum schon als abgegeben markiert, ist die Datei als berichtigte Anmeldung gekennzeichnet (Kz 10) und heißt `UStVA_<Zeitraum>_Berichtigung.xml`.
- **„So geht’s“:** Eine kurze Anleitung in fünf Schritten, mit dem Betrag aus Kz 83 zum Vergleichen.
- **Bundesland des Finanzamts** in den Einstellungen bei der Steuernummer. Daraus rechnet quittiert die Steuernummer ins 13-stellige ELSTER-Format um, für alle 16 Länder. Passt die Nummer nicht zum Land, sagt das Formular es gleich beim Speichern. Die 13 Ziffern aus Mein ELSTER gehen auch.

**Gut zu wissen**
- quittiert sendet selbst nichts und braucht weder ELSTER-Zugang noch Zertifikat. Anmelden, Prüfen und Absenden passieren in Mein ELSTER mit deinem eigenen Zugang. Danach wie bisher „Als abgegeben markieren“.
- Die Datei folgt der Anleitung zum Hochladen von Formulardaten in Mein ELSTER: nur die Nutzdaten, Zeichensatz ISO-8859-15. Die Hersteller-ID (Kz 09) übernimmt Mein ELSTER beim Import nicht, eine eigene ist für diesen Weg nicht nötig.
- Fehlen Steuernummer oder Bundesland, zeigt die Karte, was fehlt, und führt zu den Einstellungen. Die Kopier-Knöpfe für einzelne Kennziffern bleiben.
- Die Datenbank bekommt beim Start eine neue Spalte (Migration `tax_state`), vorher sichert quittiert sie wie immer.

## 0.89.0 · 04.12.2026 · Angebote in neuen Fassungen

**Neu**
- **Neue Fassung anlegen:** Bei gesendeten und abgelehnten Angeboten unter *Status › Überarbeiten*. quittiert kopiert das Angebot mit Kunde, Texten, Gliederung und Positionen als Entwurf, mit Datum heute und neuer Gültigkeit. Beim Abschließen der neuen Fassung bekommt das alte Angebot den Status **Ersetzt**.
- **Nachträglich verknüpfen:** Mit *Ersetzt durch …* wählst du bei einem älteren Angebot die spätere Fassung aus. Zur Auswahl stehen festgeschriebene Angebote an denselben Kunden, die gleich alt oder neuer sind. So lassen sich auch Ketten aus mehreren Fassungen und schon abgelehnte Angebote nachtragen. *Verknüpfung lösen* macht das rückgängig; ein abgelehntes Angebot ist danach wieder abgelehnt, mit seinem Grund.
- Ersetzte Angebote zeigen, wodurch sie ersetzt sind, die neue Fassung zeigt, welches Angebot sie ersetzt. In der Liste stehen ersetzte Angebote eingeklappt unter „Durch neue Fassung ersetzt“ und im Filter „Ersetzt“.
- **Protokoll für Angebote:** Verknüpfen und Lösen stehen mit Zeitpunkt im Protokoll beider Angebote.

**Geändert**
- **Annahmequote zählt Vorgänge statt Fassungen:** Ersetzte Angebote zählen weder als offen noch als abgelehnt. Drei Fassungen mit einem Auftrag ergeben 100 % statt 33 %. Die Karte nennt, wie viele ersetzte Fassungen nicht mitzählen.
- Ersetzte Angebote lassen sich nicht mehr annehmen, ablehnen oder in eine Rechnung umwandeln; das geht über die neue Fassung.

**Gut zu wissen**
- Festgeschriebene Angebote bleiben unlöschbar, auch ersetzte: Nummer, Inhalt und archiviertes PDF ändern sich nie. Gespeichert wird nur der Status und ein Verweis der neuen auf die alte Fassung; der GoBD-Schutz der Inhalte bleibt unverändert.
- Die Datenbank bekommt beim Start eine neue Spalte (Migration `quote_revisions`), vorher sichert quittiert sie wie immer.

## 0.88.0 · 03.12.2026 · Einrichtungs-Code selbst wählen

**Neu**
- **Einrichtungs-Code per Umgebungsvariable:** Wer `SETUP_CODE` setzt (mindestens 8 Buchstaben oder Ziffern), richtet quittiert mit diesem Code ein und muss nicht im Server-Protokoll suchen. Groß- und Kleinschreibung, Leer- und Bindestriche spielen keine Rolle. Der Code erscheint dann nicht im Protokoll. Ist er zu kurz, gilt weiter der erzeugte Code, und das Protokoll weist darauf hin.
- Die Einrichtungsseite erklärt jeweils den passenden Weg: selbst gewählter Code, Logs bei Sliplane oder Protokoll bei Docker, mit Hinweis auf `SETUP_CODE`.

**Geändert**
- Die Anleitung ohne Technik trägt `SETUP_CODE` bei Sliplane gleich mit ein; die Suche in den Logs ist nur noch der Weg ohne eigenen Code.
- `docker-compose.yml`, `.env.example`, `docs/betrieb.md` und `docs/selbst-hosten.md` nennen die neue Variable.
- Anleitung und README verlinken Sliplane mit einem Empfehlungslink und sagen das dazu.

## 0.87.0 · 02.12.2026 · Ohne Technik einrichten

**Neu**
- **Anleitung für Nicht-Techniker** (`docs/einrichten-ohne-technik.md`): quittiert nur im Browser bei Sliplane einrichten, einer Firma aus Berlin mit Servern in Deutschland. Rund 11 € im Monat mit Speicher und täglicher Sicherung, 48 Stunden kostenlos zum Ausprobieren. Mit Kosten, Konto, Server, den genauen Feldern, Einrichtungs-Code, Sicherung, Updates und Kündigen ohne Datenverlust.
- **Andere Anbieter:** Die Anleitung nennt die Werte, die jeder Anbieter braucht (Image, Port, Speicherort, Arbeitsspeicher, Health Check), und Nodion aus Stuttgart als günstigere Alternative.
- **Hinweise passend zu Sliplane:** Die Einrichtungsseite sagt, wo der Einrichtungs-Code steht, der Hinweis auf eine neue Version nennt „Redeploy“ statt Docker-Befehlen. Erkannt an `SLIPLANE_SERVICE_ID`.

**Geändert**
- README und Website verweisen auf den Weg ohne Terminal.

## 0.86.0 · 02.12.2026 · Mit Beispieldaten ausprobieren

**Neu**
- **Beispieldaten in der eigenen Installation:** In einer leeren Installation bietet die Willkommenskarte „Mit Beispieldaten starten“ an. Ein Klick lädt die ausgedachte Muster Digital GmbH mit Rechnungen, Angeboten, Belegen, Kunden und Zeiten, wie in der Online-Demo.
- **Beispieldaten entfernen:** Solange sie geladen sind, steht oben ein Hinweisband. „Beispieldaten entfernen“ löscht nach einer Rückfrage alles, auch Festgeschriebenes und was du selbst dazu eingetragen hast, und startet mit einer leeren Buchhaltung und den „Ersten Schritten“. Passwort und Einstellungen der Sicherung bleiben.

**Zum Wissen**
- Laden geht nur, solange keine Firmendaten, Kunden, Dokumente, Belege, Zeiten, Umsätze, Projekte, Fahrten oder Anlagen da sind. Entfernen geht nur mit der Markierung, die beim Laden entsteht (`storage/config/beispieldaten.json`). Echte Buchhaltung kann so nicht versehentlich gelöscht werden.
- Während der Beispieldaten sind die „Ersten Schritte“ ausgeblendet, sie gehören zur ausgedachten Firma.
- Das Leeren der Datenbank teilt sich der Demo-Modus jetzt mit den Beispieldaten (`src/lib/server/wipe-data.ts`).

## 0.85.1 · 02.12.2026 · Demo: Datenschutz verlinkt

**Behoben**
- **Hinweisband der Demo verlinkt die Datenschutzerklärung,** sobald die Nutzungsstatistik an ist („mehr dazu“). Standard ist die Erklärung der quittiert-Website, für eine eigene Demo `DEMO_PRIVACY_URL` setzen (nur https, sonst bleibt die Statistik aus).
- **Klicks im Hinweisband zählen nicht mehr doppelt:** Sie erscheinen nur noch mit ihrem eigenen Ereignis, nicht zusätzlich als `ausstieg-link`.

## 0.85.0 · 02.12.2026 · Demo: Nutzungsstatistik und Rückmeldung

**Neu**
- **Anonyme Nutzungsstatistik, nur in der Demo:** Mit `DEMO_ANALYTICS_ID` (Website-ID aus Umami) lädt die Demo das Umami-Skript. Es zählt Seitenaufrufe und die Klicks auf „Rückmeldung geben“, „Selbst installieren“ und die Beispieldateien, ohne Cookies, ohne Inhalte, ohne Beträge und Namen, und beachtet „Do Not Track“. Das Hinweisband sagt es offen. Ohne die Variable bleibt alles aus.
- **Ereignisse für Funktionen und Ausstiege:** Suche geöffnet, Tastenkürzel-Liste, Stoppuhr gestartet, Beleg hochgeladen, Kontoauszug importiert, Rechnung oder Angebot festgeschrieben, Angebot in Rechnung umgewandelt, Texte auf Englisch umgeschaltet, dazu jeder Link aus der Demo heraus (nur der Zielhost). Die Ereignisse feuern bei Erfolg und tragen nie Inhalte. Die Liste steht in `docs/demo.md`.
- **Datenschutzerklärung der Website** um Online-Demo, Nutzungsstatistik und Rückmeldung ergänzt.
- **„Rückmeldung geben“ im Hinweisband:** öffnet ein vorbereitetes GitHub-Formular (`demo-feedback`). Das Band bittet außerdem, keine echten Belege hochzuladen.

**Zum Wissen**
- Normale Installationen laden nie ein fremdes Skript: ohne `DEMO=1` greift weder die Statistik noch das Band.
- `DEMO_ANALYTICS_SRC` zeigt auf eine selbst betriebene Umami-Instanz (nur https). Einrichtung in `docs/demo.md`.

## 0.84.2 · 02.12.2026 · Online-Demo

**Neu**
- **Online-Demo zum Ausprobieren:** https://quittiert-latest.onrender.com zeigt die ausgedachte Muster Digital GmbH, ohne Anmeldung und jede Nacht frisch. Verlinkt auf der Website (als erster Knopf) und in der README.

**Behoben**
- **Dashboard, Karte „Verfügbares Netto“:** „Steuer-Rücklage 35 %“ brach um, und das Minuszeichen stand in einer anderen Zeile als der Betrag. Prozentangabe und Beträge bleiben jetzt zusammen.

**Geändert**
- Website: Der veraltete Hinweis, der Quellcode erscheine erst noch, ist ersetzt durch Links zu GitHub und zur Anleitung fürs Selbst-Hosten.
- Demo-Anleitung: Fly.io mit `fly.demo.toml` als Weg mit schnellem Start, Render kostenlos mit langsamem Aufwachen; Koyeb ist für neue Konten nicht mehr kostenlos.

## 0.84.1 · 01.12.2026 · Belege auf dem Handy bedienbar

**Behoben**
- **Beleg auf dem Handy prüfen** (nach dem Fotografieren): Die Leiste mit „…“, „Klärungsbedarf“ und „Verbuchen“ lag je nach Gerät unter der Tab-Leiste. Fingertipps landeten dann in der Tab-Leiste, und Löschen über „…“ ging scheinbar nicht. Betroffen waren kleine iPhones und alle, bei denen Safari-Leisten Platz brauchen. Die Seite scrollt jetzt normal (Beleg oben, Formular darunter), die Leiste steht fest über der Tab-Leiste und bleibt auf einer Zeile; auf sehr schmalen Bildschirmen zeigt „Klärungsbedarf“ nur das Symbol.

**Verbessert**
- **Größere Knöpfe auf dem Handy:** Aktionen im Beleg und „Zurück“ sind mindestens 44 px hoch, Einträge in Menüs auf Touch-Bildschirmen ebenfalls größer.
- Neuer Browser-Test auf iPhone-SE-Größe: Foto hochladen, Knöpfe erreichbar und groß genug, Beleg gleich wieder löschen.

## 0.84.0 · 01.12.2026 · Fotos von Kassenzetteln besser erkennen

**Verbessert**
- **Fotografierte Belege** (Kamera oder Bild hochladen): Vor der Texterkennung bereitet der Browser das Foto auf. Er findet den Zettel, schneidet ihn aus, macht den Tisch an schräg liegenden Kanten weiß, gleicht Schatten und ungleichmäßiges Licht aus und bringt lange Kassenzettel auf eine gut lesbare Größe. Gespeichert wird weiter das unveränderte Original (GoBD).
- Gemessen an künstlichen Handyfotos langer Kassenzettel (dunkler, grauer und heller Tisch, Schatten, 16 und 48 Positionen): Bisher wurde höchstens das Datum erkannt, jetzt Betrag, Datum, Netto und Steuer in allen Fällen und jede Position. Saubere Scans und Bilder werden genau wie vorher erkannt.
- **Vorschaubild** in der Belegliste zeigt bei Fotos nur den Zettel, ohne Tisch drumherum.
- **„Neu analysieren“** bereitet jetzt auch JPEG- und PNG-Fotos auf, nicht nur PDFs und WebP.

**Zum Wissen**
- Liegt der Zettel auf einem fast gleich hellen Untergrund, findet die App das Papier nicht immer. Dann bleibt das ganze Foto, nur Licht und Größe werden angepasst; die Erkennung war im Test trotzdem vollständig.
- Zum Nachmessen: `npx tsx scripts/ocr-fotos.mts`.

## 0.83.0 · 01.12.2026 · Demo-Modus

**Neu**
- **Demo-Modus** für eine öffentliche Demo: `DEMO=1` macht aus dem normalen Docker-Image eine Vorführung mit den Beispieldaten der Muster Digital GmbH, ohne Anmeldung. Anleitung für kostenlose Anbieter (Koyeb, Render) in [`docs/demo.md`](./docs/demo.md).
  - Beim Start und jede Nacht um 3 Uhr wird alles zurückgesetzt: Tabellen leeren, Uploads, Archiv und Einstellungsdateien löschen, Beispieldaten relativ zum heutigen Datum neu anlegen.
  - Ein Hinweisband oben sagt, dass alle Besucher dieselbe Demo sehen, und verlinkt Beispielbelege, Beispiel-Kontoauszüge und den Quellcode.
  - Abgeschaltet sind Sicherung nach Zeitplan (keine Verbindungen zu fremden Zielen), KI-Zugang (MCP), Hinweis auf neue Versionen, Einrichtung und Passwort. Alles andere lässt sich ausprobieren, auch Belege mit Texterkennung und Bankimport.

**Zum Wissen**
- **Schutz für echte Daten:** Der Demo-Modus leert nur eine leere Datenbank oder eine, die schon eine Demo war (Datei `DEMO` im Speicherordner). Findet er Daten ohne diese Datei, bricht der Start ab und löscht nichts.
- Gemessen mit Produktions-Build: rund 400 MB Arbeitsspeicher beim Durchklicken aller Seiten und einem Beleg mit Texterkennung. Die Gratis-Instanzen mit 512 MB reichen.
- Die Beispieldaten für `npm run db:seed` und den Demo-Modus kommen aus einer gemeinsamen Funktion (`prisma/seed-data.ts`).

## 0.82.0 · 30.11.2026 · Rücklage: Einzahlungen statt Summe

**Geändert**
- **Steuer-Rücklage eintragen** (*Rücklage ansehen*): Statt eines dauerhaft offenen Felds für die Jahressumme gibt es den Knopf „Betrag zurückgelegt“. Du tippst nur die neue Überweisung ein, die App zählt sie zum Stand hinzu und meldet die neue Summe. Vorgeschlagen ist der Betrag, der noch fehlt.
- **„Stand korrigieren“** setzt die Summe direkt, etwa nach einem Tippfehler oder nachdem du Steuern aus der Rücklage bezahlt hast.
- Im Monatsabschluss heißt der Knopf beim Punkt „Rücklage zurückgelegt“ jetzt „Zurücklegen“.

## 0.81.1 · 30.11.2026 · Steuer-Rücklage sauber im Kasten

**Behoben**
- **Steuer-Rücklage** (*Rücklage ansehen* auf der Startseite): Bei langen Bezeichnungen wie „Aus bezahlten Rechnungen im November“ ragten die Beträge aus ihren Kästen. Die Bezeichnung steht jetzt über dem Betrag und bricht bei Bedarf um. Auf schmalen Bildschirmen trennen sich außerdem Beträge und Prozentsatz nicht mehr mitten im Wert.

## 0.81.0 · 30.11.2026 · Sicherung ins Netz: SFTP, WebDAV, S3

**Neu**
- **Ziele im Netz für die Sicherung nach Zeitplan** (*Einstellungen › System*): neben dem Ordner jetzt auch
  - **SFTP**, etwa eine Hetzner Storage Box oder ein NAS mit SSH, mit Passwort oder privatem Schlüssel. Die App merkt sich beim Einrichten den Schlüssel des Servers und bricht ab, wenn sich später ein anderer Server meldet.
  - **WebDAV**, etwa Nextcloud, ownCloud oder die Storage Box.
  - **S3-Speicher**: AWS, Backblaze B2, Cloudflare R2, Hetzner Object Storage, MinIO und andere, mit Ordner im Bucket.
- **„Verbindung prüfen“** testet Anmeldung und Schreibrecht und legt den Zielordner bei Bedarf an.

**Geändert**
- Jede Sicherung entsteht erst vollständig im Temp-Ordner des Servers und wird dann ins Ziel geladen. Ein Abbruch beim Hochladen hinterlässt im Ziel nichts Halbes.
- Damit taugt die Sicherung nach Zeitplan auch auf Fly.io: Ein Ziel im Netz liegt nicht auf dem Daten-Volume.

**Zum Wissen**
- Zugangsdaten liegen wie das Passwort der Verschlüsselung nur in `storage/config/sicherung.json`. Einstellungen aus 0.80 (nur Ordner) werden übernommen.
- Neue Abhängigkeiten: `ssh2` (SFTP) und `@aws-sdk/client-s3` (S3). WebDAV kommt ohne Zusatzpaket aus.

## 0.80.1 · 30.11.2026 · Alter Name aufgeräumt

**Geändert**
- Letzte Stellen mit dem früheren Arbeitsnamen ersetzt: Paketname, Docker- und Fly-Kommentare, Vorgaben der NAS-Skripte (`/volume1/quittiert` für neue Einrichtungen; bestehende behalten ihren Ordner aus `.env.nas`), Beispiel-Befehle in `docs/betrieb.md`, die Anweisung für KI-Assistenten im YAML-Format.
- `ARCHITECTURE.md` auf den aktuellen Stand gebracht: neue Datenmodelle (Anlagen, Fahrten, Voranmeldungen, Textbausteine, Änderungsprotokoll, KI-Zugang) und ihre Trigger, Einrichtungs-Assistent, Sicherung nach Zeitplan, Releases, Platzhalter-Konvention mit `npm run check:private`.

**Zum Wissen**
- Unverändert bleiben der Name des Fly-Volumes (`buchhaltung_daten`) und die Dateinamen der GitHub-Sicherung, damit bestehende Installationen weiterlaufen.

## 0.80.0 · 30.11.2026 · Sicherung nach Zeitplan

**Neu**
- **Sicherung nach Zeitplan** unter *Einstellungen › System*: Die App legt täglich, wöchentlich (montags) oder monatlich (am 1.) zu einer Uhrzeit deiner Wahl eine vollständige Sicherung in einem Ordner ab, etwa auf einer eingebundenen NAS-Freigabe. Ohne GitHub, ohne Skript.
  - **Verschlüsselt** im selben Format wie die GitHub-Sicherung; entschlüsseln mit `scripts/backup-crypt.sh` oder openssl. Das Passwort liegt nur auf dem Server und nicht in der Sicherung.
  - **Aufbewahrung:** Du legst fest, wie viele Sicherungen bleiben. Die App löscht nur ihre eigenen älteren Dateien.
  - **„Prüfen“** testet den Ordner und warnt, wenn er auf demselben Datenträger wie die App-Daten liegt. **„Jetzt sichern“** sichert sofort.
  - Verpasste Termine holt die App beim nächsten Start nach, nach einem Fehlschlag versucht sie es eine Stunde später erneut.
- `docker-compose.yml`: auskommentierte Zeile, um einen Ordner für die Sicherung einzubinden.

**Geändert**
- Die Sicherung nach Zeitplan zählt für den Hinweis „Sicherung fehlt“ auf dem Dashboard und für „Erste Schritte“ wie der Abruf über GitHub oder ein Download.

**Zum Wissen**
- Einstellungen in `storage/config/sicherung.json`, keine Datenbankänderung. Nach einer Wiederherstellung auf einem neuen Server die Sicherung neu einrichten.
- Ziele im Netz (SFTP, WebDAV, S3) und eine Meldung per E-Mail folgen.

## 0.79.3 · 29.11.2026 · Landingpage über GitHub Pages

**Neu**
- **Landingpage** unter https://dirkschmid.github.io/quittiert/, veröffentlicht direkt aus diesem Repository (`.github/workflows/pages.yml`), sobald sich `site/` auf `main` ändert. Der Workflow bricht ab, solange das Impressum Platzhalter enthält.

**Geändert**
- `scripts/site-publish.sh` entfällt, ein eigenes Repository für die Seite ist nicht mehr nötig.

## 0.79.2 · 29.11.2026 · Bereit für ein öffentliches Repository

**Geändert**
- **Ausrollen auf Fly.io und die nächtliche Sicherung über GitHub laufen nur noch in privaten Repositories.** Beide legen eine verschlüsselte Sicherung als Artefakt ab, und Artefakte eines öffentlichen Repositorys kann jeder herunterladen.
- Links der Landingpage führen direkt zum Repository.

**Neu**
- **Prüfung auf persönliche Daten** (`npm run check:private`, auch in der CI): bricht ab, wenn eine IBAN außer den bekannten Beispiel-IBANs oder eine deutsche Handynummer in Code, Tests oder Doku steht.
- `SECURITY.md`: wie man Sicherheitslücken vertraulich meldet.

## 0.79.1 · 29.11.2026 · Beispielbelege neutral

**Geändert**
- **Beispielbelege in `docs/beispielbelege/`** neu erzeugt: Die Hosting-Rechnung stammt jetzt von der erfundenen „Serverwerk Online GmbH“ statt einer nachgebildeten Rechnung einer echten Firma, Empfängerin beider PDF-Rechnungen ist „Erika Muster“. Die ZUGFeRD-Rechnung trägt die Factur-X-Daten aus der Testvorlage. Demo-Daten und Tests nutzen denselben erfundenen Hoster.

**Zum Wissen**
- Neuer Test prüft, dass die E-Rechnung im Beispiel-PDF gefunden und gelesen wird.

## 0.79.0 · 29.11.2026 · Vorlagen: Farben überarbeitet

**Neu**
- **Neue Farbschemata** im Vorlagen-Editor: Schiefer & Smaragd, Marine & Messing, Petrol & Rost, Bordeaux & Kupfer, Indigo & Himmel, Aubergine & Rosé, Wald & Moos und Schwarz. Sie sind im Druck klar zu unterscheiden, und beide Farben jedes Schemas sind als Text gut lesbar (mindestens 4,5 : 1 auf Weiß).

**Geändert**
- **Die Akzentfarbe gilt jetzt in jeder Design-Variante** für den Gesamtbetrag. Bisher wirkte sie nur bei „Studio Clean“ und „Editorial Mono“; bei „Leiste“, „Kopfband“ und „Akzent“ war sie unsichtbar. Jetzt: Leiste mit Linie in der Akzentfarbe über dem Betrag, Kopfband mit Fläche in der Akzentfarbe, Akzent mit Strich unter dem Titel und Betrag in der Akzentfarbe. Mahnungen ebenso.
- **Zu helle Akzentfarben werden beim Betrag abgedunkelt**, nur so weit, dass er lesbar bleibt (4,5 : 1). Linien und Flächen behalten die gewählte Farbe.
- Der Editor warnt schon unter 4,5 : 1 (bisher unter 3 : 1) und sagt, wo die Farbe als Text steht.
- **Kurze Rechnungen passen wieder auf eine Seite:** Bei „Studio Clean“ und „Editorial Mono“ beginnt der Text nach DIN 5008 bei 98,4 mm (bisher 103,4 mm) und rückt nur bei langem Angabenblock tiefer. Etwas weniger Luft über der Fußzeile, bei den Summen und vor dem Schlusstext. Vorher rutschten Schlusstext und Gruß einer Rechnung mit vier Positionen bei vier von fünf Varianten auf eine zweite Seite, jetzt nur noch bei „Leiste“.
- **„Leiste“ kompakter und farbiger:** Angaben-Leiste, Positionen und Fußzeile etwas enger, damit passen drei Positionen samt Schlusstext auf eine Seite (bisher zwei). Titel und Tabellenkopf stehen in der Primärfarbe, Leiste und Tabellenkopf sind etwas kräftiger getönt. Ab vier Positionen braucht die Leiste wegen der eigenen Angabenzeile unter der Anschrift weiter eine zweite Seite.

**Zum Wissen**
- Gespeicherte Vorlagen behalten ihre Farben. Sichtbar ändert sich nur, wo die Akzentfarbe zusätzlich auftaucht, und dass zu helle Beträge dunkler gedruckt werden. Bereits festgeschriebene PDFs bleiben, wie sie archiviert sind.

## 0.78.0 · 29.11.2026 · Englisch durchgehend

**Neu**
- **Schalter „Dokumente auch auf Englisch“** (*Einstellungen › Firmendaten › Standards*): Erst damit erscheinen englische Felder bei Textbausteinen, Leistungen und Vorlagen. Wer nur deutsch schreibt, sieht sie nicht. Der Schalter schaltet sich von selbst ein, sobald ein Kunde oder ein Dokument auf Englisch steht; bestehende Installationen mit englischen Kunden oder Dokumenten haben ihn nach dem Update schon an.
- **Umschalter DE | EN** in den Dialogen für Textbausteine und Leistungen und im Vorlagen-Editor bei Einleitung und Schlusstext. Auf EN steht der deutsche Text als Vorlage über den englischen Feldern; ein Punkt am „EN“ zeigt, dass die englische Fassung noch fehlt. In den Listen steht dann „EN fehlt“.
- **Leistungskatalog auf Englisch:** englische Bezeichnung und Beschreibung je Leistung. Im englischen Angebot zeigt der Katalog die englischen Namen und fügt die englische Fassung ein. Der KI-Assistent bekommt sie als `titel_en` und `beschreibung_en`.
- **Einleitung und Schlusstext der Vorlage auf Englisch:** eigene englische Fassung je Vorlage. Ohne sie gilt wie bisher ein eingebauter Text, jetzt passend zur Rechtsform in der Ich- oder Wir-Form.

**Geändert**
- **Sprachwechsel im Editor** tauscht neben den Textbausteinen auch Positionen aus dem Katalog, solange du sie nicht verändert hast.
- Die Platzhalter für Einleitung und Schlusstext im Editor zeigen den Text in der Sprache des Dokuments.
- Textbausteine: Der aufklappbare Bereich „Englische Fassung“ ist durch den Umschalter ersetzt.

**Behoben**
- **Rechnungen aus der Zeiterfassung** übernehmen die Sprache des Kunden (bisher immer deutsch). Leistungsname, „Service period“, Datum und die übrigen Texte der Positionen stehen dann auf Englisch, auch beim Übernehmen offener Zeiten in einen englischen Entwurf.

**Zum Wissen**
- Neue Spalten: `CompanySettings.documentsEnglish`, `ServiceItem.titleEn` und `descriptionEn`, je eine englische Fassung der vier Vorlagen-Texte (Migration `20261129120000`).

## 0.77.0 · 29.11.2026 · Umsatzsteuer-Zahlungen vervollständigt

**Neu**
- **Dauerfristverlängerung als Einstellung** (*Einstellungen › Firmendaten › Besteuerung*): Voranmeldung und Zahlung sind dann einen Monat später fällig. Das gilt im Kalender-Abo, im Dashboard, in den Berichten und beim Buchen aus dem Bankabgleich. Damit zählt die Zahlung für Dezember, die Anfang Januar rausgeht, richtig im neuen Jahr statt nach der 10-Tage-Regel im alten.
- **Zahlungen ans Finanzamt unter der EÜR** (Regelbesteuerte): Liste aller USt-Zahlungen und Erstattungen, die im Zeitraum zählen, mit Löschen. Dort erfasst du auch, was zu keiner Voranmeldung gehört: Nachzahlung oder Erstattung aus der Jahreserklärung und die Sondervorauszahlung.
- **DATEV-Export mit USt-Zahlungen:** Zahlung auf 1780 (Voranmeldung), 1781 (Sondervorauszahlung) oder 1790 (Jahreserklärung) an 1200 Bank, Erstattungen umgekehrt, jeweils zum Zahlungsdatum.

**Geändert**
- **Änderungsprotokoll:** Anlegen und Löschen einer USt-Zahlung werden protokolliert (GoBD), auch über den Bankabgleich und „Zuordnung aufheben“.
- **Bankabgleich:** Überweisungen mit Einkommensteuer, Kirchensteuer, Solidaritätszuschlag, Kfz- oder Grundsteuer im Text werden nicht mehr als USt-Zahlung vorgeschlagen; ein Hinweis am Knopf erklärt, dass private Steuern nicht in die EÜR gehören. Ohne gewählten Zeitraum gilt eine gebuchte Überweisung als Jahreserklärung.
- **Seitenwechsel-Animation:** Nach dem Einblenden bleibt keine Transformation am Seiteninhalt stehen (`animation-fill-mode: backwards`). Sieht gleich aus, verhindert aber, dass sich künftige fest positionierte Elemente am Seitenrahmen statt am Bildschirm ausrichten.

**Behoben**
- README: „trifft nicht die KI“ statt „triffst“.

**Zum Wissen**
- Hast du die Dauerfristverlängerung beantragt und schon Zahlungen für Dezember aus dem Bankabgleich gebucht, prüfe ihr Jahr unter *Berichte › EÜR*. Lösch sie dort und buch sie neu, dann stimmt die Fälligkeit. Neue Spalten: `CompanySettings.vatDeadlineExtension`, `VatPayment.purpose` (Migration `20261129100000`).

## 0.76.2 · 28.11.2026 · Datenschutzerklärung der Landingpage ausgebaut

**Geändert**
- Datenschutzerklärung der Landingpage: welche Daten GitHub Pages beim Aufruf verarbeitet, Übermittlung in die USA, Links, Kontakt per E-Mail, vollständige Betroffenenrechte inklusive Widerspruch. Kein Ersatz für eine Rechtsberatung; vor dem Veröffentlichen einmal gegenlesen.

## 0.76.1 · 28.11.2026 · Landingpage an README angeglichen

**Geändert**
- Landingpage: Abschnitt "Für wen" (und für wen nicht) im Kopfbereich, dazu Karten zu Anlagen und Abschreibung sowie zu Zeiterfassung und KI-Anbindung. README, Links und Zahlen (über 600 Tests, Node 20, Fly.io unter 5 $) gegengelesen, keine Abweichungen gefunden.

## 0.76.0 · 28.11.2026 · Aufgeräumte Kopfzeile, Liste der Tastenkürzel

**Neu**
- **Tastenkürzel-Liste:** `?` öffnet von überall eine Liste aller Kürzel (Suche, Seitenleiste, Speichern, Beleg verbuchen, Kundensuche). Sie ist auch über die Suche („Tastenkürzel anzeigen“) und unter *Hilfe* erreichbar. Beim Tippen in einem Feld bleibt `?` ein normales Zeichen.
- **Suche als Knopf:** Auf dem Desktop ist die Suche nur noch ein Symbol statt eines Eingabefelds, das ohnehin nur einen Dialog öffnet. Der Tooltip zeigt `Strg K` bzw. `⌘ K`.

**Geändert**
- **Stoppuhr in der Kopfzeile:** Das Beschreibungsfeld erscheint erst ab 1536 px Breite (vorher 1280 px). Darunter bleiben Projekt, Uhr und Start; die Beschreibung trägst du beim Stoppen ein oder in der Zeiterfassung nach.
- **Kunde und Projekt in der Kopfzeile:** Wo der Platz knapp ist (unter 1536 px), steht das Kundenkürzel statt des Namens, bei einem Projekt „Kürzel · Projekt“. Ohne Kürzel bleibt der gekürzte Name. Der Tooltip zeigt den vollen Namen.

**Zum Wissen**
- Die Liste liegt in `src/config/shortcuts.ts`. Neue Kürzel dort eintragen, damit sie auffindbar bleiben.

## 0.75.0 · 28.11.2026 · EÜR mit Umsatzsteuer-Zahlungen

**Neu**
- **Zahlung ans Finanzamt und Erstattung** (nur Regelbesteuerte): An der abgegebenen Voranmeldung erfasst du Betrag, Zahlungsdatum und Fälligkeit. In der EÜR zählt die Zahlung als Ausgabe (Zeile 58), eine Erstattung als Einnahme (Zeile 18), beides mit Drilldown, im PDF und im Steuer-Paket.
- **Aus dem Bankabgleich:** Sieht ein Umsatz nach einer Überweisung ans oder vom Finanzamt aus, bietet die App „Als USt-Zahlung buchen“ bzw. „Als USt-Erstattung buchen“ an, mit Auswahl des Voranmeldungszeitraums. „Zuordnung aufheben“ nimmt die Buchung wieder zurück.
- **10-Tage-Regel zum Jahreswechsel:** Eine Zahlung oder Erstattung vom 1. bis 10. Januar für Dezember (oder das 4. Quartal) zählt zum Vorjahr, wenn sie auch bis zum 10. Januar fällig war. Mit Dauerfristverlängerung ist Dezember erst am 10. Februar fällig, dann zählt die Zahlung im neuen Jahr; für November (fällig am 10. Januar) greift die Regel weiter. Die App zeigt an, für welches Jahr eine Zahlung zählt, und du kannst das Jahr von Hand ändern.
- **Steuer-Paket:** Das LIESMICH weist darauf hin, dass die Prüfsummen eine Veränderung der Dateien zeigen, und nennt für Buchführung nach Handelsrecht weiter 10 Jahre für Buchungsbelege.

**Geändert**
- Hinweise „8 Jahre“ für Buchungsbelege jetzt auch in der Sicherungs-ZIP, unter Einstellungen › System und in der Hilfe (dort stand noch 10 bzw. zehn Jahre).
- „Vorläufig“ nennt in der EÜR nur noch, was wirklich fehlt: Privatanteile und Geldeinlagen.
- **Verfügbares Netto:** Schon gezahlte USt steckt jetzt im geringeren Überschuss und wird nicht noch einmal als offene USt abgezogen. Das Ergebnis bleibt gleich, solange die Zahlungen zum Jahr passen.

**Zum Wissen**
- Kleinunternehmer sind unverändert: Sie zahlen keine Umsatzsteuer, die Zeilen 18 und 58 erscheinen nicht.
- Fällt der 10. Januar auf ein Wochenende, ist die Zuordnung zum Vorjahr strittig. Ändere dann das Jahr von Hand, falls deine Steuerberatung es anders sieht.
- Neue Tabelle `VatPayment` (Migration `20261128100000_vat_payments`). Sie ist nicht per Trigger geschützt wie Rechnungen; Löschen ist möglich.

## 0.74.1 · 28.11.2026 · Nachgereicht: 0.73.1 und 0.73.2

**Zum Wissen**
- Die Änderungen 0.73.1 (Die ersten zehn Minuten) und 0.73.2 (Aufbewahrung und README) waren zwar als gemergt markiert, steckten aber nur in gestapelten Branches und fehlten in `main`. Sie sind hier nachgereicht, inhaltlich unverändert (Einträge unten).

## 0.74.0 · 28.11.2026 · Sanfte Bewegung

**Neu**
- **Seitenwechsel:** Der Inhalt blendet kurz ein (200 ms, 6 px von unten). Menü, Kopfzeile und Tab-Leiste bleiben stehen.
- **Platzhalter zu Inhalt:** Wo eine Seite erst lädt, blendet das graue Skeleton schnell aus und der echte Inhalt kommt leicht von unten herein. In Browsern ohne View Transitions erscheint der Inhalt einfach sofort.
- **Dashboard:** Die Balken wachsen von unten, die Zeilen unter „Handlungsbedarf“ erscheinen im Abstand von 40 ms, die drei Beträge oben zählen kurz zum neuen Wert, wenn sie sich ändern (nicht beim ersten Anzeigen).
- **Kopieren in der Voranmeldung:** Der Knopf zeigt eineinhalb Sekunden ein Häkchen, zusätzlich zum Hinweis unten.
- **Handy:** Die Markierung in der Tab-Leiste gleitet zum neuen Tab.
- **Kleinigkeiten:** Knöpfe geben beim Drücken leicht nach (`scale 0.98`), Status-Pillen wechseln die Farbe weich, die Ablagefläche im Bankabgleich wächst beim Darüberziehen minimal.

**Geändert**
- Einheitliche Zeiten und Kurven (`--dur-fast` 120 ms, `--dur-base` 200 ms, `--dur-slow` 300 ms, `--ease-out`) in `globals.css`.
- Stellst du im Betriebssystem „weniger Bewegung“ ein, entfallen alle Übergänge, Zahlen springen sofort und die Balken stehen gleich da.

**Zum Wissen**
- Die Bewegung kommt ohne neue Bibliothek aus (CSS und React `ViewTransition`).
- Nicht umgesetzt: das Wandern der Rechnungsnummer von der Liste in die Detailansicht. Die Detailseite lädt hinter einem Platzhalter, deshalb entstünde kein Paar und die Animation bliebe wirkungslos.
## 0.73.2 · 27.11.2026 · Aufbewahrung und README

**Verbessert**
- **Aufbewahrungsfristen im Steuer-Paket:** Das LIESMICH nennt, wie lange was aufzuheben ist (Stand 2025, § 147 AO und § 14b UStG): Rechnungen, Belege und Kontoauszüge 8 Jahre, EÜR, Buchungsjournal und Anlagenverzeichnis 10 Jahre, Geschäftsbriefe 6 Jahre. Dazu, wann die Frist beginnt, und der einfache Rat, das ganze Paket 10 Jahre aufzuheben.
- **README:** für wen quittiert gedacht ist (und für wen nicht), „Von einem Agenten aufsetzen lassen“ und häufige Fragen: Woher weiß ich, dass die Zahlen stimmen? Ist das GoBD-konform? Was kostet es? Wo liegen meine Daten? Ersetzt es die Steuerberatung?

## 0.73.1 · 27.11.2026 · Die ersten zehn Minuten

**Behoben**
- **Frische Installation widersprach sich:** Die Einstellungen schlagen „Kleinunternehmer“ vor, Seitenleiste, Dashboard und Editor gingen aber von Regelbesteuerung aus und kündigten eine Umsatzsteuer-Voranmeldung an. Solange keine Firmendaten gespeichert sind, steht jetzt „Besteuerung noch festlegen“ in der Seitenleiste, und das Dashboard kündigt keine Voranmeldung an.
- **Falsches Firmenkürzel:** Eine frische Installation speicherte „FA“ (aus dem noch leeren Firmennamen), die erste Rechnung hieß dann „FA-R-…“. Das Kürzel folgt jetzt dem Firmennamen, solange du kein eigenes einträgst; die Vorschau der Nummern auch.
- **XRechnung-Check erschreckte bei normalen Kunden:** An der fertigen Rechnung stand rot „Noch 2 Punkte bis zur XRechnung“, obwohl nur Behörden eine XRechnung brauchen. Ohne Leitweg-ID bleibt der Check jetzt zu und grau („nur für Behörden nötig“).

**Verbessert**
- **Rechnung vor den Firmendaten:** Der Editor sagt oben, was fehlt (Absender, Kleinunternehmer oder 19 %), mit Knopf „Firmendaten eintragen“, und kündigt keine Nummer an, deren Kürzel noch nicht feststeht.
- **Stoppuhr in der Kopfzeile:** Wer noch nie Zeiten erfasst hat, sieht nur einen kleinen Stoppuhr-Knopf; Tätigkeit und Projekt erscheinen nach dem ersten Eintrag.

**Intern**
- Neuer Browser-Test „Erste zehn Minuten“ gegen einen zweiten Server mit frischer Installation (ohne Passwort, ohne Daten): Einrichtung mit Code, Dashboard, Rechnung vor und nach den Firmendaten, Nummer, XRechnung-Check.

## 0.73.0 · 27.11.2026 · Abgang, Steuer-Paket und DATEV für Anlagen

**Neu**
- **Abgang einer Anlage:** „Verkauft, entnommen oder ausgemustert“ in der Anlagenliste. Die AfA läuft bis einschließlich des Abgangsmonats, der Restbuchwert zählt dann als Ausgabe (mit Vorschau im Dialog).
  - **Verkauft:** Den Erlös erfasst du als Rechnung an den Käufer, damit auch die Umsatzsteuer stimmt; die Anlage zählt ihn nicht doppelt.
  - **Privat übernommen (Entnahme):** Der heutige Zeitwert zählt als Einnahme.
  - **Defekt oder entsorgt:** nur der Restbuchwert.
  - Ein Abgang lässt sich zurücknehmen; beides steht im Änderungsprotokoll.
- **Anlagenverzeichnis im Steuer-Paket** als CSV (wie die Anlage AVEÜR): Wert am Anfang des Zeitraums, Zugang, AfA, Abgang und Wert am Ende, mit Summenzeile.
- **DATEV-Export mit Anlagen:** Der Beleg einer Anlage geht auf das Anlagekonto statt auf ein Aufwandskonto (0490, Pkw 0320). Dazu kommen die AfA (4830), die Einlage aus dem Privatvermögen (1890), der Abgang mit Restbuchwert (2310) und bei Entnahme der Zeitwert (1800 an 8920).

## 0.72.0 · 27.11.2026 · Anlagen und Abschreibungen

**Neu**
- **Anlagen und Abschreibungen (AfA)** unter `/anlagen`:
  - **Als Anlage erfassen** direkt am Beleg über 800 €. Der Kaufpreis zählt dann nicht auf einmal als Ausgabe, sondern verteilt über die Nutzungsdauer. Die Vorsteuer ziehst du weiterhin sofort ab; als Kleinunternehmer zählt der Bruttopreis.
  - **Monatsgenau** ab dem Anschaffungsmonat, auf den Cent genau über alle Jahre. **Computer, Tablet, Monitor, Drucker und Software** laut BMF mit einem Jahr Nutzungsdauer, voll im Anschaffungsjahr.
  - **Nutzungsdauer zur Auswahl** aus der AfA-Tabelle (Smartphone 5, Foto- und Videotechnik 7, Büromöbel 13, Pkw 6 Jahre) oder selbst angeben.
  - **Gerät aus Privatbesitz einlegen:** für Geräte, die du vor der Selbstständigkeit gekauft hast. Die App rechnet den Einlagewert live aus; ist nichts mehr übrig (etwa ein Laptop, der älter als ein Jahr ist), sagt sie das.
  - **Anlagenverzeichnis** mit AfA und Restwert je Jahr.
- **In der EÜR** steht die AfA als eigene Zeile „Abschreibungen (AfA)“ mit Drilldown. Dashboard und verfügbares Netto rechnen sie mit.

**Verbessert**
- Der Hinweis „Über 800 €: Abschreibung nötig“ am Beleg führt jetzt direkt zu „Als Anlage erfassen“; eine erfasste Anlage steht am Beleg mit Link.
- Die EÜR nennt sich nicht mehr wegen fehlender Abschreibungen „vorläufig“; offen bleiben Privatanteile, Geldeinlagen und die an das Finanzamt gezahlte Umsatzsteuer.

**Was du wissen solltest**
- Anlegen und Entfernen stehen im Änderungsprotokoll. Der Beleg einer Anlage lässt sich nicht löschen, solange die Anlage besteht.

## 0.71.0 · 27.11.2026 · Konditionen als Liste

**Neu**
- **Konditionen als Liste:** Statt eines Textfelds mit `**Zahlung:** … {zahlungsziel}` zeigt der Editor jeden Punkt mit Titel und fertigem Text, Platzhalter wie Zahlungsziel und Stundensatz sind schon ausgefüllt. Je Punkt bearbeiten, nach oben oder unten schieben, entfernen; „Bausteine“ fügt Textbausteine hinzu, „Eigener Punkt“ einen freien Punkt. Gespeichert wird wie bisher.
- **Neue Angebote gegliedert beginnen** (Einstellungen › Standards): Wer meist Projektangebote schreibt, startet direkt mit Teil A und Abschnitt A1. Ausgeschaltet bleibt ein neues Angebot eine einfache Liste.
- **Gliederung auflösen:** Ein gegliedertes Angebot wird wieder eine einfache Liste von Positionen, mit Rückfrage. Alle Positionen bleiben.

**Verbessert**
- **Textbausteine in der Wir-Form bei Firmen:** Mit einer Rechtsform wie GmbH oder UG stehen die Bausteine des Grundbestands in der Wir-Form („Wir haften …“, „rechnen wir … ab“), bei Einzelunternehmen und Freiberuflern in der Ich-Form. Die App stellt das beim Speichern der Firmendaten um; selbst geschriebene oder angepasste Bausteine bleiben unverändert.

## 0.70.1 · 27.11.2026 · Einfacher für alle

**Verbessert**
- **Einfache Angebote bleiben einfach:** „Nicht enthalten“ und „Hinweise zu den Kosten“ sind im Angebot eingeklappt. Sie öffnen sich von selbst, sobald das Angebot in Teile gegliedert ist oder die Listen schon Einträge haben.
- **KI-Assistent statt Claude:** Der Import-Dialog kopiert das „Format für KI-Assistenten“, denn es passt für jeden Assistenten, nicht nur für Claude. Die Sätze in den Einstellungen heißen „Weitere Sätze für Angebote mit KI-Assistent“ mit lesbaren Namen (Stundensatz Veranstaltungen, Stundensatz Beratung, Tagessatz) statt der YAML-Schlüssel.

**Intern**
- Die Browser-Durchläufe (Kunde bis Storno, YAML-Angebot, Smartphone) waren veraltet und liefen nicht mehr durch; sie sind wieder grün. Der Test der vergrößerten Vorschau wartet jetzt auf das Ende der Öffnungsanimation.

## 0.70.0 · 27.11.2026 · KI-Assistenten anbinden

**Neu**
- **KI-Assistenten per MCP** unter *Einstellungen › KI-Assistenten*: Claude oder jeder andere Assistent mit MCP arbeitet direkt mit der Buchhaltung, statt YAML über die Zwischenablage zu tauschen. Beispiel: „Mach ein Angebot für Nordlicht über zwei Workshoptage“, am Ende steht ein Link zum fertigen Entwurf.
  - **Lesen:** Kunden (mit Kürzel), Leistungskatalog, Textbausteine, Angebote mit ihren Abschnitten, offene und überfällige Rechnungen, Umsatz, Gewinn, Steuer-Rücklage, verfügbares Netto und Kontingente.
  - **Format selbst erklären:** Der Assistent holt sich die Beschreibung von Format 3 mit Beispielen aus der App, aus derselben Quelle wie „Format für Claude kopieren“.
  - **Prüfen ohne Anlegen:** antwortet wie die Vorschau im Import-Dialog, mit Fehlern und Hinweisen; der Assistent korrigiert selbst.
  - **Entwürfe anlegen:** Angebote und Rechnungen, bei Bedarf mit neuem Kunden. Am Entwurf steht „von Claude angelegt“ (Name des Zugangs).
  - **Eigener Schlüssel je Zugang**, einmalig angezeigt, mit fertiger Adresse für claude.ai und die Claude-App und fertigem Befehl für Claude Code; jederzeit sperrbar, „zuletzt genutzt“ sichtbar. Gespeichert ist nur ein Hash.
  - **Grenze:** Festschreiben und Versenden bleiben in der App bei dir.

**Behoben**
- Die Brotkrumen-Leiste zeigte unter *Einstellungen* bei Textbausteinen und Kalender „Details“ statt des Namens.

**Was du wissen solltest**
- claude.ai und die Claude-App verbinden sich über die Server von Anthropic. Das klappt nur, wenn die App aus dem Internet erreichbar ist (zum Beispiel auf Fly.io). Claude Code auf deinem Rechner erreicht auch eine lokale App.

## 0.69.2 · 27.11.2026 · Vorschau in Originalgröße

**Behoben**
- **„Vergrößern“ schnitt die Seite rechts ab:** Bei Fensterbreiten unter etwa 1.620 px (zum Beispiel 1.470 px) bekam der Vorschau-Dialog nur die halbe Fensterbreite und zeigte einen seitlichen Scrollbalken. Die A4-Seite steht jetzt vollständig im Dialog, in Originalgröße, sobald das Fenster breit genug ist. Auf schmalen Bildschirmen wird sie auf die Breite verkleinert, die Unterzeile nennt dann den Maßstab.

## 0.69.1 · 25.11.2026 · Lange Leistungsbeschreibungen

**Behoben**
- **YAML-Import scheiterte bei langen Abschnitten** mit „items: Maximal 2000 Zeichen“, etwa bei einem Abschnitt mit sieben Leistungsblöcken (2.214 Zeichen). Positionsbeschreibungen dürfen jetzt bis zu 5.000 Zeichen haben.
- **Lange Positionen im PDF** liefen über Fußzeile und Seitenrand hinaus, und der Titel überlappte den Text. Sehr lange Beschreibungen brechen jetzt sauber auf die nächste Seite um, in gegliederten Angeboten wie in der Positionstabelle von Rechnungen.

**Verbessert**
- **Verständliche Meldung, wenn etwas zu lang ist:** Schon die Vorschau im Import-Dialog nennt die betroffene Position, ihre Länge und den Ausweg („auf zwei Abschnitte aufteilen“). Das gilt auch für Betreff, Einleitung, Schlusstext und Titel.
- **Formatbeschreibung für Claude** nennt die Grenze von 5.000 Zeichen je Abschnitt.

## 0.69.0 · 24.11.2026 · Kalender-Abo und Prüfsummen

**Neu**
- **Termine als Kalender-Abo** unter *Einstellungen › Kalender*:
  - Umsatzsteuer-Voranmeldung und Zahlung (bei Regelbesteuerung, monatlich oder je Quartal, Erinnerung 3 Tage vorher).
  - Monatsabschluss am Ersten (Belege, Bank, Steuer-Rücklage).
  - Fälligkeit offener Rechnungen.
  - Ablauf gesendeter Angebote (Erinnerung 5 Tage vorher, passend zum Nachfassen).
  - Ein Klick abonniert in Apple Kalender; der Link funktioniert auch in Google Kalender und Outlook. Die Seite zeigt die nächsten Termine als Vorschau.
- **Prüfsummen im Steuer-Paket:** `PRUEFSUMMEN.sha256` mit dem SHA-256-Wert jeder Datei; prüfen mit `shasum -a 256 -c PRUEFSUMMEN.sha256`. Die LIESMICH-Datei erklärt das.

**Hinweise**
- **Der Kalender-Link ist der Zugang:** Kalender-Apps können sich nicht anmelden, deshalb enthält der Link einen langen geheimen Schlüssel. Er öffnet nur die Termine, nichts anderes. „Neuen Link erzeugen“ macht den alten sofort ungültig.
- **Datenschutz:** Kalender-Dienste sehen Titel und Beschreibung der Termine. Deshalb stehen dort keine Beträge, nur Nummern und Kundennamen.
- **Google Kalender** holt Termine von seinen eigenen Servern ab; das geht nur, wenn die App aus dem Internet erreichbar ist. Apple Kalender auf Mac und iPhone funktioniert auch im Heimnetz.

## 0.68.0 · 24.11.2026 · Barrierefreiheit geprüft

**Neu**
- **Prüfung nach WCAG 2.2 AA** mit axe-core für jede Hauptseite (Übersicht, Rechnungen, Angebote mit Editor, Belege, Bankabgleich, Berichte, Kunden, Zeiterfassung, Fahrten, Vorlagen, Einstellungen, Hilfe, Anmeldung), jeweils hell und dunkel, auf Desktop und Smartphone. Lokal mit `npm run test:a11y`, in der CI als eigener Job „Barrierefreiheit“ mit Bericht bei Befunden.

**Behoben**
- **Kontrast:** Grauer Nebentext erreichte auf getönten Flächen nur 4,2 bis 4,4 : 1. Der Farbwert ist minimal dunkler und schafft jetzt überall mindestens 4,6 : 1.
- **Filter-Reiter** (Alle, Offen, Entwürfe …, Woche/Monat, Umsatzsteuer/EÜR) verwiesen auf Inhaltsbereiche, die es nicht gibt; Screenreader bekamen dadurch falsche Angaben.
- **Suche:** Der Knopf heißt für Screenreader jetzt so, wie er aussieht („Suchen…“).
- **Status in der Angebotsliste:** Der Knopf nennt den sichtbaren Status („Gesendet: Status ändern …“).
- **Editor:** Kundenauswahl mit Namen, Datumsfelder (Rechnungs-, Angebotsdatum, Gültig bis) mit ihrer Beschriftung verknüpft, die Pfeile zum Verschieben von Positionen sind 24 × 24 px groß.
- **Listen** im Leistungskatalog und bei den Fahrten waren doppelt verschachtelt.

**Hinweise**
- Die Dokumentvorschau ist von der Prüfung ausgenommen: Sie zeigt das Dokument in den Farben deiner Vorlage, so wie es als PDF erscheint.
- Ergebnis vor dem Merge: 0 Befunde in 76 Seitenaufrufen mit Demo-Daten und in allen vier Varianten der CI-Prüfung.

## 0.67.0 · 23.11.2026 · Name quittiert. überall

**Geändert**
- **Die App heißt „quittiert.“**, mit dem Wortspiel aus Quittung und bestätigt. Logo, Farben und Claim bleiben.
- Umgestellt: Seitenleiste, Anmeldung, Einrichtung, Fenstertitel, App-Name beim Installieren, PDF-Metadaten, Landingpage, README, Anleitungen, Quellcode-Link (`github.com/dirkschmid/quittiert`), Update-Prüfung.
- **Docker:** Dienst, Container und Image heißen `quittiert` (`ghcr.io/dirkschmid/quittiert`), das Volume `quittiert-daten`. Da noch kein Image veröffentlicht war, betrifft das keine bestehende Installation.

## 0.66.0 · 22.11.2026 · Selbst betreiben ohne Fachwissen

**Neu**
- **Einrichtung im Browser:** Eine neue Installation braucht keine `.env` mehr. Beim ersten Aufruf führt die App zu „Willkommen“: Einrichtungs-Code eingeben und ein Passwort festlegen (mindestens 12 Zeichen). Der Code steht beim Start im Protokoll des Servers (`docker compose logs quittiert`, `fly logs`) und schützt eine frische Installation davor, dass jemand anderes sie zuerst einrichtet. Danach ist die Einrichtung gesperrt.
- **Erste Schritte** im Dashboard: Firmendaten, Steuern, Bankverbindung, Rechnungsvorlage und Sicherung, jeweils mit Direktweg. Erledigtes hakt sich aus den Daten selbst ab; „Ausblenden“ blendet die Liste aus.
- **`docker-compose.yml`:** `docker compose up -d`, Daten im Volume `quittiert-daten`, Neustart von selbst, Gesundheitsprüfung.
- **Fertiges Image** für Intel/AMD und ARM in der GitHub Container Registry, gebaut bei jedem Versions-Tag (`v0.66.0`), mit GitHub-Release aus dem passenden Changelog-Abschnitt.
- **Hinweis auf neue Versionen** unten in der Seitenleiste und unter *Einstellungen › Datensicherung & System* mit der passenden Anleitung (Docker, Fly.io, NAS). Die App fragt dafür einmal am Tag bei GitHub nach der neuesten Versionsnummer; `UPDATE_CHECK=off` schaltet das ab.
- **Anleitung `docs/selbst-hosten.md`:** Starten, Einrichten, Sichern, Aktualisieren, Passwort vergessen, ohne Fachjargon.

**Behoben**
- **Dialoge liefen über den Rand:** Im Dialog „Nachfassen“ schob ein langer Betreff den Inhalt über die rechte Kante hinaus, auf dem Smartphone samt Knöpfen. Lange Zeilen werden jetzt gekürzt (Kopieren übernimmt sie vollständig), Text und Knöpfe bleiben im Dialog. Gilt für alle Dialoge, z. B. auch „Versenden“.

**Geändert**
- Ohne Passwort ist die App im Betrieb nicht mehr „gesperrt“, sondern führt zur Einrichtung. `ADMIN_PASSWORD` aus der Umgebung funktioniert weiter und hat Vorrang; bestehende Installationen merken keinen Unterschied.

**Hinweise**
- Passwort-Hash und Sitzungsschlüssel aus der Einrichtung liegen in `storage/config/zugang.json` (nur für den App-Nutzer lesbar) und gehören bewusst nicht zur Datensicherung.
- Passwort vergessen: die Datei löschen und neu starten, dann fragt die App wieder nach dem Einrichtungs-Code; die Daten bleiben.

## 0.65.0 · 22.11.2026 · Lizenz und Vorbereitung der Veröffentlichung

**Neu**
- **Lizenz AGPL-3.0** (`LICENSE`, Angabe in `package.json`). In der Seitenleiste steht neben der Version ein Link „Quellcode“, unter *Einstellungen › Datensicherung & System* die Lizenz. Wer eine veränderte Fassung betreibt, setzt `NEXT_PUBLIC_SOURCE_URL` auf das eigene Repository.
- **`CONTRIBUTING.md`:** Fehler melden, Ideen, Pull Requests; Herkunft per DCO (`git commit -s`) statt Rechteabtretung.
- **Offen zur Entstehung:** README und Landingpage sagen, dass quittiert mit KI-Unterstützung entsteht, jede Änderung getestet und beschrieben ist und im eigenen Betrieb läuft.

**Geändert**
- **Der Name der Fly-App steht nicht mehr im Repository.** `fly.toml` enthält ihn nicht mehr; `npm run deploy:fly` liest ihn aus `.env.fly` (`FLY_APP`), das Ausrollen über GitHub aus der Repository-Variable `FLY_APP`. Fehlt die Variable, bricht das Ausrollen mit einem klaren Hinweis ab.
- Letzte persönliche Spuren im aktuellen Stand entfernt (Rechnungsnummer im Changelog 0.42.1, Name in einem Test).

**Hinweise**
- **Vor dem Mergen:** `FLY_APP` mit dem Namen deiner Fly-App anlegen, als Variable (`gh variable set FLY_APP --body <name>`) oder als Secret; sonst rollt die CI nicht aus. (Anfangs las die CI nur die Variable; ein Secret führte zum Abbruch „FLY_APP fehlt“. Behoben, beides geht.)
- Die Git-Historie dieses Repositorys enthält noch frühere persönliche Daten. Veröffentlicht wird deshalb nicht dieses Repository, sondern ein neues mit bereinigtem Stand (siehe ROADMAP.md).

## 0.64.0 · 22.11.2026 · Eigene Vorlagen-Designs, neutrale Demo-Daten

Vorbereitung auf die Veröffentlichung: Drei Designs, die sich bisher eng an Vorlagen eines anderen Anbieters anlehnten, haben jetzt ein eigenes Gesicht und eigene Namen.

**Geändert**
- **Leiste** (bisher „Modern Horizon“): Die Angaben (Datum, Kundennummer, Leistungsdatum, Fälligkeit, Ansprechpartner …) stehen in einer leicht getönten Leiste, ab sechs Angaben zweizeilig. Der Tabellenkopf hat dieselbe Tönung, die Fußzeile steht in einer getönten Fläche. Der **SEPA-GiroCode** sitzt jetzt neben der Summe, mit dem Hinweis „Mit der Banking-App scannen“; dort gehört er beim Bezahlen hin.
- **Kopfband** (bisher „Color Header“): schmales Farbband mit Logo oder Firmenname darin, Positionen mit feinen Linien, Gesamtbetrag farbig hinterlegt, feine Farbkante am Seitenende.
- **Akzent** (bisher „Accent Banner“): großer Titel mit der Nummer darunter und einem kurzen Akzentstrich, Gesamtbetrag in der Primärfarbe, Fußzeile mit feiner Linie.
- **Fußzeile:** Alle drei nutzen die Fußzeilen-Spalten aus den Einstellungen (wie Studio Clean), in ihrer eigenen Gestaltung. Der Schlusstext steht wieder im Brief. Die Spalten lassen sich im Layoutdesigner unter „Fußzeile“ anpassen.
- **Startfarben** neuer Vorlagen: Kopfband Petrol und Orange, Akzent Navy und Gold (statt Indigo).
- **Demo- und Testdaten:** E-Mail-Adressen und Websites enden auf `.example` (für Beispiele reserviert, gehört niemandem); die Demo-Behörde heißt „Stadtverwaltung Musterstadt“ statt einer echten Stadtverwaltung. Beispieldaten, die aus fremden Vorlagen stammten, sind ersetzt.

**Hinweise**
- Gespeicherte Vorlagen laufen ohne Umstellung weiter und zeigen das neue Design; die Farben bleiben, wie du sie gewählt hast. **Festgeschriebene Rechnungen ändern sich nicht**, ihr PDF liegt unverändert im Archiv.
- Neue Landingpage-Screenshots mit den neutralen Demo-Daten.
- Tests: Die Datenbank-Tests (`*.db.test.ts`) laufen jetzt nacheinander, die übrigen weiter parallel. Vorher brach unter Last gelegentlich eine Transaktion ab, weil mehrere Testprozesse gleichzeitig in dieselbe SQLite-Datei schrieben.

## 0.63.0 · 22.11.2026 · Name und Logo

**Geändert**
- **Name und Logo:** Die App bekommt einen eigenen Namen und ein Logo. Das Zeichen ist ein Kassenbon mit Haken auf Indigo, der Schriftzug steht in Space Grotesk mit Indigo-Punkt.
- **Überall eingebaut:** Sidebar, Kopfzeile auf dem Smartphone, Anmeldeseite, Browser-Tab (SVG-Favicon und `favicon.ico`), Symbol auf dem Home-Bildschirm (iPhone, Android, auch als „maskable“ Icon), App-Name beim Installieren, Fenstertitel.
- **PDFs und Exporte** nennen die App als Ersteller (Rechnungen, Mahnungen, Berichte, Eigenbelege, Steuer-Paket, Datensicherung). Bereits archivierte Dokumente bleiben unverändert.
- **Landingpage** mit neuem Logo und Namen.
- **README auf das Wesentliche gekürzt:** Was die App ist, Funktionen in Kürze, Schnellstart, Links. Betrieb (Server, Docker, Fly.io, NAS, Updates, Datenablage) steht jetzt in `docs/betrieb.md`, Arbeitsweise und technische Notizen in `docs/entwicklung.md`. Die Arbeitsweise beschreibt jetzt den tatsächlichen Ablauf (Branch je Änderung, Pull Request nach `main`).

**Hinweise**
- Nach dem Update zeigt ein auf dem Home-Bildschirm installiertes Symbol eventuell noch das alte Icon. Entfernen und neu hinzufügen hilft.

## 0.62.0 · 22.11.2026 · Angebote nachfassen

**Neu**
- **Erinnerung im Dashboard:** „Angebot nachfassen“ erscheint 5 Tage vor „gültig bis“ und bleibt nach dem Ablauf stehen, bis du das Angebot als angenommen oder abgelehnt markierst. Angebote ohne Gültigkeit meldet die App 14 Tage nach dem Versand. Bei einem Angebot führt der Link direkt in den Nachfass-Dialog.
- **Nachfass-Dialog** am Angebot (Hinweis oben auf der Seite oder „Status“ → „Nachfassen …“): fertiger Text per Sie in der Sprache des Angebots, mit Nummer, Datum, Betrag und Gültigkeit; bei abgelaufenen Angeboten mit dem Angebot, es zu verlängern. Kopieren, abschicken, „Als nachgefasst vermerken“. Danach ruht die Erinnerung eine Woche; der Verlauf zeigt, wann und wie oft du nachgefasst hast.
- **Absage mit Grund:** „Abgelehnt …“ fragt nach dem Grund (Preis zu hoch, Zeitpunkt passt nicht, anderer Anbieter, Umfang geändert, keine Rückmeldung, anderer Grund) und einer optionalen Notiz. Grund und Notiz stehen am Angebot und im Verlauf.
- **Annahmequote** über der Angebotsliste: angenommen von entschiedenen Angeboten des Jahres, angenommenes und offenes Volumen, Absagegründe mit Anzahl.
- **Liste:** Offene Angebote mit fälliger Erinnerung zeigen „läuft in 3 Tagen ab, nachfassen“ (abgelaufen in Rose) und einen Knopf „Nachfassen“.

**Hinweise**
- Neue Migration `quote_follow_up` (vier Spalten am Dokument). Sie läuft wie immer automatisch, mit Sicherung vorab. Die Felder ändern den Inhalt eines Angebots nicht und sind daher auch nach dem Abschließen beschreibbar (GoBD-Schutz unverändert).
- Wer ein abgelehntes Angebot zurück auf „Gesendet“ oder „Angenommen“ stellt, löscht damit den Absagegrund.

## 0.61.0 · 22.11.2026 · Farben, Schritt 2: Fortschritt, Badges, Hinweise

Der zweite Teil der neuen Farbgebung: Was den gleichen Sinn hat, sieht jetzt überall gleich aus.

**Geändert**
- **Ein Fortschrittsbalken für die ganze App:** Projekt-Budgets, Kontingente im Abrechnungs-Wächter, Zahlungen einer Rechnung, Wochenlimit, Kleinunternehmer-Grenzen (Dashboard und Berichte) und die Wochentage in der Zeiterfassung. Kontingente und Grenzen laufen in Indigo, ab 80 % Amber, ab 100 % Rose; „vollständig bezahlt“ wird Emerald. Bisher waren Grenzen im grünen Bereich grün und Budgets mal Indigo, mal Rose-500.
- **Monatsabschluss mit Fortschrittsring:** füllt sich in Indigo und wird bei allen Punkten Emerald mit Häkchen.
- **Steuer-Rücklage mit Balken** „zurückgelegt“ gegen „fällig“; voll zurückgelegt wird er Emerald.
- **Status als weiche Pille:** Dokument-Status, Beleg-Status („Zu prüfen“, „Verbucht“), E-Rechnung, Zeiteinträge („Abgerechnet“, „Offen“, „Intern“) haben dieselbe runde Form mit Icon und Text. Badges kennen dafür die Töne `success`, `warning`, `danger`, `info`, `neutral` und `accent`.
- **Icon-Chips** auf Indigo-Fläche vor den Kennzahlen im Dashboard, an der Steuer-Rücklage und den Kleinunternehmer-Grenzen.
- **Hinweise in Sky:** Tipps zum Beleg (Glühbirne) stehen auf hellblauer Fläche; das ⓘ neben Feldnamen färbt sich beim Überfahren blau. Warnungen bleiben Amber.
- **Listen:** Zeilen in Listen, Tabellen, „Handlungsbedarf“ und im Monatsabschluss sind beim Überfahren leicht indigo getönt.
- **„Alles erledigt“** steht in einem grünen Kreis; Leerzustände kennen dafür die Variante `success`.

**Behoben**
- Der Hinweis „Mehr abgerechnet als angeboten“ im Abrechnungs-Wächter konnte auf schmalen Bildschirmen über den Rand laufen; er bricht jetzt um.

**Hinweise**
- Neue Bausteine: `Meter` (Balken), `ProgressRing` und `IconChip` in `src/components/ui/`. `DESIGN_PRINCIPLES.md` nennt sie.
- „Noch nicht vorhanden“ in `FEATURES.md`: doppelten Eintrag zu Rückerstattungen nach Storno entfernt (steht beim Jahresabschluss).

## 0.60.0 · 21.11.2026 · Abrechnungs-Wächter für laufende Projekte

**Neu**
- **Dashboard-Karte „Laufende Projekte“:** Für angenommene (oder schon teilweise abgerechnete) Angebote mit Stunden- oder Tageskontingent steht je Abschnitt ein Balken: „31 von 40 h“. Bis 80 % in Indigo, ab 80 % Amber mit „fast ausgeschöpft“, über 100 % Rose mit „überschritten“ und dem Hinweis, kurz mit dem Kunden zu sprechen. Überschrittene Projekte stehen oben; fertig abgerechnete ohne offene Zeiten verschwinden.
- **„… h offen abrechnen“** an jedem Projekt mit offenen Zeiten des Kunden öffnet das Angebot direkt in „In Rechnung umwandeln“, Art „Monat“, mit den Zeiten des Vormonats.
- **Monatsabschluss:** neuer Punkt „Zeiten abgerechnet“ („6,5 h aus Oktober noch nicht abgerechnet“). Gehören die Zeiten zu genau einem laufenden Projekt, führt der Link direkt in die Monatsabrechnung dieses Monats, sonst in die Zeiterfassung. Ohne erfasste Zeiten entfällt der Punkt.

**Hinweise**
- Pauschalen haben kein Kontingent und erscheinen nicht im Wächter; ihr Stand steht weiter im Umwandeln-Dialog.
- Offene Zeiten zählen je Kunde: Hat ein Kunde mehrere laufende Angebote, steht dieselbe Zahl an jedem.

## 0.59.0 · 21.11.2026 · Mehr Farbe: Akzent Indigo

Die Oberfläche bekommt eine Akzentfarbe. Rechnungen, Angebote, PDF und Vorschau bleiben unverändert sachlich.

**Geändert**
- **Indigo für alles, was du bedienst:** Hauptaktionen, gewählte Elemente (Checkbox, Schalter, Radio), Fortschrittsbalken und der Fokusring. Hell Indigo-600, dunkel Indigo-400, jeweils mit ausreichendem Kontrast.
- **Navigation:** Der aktive Menüpunkt ist leicht indigo hinterlegt und hat links einen feinen Strich. Zähler behalten ihre Statusfarbe.
- **Umschalter als Segmented Control** (Sprache, Abschnitte/Monat, Filter, Zeitraum in den Berichten …): graue Schiene, gewähltes Segment hell mit Schatten und Indigo-Schrift.
- **Hover und Auswahl** in Menüs, Auswahllisten und der Suche sind leicht indigo getönt statt grau.
- **Leerzustände:** Das Symbol steht in einem sanft getönten Kreis.
- **Hintergrund** minimal wärmer (Stone statt Slate). Im Diagramm stehen Ausgaben jetzt grau neben grünen Einnahmen; Indigo bleibt der Bedienung vorbehalten.
- Neue Hinweisfarbe Sky (`info`) für Tipps, getrennt von Status und Akzent.

**Hinweise**
- Die Statusfarben (Emerald, Amber, Rose, Slate) sind unverändert. `DESIGN_PRINCIPLES.md` beschreibt die neue Rolle des Akzents.
- Neu auf der Liste „Noch nicht vorhanden“: Jahresabschluss mit AfA, Belege per Teilen, Angebote nachfassen.

## 0.58.1 · 21.11.2026 · Migrationen immer automatisch

**Geändert**
- **`npm run dev` spielt fehlende Migrationen selbst ein**, mit Sicherung vorab (wie `npm start`). Ist die Datenbank aktuell, passiert nichts und es entsteht keine Sicherung. Bisher endete ein Update lokal mit einem Fehler, bis man `npm run migrate` aufrief.
- **Sicherung vor jedem Ausrollen auf Fly.io:** Die CI holt vor dem Deploy eine frische, verschlüsselte Sicherung und legt sie 30 Tage als Artefakt `vor-deploy-<commit>` ab. Schlägt das fehl, wird nicht ausgerollt.
- Nächtliche Sicherung und Sicherung vor dem Ausrollen nutzen dasselbe Skript (`scripts/backup-fetch.sh`).

**Hinweise**
- Auf Fly.io lief die Migration schon bisher automatisch beim Start, mit Sicherung auf dem Volume. Ablauf und Vorgehen bei einer gescheiterten Migration stehen in `docs/backup.md`.

## 0.58.0 · 21.11.2026 · Textbausteine auf Englisch

**Neu**
- **Textbausteine zweisprachig:** Jeder Baustein hat eine englische Fassung (Einstellungen › Textbausteine, „Englische Fassung“). Der Grundbestand ist übersetzt; die Liste zeigt „DE · EN“ bzw. „nur deutsch“.
- **Im Editor** fügt „Bausteine“ die Fassung in der Sprache des Dokuments ein. Fehlt die englische, steht die deutsche da (die Liste sagt es dir vorher).
- **Sprache wechseln** (Weitere Angaben oder ein Kunde mit Sprache Englisch): unveränderte Bausteine wechseln automatisch mit. Angepasste Zeilen und eigene Punkte bleiben, wie sie sind; die App übersetzt keine freien Texte.
- **YAML-Import:** Für Kunden mit Sprache Englisch setzt die App die englische Fassung der genannten Bausteine ein. „Als YAML kopieren“ erkennt Bausteine in beiden Sprachen.

**Geändert**
- Platzhalter in den Konditionen folgen der Sprache des Dokuments: `{stundensatz}` als „€95.00“, `{gueltig_bis}` als „21/12/2026“.

**Hinweise**
- Neue Migration (zwei Spalten, Übersetzung des Grundbestands); sie überschreibt keine englischen Texte, die es schon gibt.
- Die englischen Fassungen von Haftung, Abnahme und Nutzungsrechten sind Formulierungsvorschläge wie die deutschen; lass sie bei Gelegenheit prüfen.

## 0.57.0 · 21.11.2026 · Monats- und Teilabrechnung aus dem Angebot

Fünfter Schritt der Überarbeitung von Angeboten und Rechnungen (Teil 2 von 2): Projekte über mehrere Monate sauber abrechnen.

**Neu**
- **„In Rechnung umwandeln“ hat zwei Arten:** „Abschnitte“ wie bisher (Gesamt- oder Teilrechnung) und neu **„Monat“**.
- **Monat abrechnen:** Monat wählen, die offenen Zeiten des Kunden aus der Zeiterfassung erscheinen nach Projekt. Je Projekt wählst du den Abschnitt (z. B. A1 Vorbereitung), bei Bedarf jeden Eintrag einzeln. Die App merkt sich die Wahl je Projekt für das nächste Mal. Jeder Abschnitt wird eine Position mit den Einträgen als Aufzählung, zum Satz aus dem Angebot; die Zeiten gelten danach als abgerechnet. Leistungszeitraum und Betreff („Abrechnung Oktober 2026“) setzt die App.
- **Pauschalen ganz oder anteilig:** In beiden Arten trägst du beim Haken einen Anteil in Prozent ein (Standard: was noch offen ist). Die Rechnung nennt den Anteil („Anteil 50 % von 1.800,00 €“).
- **Abrechnungsstand an jedem Abschnitt:** „12 von 40 h abgerechnet“ bei Aufwand, „50 % abgerechnet“ bei Pauschalen; im Monat dazu „danach … von …“, farbig, wenn das Kontingent überschritten wird.

**Hinweise**
- Zeiten, die du auf „Nicht abrechnen“ lässt, bleiben offen und erscheinen im nächsten Lauf wieder.
- Hat ein Abschnitt Tagessätze statt Stunden, rechnet die App die Stunden in Tage um (8 Stunden je Tag).
- Die gemerkte Zuordnung Projekt → Abschnitt gilt je Angebot und Browser.

## 0.56.0 · 21.11.2026 · YAML Format 3: Angebote und Rechnungen

Fünfter Schritt der Überarbeitung von Angeboten und Rechnungen (Teil 1 von 2): eine feste YAML-Struktur für beide Dokumentarten, Teile nur bei Bedarf.

**Neu**
- **Format 3** mit `art: angebot` oder `art: rechnung`. Einfache Dokumente bestehen nur aus `positionen` (`pauschale`, `stunden`, `tage` oder `menge` mit Preis), gegliederte Angebote wie bisher aus `abschnitte` oder `teile`. `datum` und `betreff` stehen oben, ohne `angebot:`-Block.
- **Rechnungen per YAML** unter „Neue Rechnung, Aus YAML importieren“: mit `leistungszeitraum` (`2026-11` für einen ganzen Monat oder `{ von, bis }`) und optional `zahlungsziel`. Mit `bezug: { angebot: Nummer }` gehört die Rechnung zum Angebot: Positionen nennen ihren `abschnitt`, Satz, Titel und Kunde kommen aus dem Angebot, und die Rechnung ist wie bei „In Rechnung umwandeln“ verknüpft. Ohne Bezug ist sie frei stehend.
- **„Als YAML kopieren“** (Menü eines Entwurfs, erweiterte Funktionen): derselbe Entwurf als Format 3, z. B. zum Weiterbearbeiten im Chat. Unveränderte Textbausteine erscheinen als Kürzel. Ein Test stellt sicher, dass Hin- und Rückweg dasselbe Dokument ergeben.
- **Formatbeschreibung für Claude** mit drei Beispielen (gegliedertes Angebot, einfaches Angebot, Rechnung zu einem Angebot); `docs/angebot-yaml.md` ist aktualisiert.

**Hinweise**
- Format 2 läuft unverändert weiter.
- Rechnungen enthalten keine Spannen und keine Richtwerte; der Import meldet das.
- Beim Kopieren als YAML stehen eigene Konditionen und Bausteine in zwei Gruppen. Wechseln sie sich im Dokument ab, kann sich ihre Reihenfolge ändern.
- Dein Claude-Skill für Angebote kann auf Format 3 umgestellt werden; „Format für Claude kopieren“ liefert die aktuelle Beschreibung samt deinen Bausteinen.

## 0.55.0 · 21.11.2026 · Textbausteine für Konditionen

Vierter Schritt der Überarbeitung von Angeboten und Rechnungen: feste Konditionen einmal formulieren, dann mit einem Haken einfügen.

**Neu**
- **Einstellungen › Textbausteine:** Konditionen mit Titel, Text und Kürzel anlegen, bearbeiten, sortieren und löschen. Ein Schalter legt fest, welche Bausteine bei neuen Angeboten automatisch dabei sind.
- **Grundbestand per Sie** (15 Bausteine): Zahlung, Abrechnung nach Aufwand, Teilabrechnung, Mitwirkung, Termine, Änderungen, **Abnahme**, Richtwerte, Nebenkosten, Nutzungsrechte, **Haftung**, Absage von Einsätzen, Gültigkeit, Vertrag, Datenschutz. Zahlung, Mitwirkung und Änderungen sind bei neuen Angeboten dabei. Haftung, Abnahme, Nutzungsrechte und Absage sind Vorschläge; lass sie bei Gelegenheit juristisch prüfen.
- **Im Editor:** „Bausteine“ neben den Konditionen öffnet die Liste zum An- und Abhaken. Ein Haken fügt „Titel: Text“ an, ein zweiter nimmt die Zeile wieder heraus. Was du danach im Text änderst, gilt nur für dieses Dokument.
- **Platzhalter** füllt das Dokument selbst: `{zahlungsziel}` (aus Rechnungs- und Fälligkeitsdatum bzw. den Einstellungen), `{stundensatz}`, `{tagessatz}`, `{gueltig_bis}`.
- **YAML:** `konditionen: bausteine: [zahlung, mitwirkung, abnahme]` nimmt deine Bausteine aus den Einstellungen (`standard` geht weiter). „Format für Claude kopieren“ hängt deine Bausteine mit Kürzel an, damit Claude die richtigen Namen nennt.

**Behoben**
- Konditionen, Kostenhinweise und „Nicht enthalten“ zeigten in einfachen Dokumenten (ohne Gliederung) die Sternchen von „**Titel:**“. Der Titel steht jetzt fett, in Vorschau und PDF.

**Hinweise**
- Bestehende Dokumente bleiben, wie sie sind. Bausteine werden beim Einfügen kopiert, Löschen oder Ändern eines Bausteins ändert keine Angebote oder Rechnungen.
- Der Baustein „Zahlungsziel“ aus dem YAML heißt jetzt „Zahlung“ und nennt die Tage über den Platzhalter.
- Dein Claude-Skill für Angebote sollte künftig `bausteine` mit deinen Kürzeln verwenden. Die Formatbeschreibung (`docs/angebot-yaml.md`) ist aktualisiert.

## 0.54.0 · 21.11.2026 · Gliederung ohne Fachbegriffe

Dritter Schritt der Überarbeitung von Angeboten und Rechnungen: Mehrteilige Angebote schreibst du jetzt genauso bequem von Hand wie per YAML.

**Neu**
- **Positionen stehen in ihrem Abschnitt:** Teile und Abschnitte bilden die Positionen-Karte selbst. „Position hinzufügen“ in einem Abschnitt legt die Position direkt dort an, der Katalog ebenso. Die eigene Karte „Gliederung“ und die Auswahl „Abschnitt“ an jeder Position entfallen.
- **Eine Wahl „Art“ je Abschnitt:** Fest, Richtwert, Option oder Laufend, jeweils mit einem Satz, was das im Angebot bedeutet. Die Positionen des Abschnitts zählen danach automatisch zur Summe oder eben nicht.
- **Was das YAML schon konnte, geht jetzt auch von Hand:** „Wovon hängt der Betrag ab?“ bei Richtwert und Option, „Pauschale bis“ für Richtwert-Pauschalen, bei Laufend Betrag monatlich oder jährlich, Rechnungsrhythmus und Abrechnung im Voraus, Option auch mit wiederkehrendem Betrag.
- **Spannen direkt in der Menge:** „5–7“ oder „5-7“ tippen. Außerhalb von Richtwerten kommt ein Hinweis und die untere Menge gilt. Das Feld „Menge bis“ entfällt.
- **„In Teile gliedern“** nimmt die vorhandenen Positionen in den ersten Abschnitt mit.

**Geändert**
- **Kennungen vergibt die App** aus der Reihenfolge (A, B …; A1, A2 …). Teile und Abschnitte verschiebst du über ihr Menü, die Kennungen und die Zuordnung der Positionen ziehen mit.
- Seltenes ist eingeklappt: je Abschnitt **Details** (Zeitraum, Abrechnung, Beschreibung, Ergebnis, Hinweise) und **Darstellung** (Abrechnungsart, Summenzeile, Titel in der Kostenübersicht); je Teil „Übersicht und Beschreibung“.
- In eine andere Gruppe verschiebst du eine Position über „Verschieben nach …“ im aufgeklappten Positionsbereich. Dabei übernimmt sie die Art des neuen Abschnitts.
- Auf schmalen Bildschirmen fehlt der Ziehgriff der Positionen, die Bezeichnung bekommt den Platz.

**Hinweise**
- Datenmodell, PDF und YAML-Format bleiben gleich. Eigene Kennungen aus einem YAML (`kennung`) werden beim ersten Ändern der Gliederung fortlaufend neu vergeben.

## 0.53.0 · 21.11.2026 · Vorschau verknüpft mit dem Editor

Zweiter Schritt der Überarbeitung von Angeboten und Rechnungen: Du siehst jederzeit, wo ein Feld im Dokument steht.

**Neu**
- **Feld im Fokus, Stelle in der Vorschau markiert:** Betreff, Anrede, Einleitung, jede Position, Empfänger, Daten, Konditionen, „Nicht enthalten“, Kostenhinweise und Schlusstext leuchten in der Vorschau auf, sobald du im passenden Feld bist. Ist die Stelle gerade nicht im Bild, scrollt die Vorschau dorthin, der Editor bleibt stehen.
- **Klick in die Vorschau springt zum Feld:** ein Klick auf eine Position, die Anrede oder den Infoblock setzt den Cursor ins passende Feld. Summe und Gliederung scrollen zum Bereich.
- **Vorschau breiter oder ausblenden** (über der Vorschau). Dein Browser merkt sich die Wahl. Die Vorschau hat auf großen Bildschirmen einen eigenen Scrollbereich, Summe und Check bleiben stehen.

**Geändert**
- „Vergrößern“ ist jetzt ein eigener Knopf oben rechts in der Vorschau. Bei festgeschriebenen Dokumenten öffnet weiterhin ein Klick auf das Blatt die große Ansicht.
- Die Kopfkarte (Empfänger und Daten) richtet ihre Spalten nach der eigenen Breite, damit nichts abgeschnitten wird, wenn die Vorschau breit ist.

## 0.52.0 · 21.11.2026 · Editor in Dokument-Reihenfolge

Erster Schritt der Überarbeitung von Angeboten und Rechnungen: Der Editor folgt jetzt dem Aufbau des PDFs, Seltenes ist leiser.

**Geändert**
- **Reihenfolge wie im Dokument:** Empfänger und Daten, dann **Betreff und Einleitung**, Positionen, **Bedingungen und Schluss**, zuletzt eingeklappt **Weitere Angaben**. Jede Karte sagt, wo ihr Inhalt im Dokument steht.
- **Betreff** lässt sich jetzt im Editor eintragen und steht im PDF fett über der Anrede (bisher nur über den YAML-Import und nur bei mehrteiligen Angeboten).
- **Anrede** für alle Dokumente, direkt neben dem Betreff; leer bleibt die automatische Anrede aus dem Ansprechpartner (als graue Vorgabe sichtbar). Bisher nur in der Gliederung.
- **Konditionen, „Nicht enthalten“ und Kostenhinweise** stehen bei Angeboten in „Bedingungen und Schluss“, auch ohne Gliederung. Bei Rechnungen leise unter „Hinweise und Bedingungen ergänzen“.
- **Leistungszeitraum** als ein Feld „von bis“ mit Schnellwahl „am Rechnungsdatum“ und „Vormonat“.
- **Weitere Angaben** (eingeklappt): Sprache, Design (bisher „Vorlage“), Steuerart und bei Rechnungen die Angaben für E-Rechnung. Ein Reverse-Charge-Kunde zeigt das als kleinen Hinweis direkt beim Empfänger.
- **E-Rechnung ohne Fachnummern:** statt BT-10, BT-13 … steht bei jedem Feld „auf der Rechnung“ oder „nur E-Rechnung“; gruppiert in „Angaben des Kunden“ und „Zahlung“. Die Leitweg-ID erscheint nur, wenn der Kunde eine hat oder du sie bewusst einträgst.
- **Rabatt und Artikelnummer** sind ausgeblendet. Einschalten über das Regler-Symbol unter den Positionen (merkt sich dein Browser); hat eine Position schon einen Rabatt oder eine Artikelnummer, ist die Spalte von selbst da.
- **Gliederung** erscheint bei Angeboten erst über „In Teile gliedern“ bei den Positionen, statt immer als eigener Bereich.

**Hinweise**
- Daten, PDF-Aufbau und YAML-Format bleiben gleich. Neu im PDF ist nur der Betreff bei einfachen Dokumenten.

## 0.51.0 · 21.11.2026 · Beleg aus dem Bankabgleich

**Neu**
- **„Beleg hochladen“ an jeder offenen Abbuchung:** Datei wählen, fertig. Die App liest den Beleg aus wie gewohnt, übernimmt „bezahlt am“ aus dem Umsatz und füllt Betrag, Lieferant und Belegdatum, wo der Beleg selbst nichts hergibt. Der Umsatz ist sofort zugeordnet; du bleibst im Bankabgleich, der Beleg wartet unter „Zu prüfen“ („Beleg prüfen“ im Hinweis führt hin).
- **„Kontoauszug genügt“** (im Menü der Abbuchung): für Kontoführung oder Zahlungsgebühren ohne eigenen Beleg. Legt einen Beleg ohne Datei an, Kategorie Bankgebühren, ohne Vorsteuer, Nachweis Kontoauszug.
- **Dashboard:** „3 Abbuchungen ohne Beleg“ mit Summe unter Handlungsbedarf.

**Behoben**
- Ein noch nicht verbuchter Beleg, der einem Bankumsatz zugeordnet war, ließ sich nicht löschen (Serverfehler). Jetzt wird die Zuordnung dabei gelöst und der Umsatz ist wieder offen.

**Hinweise**
- Gibt es zur Abbuchung schon einen Treffervorschlag, liegt „Anderen Beleg hochladen“ leise im Menü, damit die Zeile ruhig bleibt.
- War die Datei schon einmal hochgeladen, ordnet die App den vorhandenen Beleg zu, sofern er noch nicht bezahlt ist.

## 0.50.0 · 21.11.2026 · Monatsabschluss

**Neu**
- **„Oktober abschließen“:** Vom 1. bis zum 10. eines Monats steht auf dem Dashboard eine schlanke Karte für den Vormonat. Die Häkchen setzen sich selbst: Belege verbucht, nichts in Klärung, Bankumsätze zugeordnet, Voranmeldung abgegeben (und nicht abweichend), Rücklage zurückgelegt. Offene Punkte führen per Klick direkt hin; die Rücklage lässt sich gleich in der Karte eintragen.
- **Abschlusszeile:** Ist alles erledigt, bleibt nur eine ruhige Zeile mit dezentem Häkchen: „Oktober abgeschlossen. 8.020,00 € Umsatz, 1.657,29 € Ausgaben, 2.807,00 € zurückgelegt.“

**Hinweise**
- Was für dich nicht gilt, entfällt: Bankabgleich ohne Importe, Voranmeldung als Kleinunternehmer oder bei Quartalszahlern außerhalb des Quartalsendes, Rücklage bei 0 %.
- Gezählt wird bis zum Monatsende: Belege mit späterem Datum gehören in den nächsten Abschluss. Im Januar zählt die Rücklage des Vorjahres.

## 0.49.0 · 21.11.2026 · Abgegebene Voranmeldung und Änderungsprotokoll

**Neu**
- **„Als abgegeben markieren“** in der Voranmeldung (Monat oder Quartal): Die App hält die gemeldeten Kennziffern samt der Belege und Zahlungen dahinter fest. Jede Abgabe ist eine Version (Erstmeldung, Berichtigung 1 …); verglichen wird mit der letzten.
- **Abweichungen fallen auf:** „Oktober 2026: 120,00 € Vorsteuer mehr als gemeldet. Korrigierte Voranmeldung nötig.“ Steht in den Berichten mit „Unterschiede ansehen“ (Kennziffer gemeldet und heute, dazu jeder neue, geänderte oder entfernte Posten mit Link) und als To-do ganz oben im Dashboard.
- **Rückfrage vor dem Speichern:** Änderst du einen verbuchten Beleg so, dass sich die Vorsteuer eines gemeldeten Zeitraums verschiebt, oder erfasst bzw. entfernst du bei Ist-Versteuerung eine Zahlung darin, fragt die App nach. „Trotzdem speichern“ bleibt möglich.
- **Änderungsprotokoll (GoBD):** Jede Änderung an verbuchten Belegen und jede neue oder entfernte Zahlung wird mit Zeitpunkt, Ort (Beleg-Formular, Bankabgleich, Zahlung erfassen, Fahrten), Anmeldung und altem und neuem Wert festgehalten. Sichtbar eingeklappt am Beleg und an der Rechnung („Protokoll der Zahlungen“).

**Hinweise**
- Abgaben und Protokoll lassen sich nicht ändern oder löschen (Datenbank-Trigger). Eine Korrektur ist eine neue Abgabe.
- Der Bankabgleich fragt nicht nach (er bestätigt auch in Serie), protokolliert aber und nennt einen betroffenen gemeldeten Zeitraum in der Rückmeldung.
- „Wer“ steht als „angemeldet“ bzw. „ohne Anmeldung“: Die App hat einen einzigen Zugang. Neue Rechnungen mit rückdatiertem Datum in einem gemeldeten Zeitraum fragen nicht nach, erscheinen aber als Abweichung.
- Migration `20261121180000_vat_filing_change_log`: zwei neue Tabellen mit Sperr-Triggern, keine bestehenden Daten werden verändert.

## 0.48.0 · 21.11.2026 · Lieferanten-Gedächtnis

**Neu**
- **Die App merkt sich, wie du Lieferanten zuordnest.** Vor den festen Schlagwörtern schaut sie, welche Kategorie deine verbuchten Belege desselben Lieferanten hatten: „Vorschlag: Werbung & Marketing, wie bei deinen letzten 2 Belegen von Fotostudio Licht (meist 19 %).“ Schon ein früherer Beleg zählt; bei gemischter Historie gewinnt die häufigste Kategorie der letzten 10, bei Gleichstand die jüngste.
- **Namen werden tolerant verglichen:** Groß/klein, Satzzeichen, Umlaute und Rechtsformen (GmbH, AG, Ltd, Limited …) spielen keine Rolle, damit OCR-Varianten passen.
- **Steuersatz aus der Historie,** aber nur, wenn der Beleg selbst keinen hergibt. Er wird nicht als „erkannt“ markiert.
- **Geschäftsessen:** „Wie zuletzt: Projektbesprechung“ übernimmt den letzten Anlass mit einem Klick, nie automatisch.

**Hinweise**
- Der Vorschlag bestimmt nur den Startwert; du kannst jede Kategorie wählen. Belege im Klärungsbedarf zählen nicht als Historie.

## 0.47.0 · 21.11.2026 · Kleinunternehmer-Grenze beim Festschreiben

**Neu**
- **Grenzprüfung im Festschreiben-Dialog** (nur Kleinunternehmer): Die App rechnet vor, wo dein Umsatz mit dieser Rechnung landet. Sie zählt vorsichtig: schon eingegangen, plus offene festgeschriebene Rechnungen des Jahres, plus diese Rechnung (netto). Ab 80.000 € steht ein ruhiger Hinweis da, über 100.000 € eine klare Warnung, denn ab diesem Umsatz gilt die Regelbesteuerung und die Rechnung braucht Umsatzsteuer.
- **Vorjahr über 25.000 €:** Dieselbe Warnung, weil die Kleinunternehmerregelung dann im ganzen laufenden Jahr nicht gilt.
- **Schnellweg „Auf Regelbesteuerung umstellen“:** stellt das Steuerprofil um und rechnet die Positionen des Entwurfs mit dem Standardsatz neu. Der Entwurf bleibt offen zum Prüfen; Ist/Soll und Voranmeldungszeitraum bleiben wie gespeichert und sollen in den Einstellungen bestätigt werden.

**Hinweise**
- Gesperrt wird nichts, die Entscheidung bleibt bei dir. Der Monitor in den Berichten zählt weiterhin nur eingegangene Beträge.
- Die Prognose gilt für Rechnungen mit Datum im laufenden Jahr. Leistungen an Firmen im EU-Ausland zählen mit, obwohl sie streng genommen nicht zum Gesamtumsatz gehören; die App warnt damit eher zu früh als zu spät.
- Der Menüzähler-Test darf bis zu zweimal wiederholen, weil andere Testdateien parallel in dieselbe Testdatenbank schreiben.

## 0.46.1 · 21.11.2026 · XRechnung für alle Firmenkunden

**Behoben**
- **Keine XRechnung bei normalen Firmenkunden:** Die XRechnung verlangt immer eine Käuferreferenz (BT-10). Ohne Leitweg-ID und ohne eingetragene Käuferreferenz galt das als Fehler, und beim Festschreiben entstand nur das PDF. Jetzt füllt die App das Feld selbst, in dieser Reihenfolge: Leitweg-ID, eigene Käuferreferenz, Bestellnummer des Kunden, Kundennummer, Rechnungsnummer.

**Hinweise**
- Die Käuferreferenz wird beim Erzeugen der XML bestimmt, am Dokument ändert sich nichts. Auch schon festgeschriebene Rechnungen ohne XML bekommen sie damit beim nächsten Download (Rechnung öffnen, „XRechnung herunterladen“), sofern die übrigen Angaben stimmen.
- Im Editor zeigt das Feld „Käuferreferenz“ unter „E-Rechnung & Referenzen“, welcher Wert automatisch verwendet wird; eine eigene Angabe (z. B. Kostenstelle) hat Vorrang.

## 0.46.0 · 21.11.2026 · Verständlich für alle

**Neu**
- **Hilfe überall, wo es um Steuern geht:** Ein dezentes ⓘ neben Feldnamen zeigt einen Satz zur Erklärung, ein Klick öffnet seitlich „Was ist das? Wann trifft es zu? Was macht die App?“. Alle Texte stehen zentral in `src/lib/help.ts`. Neue Seite **Hilfe** (`/hilfe`) mit allen Begriffen von A bis Z.
- **Kategorien in Alltagssprache:** „Software & Abos: Adobe, Figma, Fonts“ statt „SKR03 4964“. Zwölf häufige Kategorien zuerst, Wareneinkauf und Seltenes unter „Weitere“, Suche über alles. Die Kontonummern bleiben im Hintergrund für Export und Steuerberatung.
- **Vorschläge mit Begründung:** „Vorschlag: Software & Abos, weil der Lieferant ‚Adobe‘ enthält.“
- **Hinweise zu typischen Stolpersteinen** direkt unter der Kategorie: Reverse Charge auf ausländischen Rechnungen (Adobe, Google, Meta aus Irland), Geräte über 800 € (Abschreibung nötig), Tanken neben der Kilometerpauschale, private Versicherungen, Privatanteil bei Telefon und Internet, Geschäftsessen.
- **Geschäftsessen:** Anlass und Gäste sind Pflichtfelder beim Verbuchen.
- **Klärungsbedarf:** Unsichere Belege mit kurzer Notiz parken (z. B. „Privatanteil prüfen“), ohne Kategorie. Eigener Filter in der Belegliste, Hinweis im Dashboard; in EÜR und Voranmeldung zählen sie erst nach dem Verbuchen, die Berichte sagen, wie viele noch fehlen.
- **Storno mit Ausweg:** Direkt nach dem Storno bietet die App an, eine korrigierte Rechnung als Entwurf anzulegen (Kunde, Texte, alle Positionen). Auch später an der stornierten Rechnung.
- **Kleinunternehmer-Grenzen auf dem Dashboard** (25.000 € Vorjahr, 100.000 € laufendes Jahr).
- **Steuer-Rücklage mit Voreinstellungen** (25 %, 35 %, eigener Wert, aus) und Vorschau, was von 1.000 € zurückzulegen ist.
- **Erweiterte Funktionen** als Schalter in den Einstellungen: YAML-Angebote, Altbeleg-Import und Wochenlimit nur, wenn du sie brauchst.

**Geändert**
- **Festschreiben** erklärt ruhig: „Danach ist die Rechnung amtlich. Vertippt? Kein Problem: Storno und neue Rechnung, so ist es vorgesehen.“ GoBD steht im Hilfe-Panel.
- **Steuerprofil** mit „Woher weiß ich das?“ zu Kleinunternehmer, Ist/Soll und Voranmeldungszeitraum.
- **Als Kleinunternehmer** verschwinden Vorsteuer-Felder bei Belegen, Kennziffern in den Berichten und Reverse Charge im Editor (außer der Kunde bringt es mit). Der Bericht heißt dort „Kleinunternehmer“.
- **Voranmeldung:** Klartext („Deine Umsätze zu 19 %“, „Das zahlst du ans Finanzamt“), die Kennziffer steht klein daneben.
- **EÜR:** Zeilennummern und Konten nur noch im Export.
- **XRechnung-Check** nur bei Kunden mit Leitweg-ID farbig, sonst grau „nur für Behörden nötig“.
- **Regeln** sind aus dem Hauptmenü in die Hilfe gezogen („Wie die App rechnet“, `/hilfe/wie-die-app-rechnet`); `/regeln` leitet weiter.
- Texte ohne Entwicklersprache: Sicherung („Die automatische Sicherung läuft nicht“ statt GitHub-Job), Anmeldung, Systemzustand, Seitenleiste („Kleinunternehmer · ohne Voranmeldung“). „OCR erkannt“ heißt jetzt „erkannt“.
- Beleg: Löschen und Zwischenspeichern liegen im „…“-Menü, damit Klärungsbedarf und Verbuchen in eine Zeile passen.

**Behoben**
- Belegansicht auf dem Smartphone: kein waagerechtes Scrollen mehr, und die Tab-Leiste verdeckt die Aktionen nicht mehr.
- EÜR-Hinweis nannte Fahrtkosten-Pauschalen als fehlend, obwohl Fahrten seit 0.45.0 als Eigenbeleg eingehen.

**Hinweise**
- „Telefon & Internet“ (4920) und „Internetkosten“ (4925) sind zusammengelegt: 4925 ist nicht mehr wählbar, die EÜR fasst beide in einer Zeile zusammen. Gespeicherte Belege und DATEV-Exporte bleiben unverändert.
- Reverse-Charge-Einkäufe erkennt die App jetzt, rechnet sie aber noch nicht in die Voranmeldung (Kz 46/47, 67). Abschreibungen über mehrere Jahre fehlen weiterhin.
- Migration `20261121120000_receipt_clarify_help`: neue Spalten für Klärungsnotiz, Bewirtungsangaben und den Schalter „Erweiterte Funktionen“; bestehende Installationen behalten die Spezialfunktionen eingeschaltet, neue starten ohne.

## 0.45.0 · 18.11.2026 · Fahrten und Leistungskategorien

**Neu**
- **Fahrten** (`/fahrten`, Menü Tagesgeschäft, auch über „Neu“): Betriebliche Fahrten mit dem privaten Auto erfassen, mit Start, Ziel, Zweck, Datum und Kilometern. Der Satz steht auf 0,30 € je km und liegt eingeklappt; „× 2“ verdoppelt die Strecke für Hin und zurück, Orte schlägt die App aus früheren Fahrten vor.
- **Eigenbeleg als PDF:** Ein Klick erzeugt den Eigenbeleg mit Aussteller, fortlaufender Nummer (`EB-JJJJ-0001`, je Jahr), Strecke, Anlass, Kilometern, Satz, Betrag, Begründung und Unterschriftsfeld. Er liegt unverändert im Beleg-Archiv (SHA-256) und ist sofort verbucht: SKR03 4673 Reisekosten Fahrtkosten, ohne Vorsteuer, Aufwand am Tag der Fahrt. So geht er direkt in die EÜR. „Alle als Eigenbeleg“ erledigt alle offenen Fahrten, die Nummern folgen dem Datum.
- **Leistungskatalog mit Kategorien:** Leistungen bekommen eine optionale Kategorie (mit Vorschlägen aus den vorhandenen). Die Verwaltung und die Auswahl „Aus Leistungskatalog“ im Editor gruppieren danach, die Suche findet auch die Kategorie.

**Geändert**
- „Aus Leistungskatalog“ steht im Editor jetzt immer da; bei leerem Katalog führt die Auswahl zur Pflege des Katalogs.

**Hinweise**
- Eine Fahrt mit Eigenbeleg ist festgeschrieben: Sie lässt sich nicht mehr ändern oder löschen, und Betrag, Datum und Datei des Eigenbelegs auch nicht. Das sichern App und Datenbank-Trigger ab. Die Belegansicht zeigt solche Belege nur zum Ansehen.
- Die Pauschale gilt für betriebliche Fahrten, nicht für den Weg zur eigenen Betriebsstätte (dafür gilt die Entfernungspauschale). Eine Korrektur nach dem Festschreiben ist noch nicht vorgesehen.
- Den Artikelstamm gab es schon als Leistungskatalog (Bezeichnung, Beschreibung, Preis, Einheit, Steuersatz, Archiv). Die Felder heißen in der Datenbank weiter `title`, `defaultRate` und `taxRate`; neu ist nur `category`.
- Migration `20261118120000_service_category_mileage`: neue Spalte und neue Tabelle, keine bestehenden Daten werden verändert. `npm start` sichert die Datenbank wie immer vorher.

## 0.44.0 · 18.11.2026 · Ruhige Übersicht

**Neu**
- **Übersicht neu aufgebaut, mit viel Weißraum.** Oben drei Karten: Netto-Umsatz des Monats (mit Vergleich zum Vormonat bis zum selben Tag), Verfügbares Netto und Offene Forderungen. Darunter links ein Balkendiagramm der letzten 6 Monate, rechts „Handlungsbedarf“. Auf dem Smartphone steht „Handlungsbedarf“ vor dem Diagramm.
- **Verfügbares Netto** = Überschuss der EÜR im laufenden Jahr, minus berechnete Steuer-Rücklage, minus der im Überschuss enthaltenen Umsatzsteuer (vereinnahmte USt abzüglich gezahlter Vorsteuer). Die Umsatzsteuer gehört nicht dir, deshalb zieht die Karte genau den Teil ab, der im Überschuss steckt. Das passt bei Ist und Soll gleichermaßen und auch nach einem Wechsel in die Kleinunternehmerregelung. Gibt es nichts abzuziehen (Kleinunternehmer, Rücklage 0 %), entfällt die Aufschlüsselung.
- **Vergleich zum Vormonat** mit dem echten Netto-Umsatz des Vormonats bis zum selben Tag (am Monatsletzten mit dem ganzen Vormonat). Erst ab dem 5. des Monats, davor ist die Basis zu klein.
- **Handlungsbedarf** zeigt nur, was auf dich wartet: überfällige Rechnungen, Belege zur Prüfung, fällige Abo-Rechnungen, Wochenlimit, Sicherung, Entwürfe und die Voranmeldung. Jede Zeile ist ein Link; die Voranmeldung öffnet genau den Zeitraum, den sie nennt.
- **Berichte, Umsatzsteuer** öffnet ohne Angabe den zuletzt abgeschlossenen Voranmeldungszeitraum (Monat oder Quartal laut Einstellungen), nach Berliner Datum, auch wenn der Server in UTC läuft.

**Geändert**
- Offene Forderungen markieren nur noch den überfälligen Teil farbig.
- Die Steuer-Rücklage mit dem Feld „schon zurückgelegt“ steht jetzt hinter „Rücklage ansehen“ in der Karte Verfügbares Netto.
- Kz 86 (7 %) erscheint in der Voranmeldung nur noch, wenn es Umsätze zu 7 % gibt.

**Entfernt**
- Von der Übersicht: letzte Aktivitäten, letzte Rechnungen, das Diagramm mit Tabelle und 12-Monats-Umschalter, der Banner für fällige Abos (steht jetzt unter Handlungsbedarf).

**Hinweise**
- Zahlungen ans Finanzamt erfasst die App nicht. Verfügbares Netto zeigt deshalb, was dir vom Zufluss nach Steuern zusteht, nicht deinen Kontostand.
- Der Prozentvergleich nutzt echte Werte. Liegen die Rechnungen des Vormonats am Monatsende, fällt er Mitte des Monats entsprechend hoch aus.
- Der Test der Nummernvergabe läuft jetzt auf einer eigenen Datenbank (`storage/db/test-numbering.db`); in der gemeinsamen Testdatenbank scheiterte er sporadisch an Schreibsperren anderer Testdateien.

## 0.43.2 · 16.11.2026 · PDF mit Festlegung

**Behoben**
- Das PDF eines Angebots mit „festlegung“ (z. B. „Verbindlich nach Abschluss des Konzepts“) ließ sich nicht herunterladen, es kam ein Serverfehler 500. Die Festlegung wurde kursiv gesetzt, die PDF-Schrift hat aber keinen Kursivschnitt. Sie steht jetzt in normaler Schrift, in PDF und Vorschau. Ein Test erzeugt das PDF jetzt mit.

## 0.43.1 · 16.11.2026 · Kostenübersicht in der Vorschau

**Behoben**
- Lange Positionsbezeichnungen in der Kostenübersicht liefen in der Vorschau in die Spalte „Rechnung“ und überdeckten deren Text („nach der Veranstaltung“). Die Bezeichnung bricht jetzt um.
- Die Spalte „Rechnung“ der Kostenübersicht stand in der Vorschau je Zeile an einer anderen Stelle, weil die Betragsspalte unterschiedlich breit war. Sie hat jetzt eine feste Breite, die Termine stehen linksbündig unter der Überschrift. Das PDF war nicht betroffen.

## 0.43.0 · 15.11.2026 · Angebotsformat 2

**Neu**
- **Ein festes Format für Angebote aus dem Chat.** Jeder Abschnitt hat drei Angaben: `preis` (aufwand oder pauschale), `verbindlichkeit` (fest, richtwert, option) und `takt` (einmalig, monatlich, jährlich). Daraus ergibt sich alles andere, Sonderlösungen pro Angebot entfallen. Spezifikation: `docs/angebot-yaml.md`.
- **Pauschalen mit Leistungsblöcken.** Mehrere Leistungen unter einem Preis (`block` und `punkte`), Preis steht genau einmal.
- **Richtwert als Pauschale mit Spanne** (`betrag: [1500, 2000]`) und `festlegung` („Verbindlich nach Abschluss des Konzepts“). Die App zeigt eine eigene „Summe der Richtwerte“ und lässt die Angebotssumme leer, wenn nichts verbindlich ist.
- **Optionen und laufende Kosten** erscheinen in eigenen Tabellen und zählen nie in die Angebotssumme.
- **Abo aus dem Angebot:** Im Umwandeln-Dialog legt „Als Abo anlegen“ eine wiederkehrende Rechnung an (z. B. quartalsweise im Voraus, Menge 3 Monate, Zeitraum per Platzhalter).
- **Button „Format für Claude kopieren“** im YAML-Import: Text für den Chat, damit Claude immer dasselbe Format liefert.

**Geändert**
- Strengere Prüfung beim Import: Leistungen ohne Preis, Pauschale ohne Betrag, Spanne bei „fest“, unbekannte Werte und Schlüssel werden mit Abschnitt gemeldet. Summen in Kostenhinweisen, die nicht zur Rechnung passen, erzeugen einen Hinweis.
- Das alte Format (`art`, `positionen`, `option: true`) wird weiter gelesen. Nur `nur_leistung` ohne Preis ist jetzt ein Fehler.

**Gut zu wissen**
- Optionen sind beim Umwandeln nicht vorausgewählt, wiederkehrende Abschnitte lassen sich nur als Abo anlegen.

## 0.42.1 · 15.11.2026 · Vivid-Kontoauszug

**Neu**
- **Bankabgleich liest den CSV-Export von Vivid.** Erkannt werden die Spalten „Completed date“, „Counterparty name“, „Reference“, „Payment amount“ und „Payment currency“. Vorher kam „Spalten nicht erkannt“.
- Das eigene Konto (IBAN) wird aus dem Dateinamen gelesen, wenn die Datei sie nicht selbst enthält (Vivid: `Statement_DE02…_2026-11-01_-_2026-11-15.csv`). Bitte die Datei nicht umbenennen.

**Gut zu wissen**
- Vivid liefert keine IBAN des Gegenübers. Die Zuordnung läuft über Rechnungsnummer im Verwendungszweck und Betrag, z. B. „Rechnungsnummer RE-2026-0042“ mit 200 €. Das Gegenkonto heißt oft anders als der Kunde („MUSTERVEREIN BER“), das stört nicht.
- Eigene Umbuchungen wie „Deposit to interest rate account“ bleiben ohne Treffer. Du kannst sie ignorieren.

## 0.42.0 · 15.11.2026 · Steuer-Rücklage

**Neu**
- **Steuer-Rücklage** (Einstellungen, Standards): Anteil vom Netto bezahlter Rechnungen, den du für Steuern beiseitelegen sollst, Standard 35 %. 0 schaltet den Hinweis ab.
- **Dashboard-Karte**: „Noch zurückzulegen“ für das laufende Jahr, dazu die Rücklage aus dem aktuellen Monat und die erwartete Rücklage aus offenen Rechnungen („kommt noch“). Im Feld „Bisher zurückgelegt“ trägst du ein, was du für das Jahr schon beiseitegelegt hast, daraus ergibt sich der Rest.
- **An jeder Rechnung**: Zeile „Steuer-Rücklage 35 %“ mit dem Betrag, bei offenen oder teilbezahlten Rechnungen zusätzlich „davon jetzt fällig“.
- **Beim Erfassen einer Zahlung** (auch aus dem Bankabgleich): „Lege jetzt 70,00 € für die Steuer beiseite.“ Bei Teilzahlung zählt nur der gezahlte Anteil, eine Überzahlung nicht.

**Regeln**
- Gerechnet wird vom Netto (bei Kleinunternehmern gleich dem Brutto), erst ab Zahlungseingang. Stornierte Rechnungen, Entwürfe, Stornobelege und Angebote zählen nicht. Monat und Jahr richten sich nach dem Zahlungsdatum.
- Ein Richtwert aus den Einnahmen, keine Steuerberechnung. Ausgaben und Freibeträge senken die tatsächliche Steuer.

**Tests (neu)**
- Berechnung: Kleinunternehmer, Regelbesteuerung, Teilzahlung, Überzahlung, offene und stornierte Rechnungen, Monats- und Jahresgrenzen, Satz 0.
- Zahlungshinweis gegen die Datenbank (volle Zahlung, Teilzahlung, Überzahlung), Eintragen und Überschreiben des Zurückgelegten, Eingabeprüfung der Einstellung.

**Hinweise**
- Migration `tax_reserve`: neue Spalte `taxReservePercent` (Standard 35) und Tabelle `TaxReserveYear`. Bestehende Daten bleiben unverändert.
- Das Zurückgelegte ist ein Merkzettel, die App bucht oder überweist nichts.

---

## 0.41.0 · 15.11.2026 · Altbelege importieren, Sicherung im Strom

**Neu**
- **Altbeleg-Import** (`/altbeleg`, Knopf „Altbeleg“ in den Listen Rechnungen und Angebote): Von Hand erstellte, schon verschickte Belege kommen mit ihrer Originalnummer ins System. Das Original-PDF wird unverändert archiviert (SHA-256) und später genau so ausgeliefert, auch in der Vorschau. Der Beleg ist sofort festgeschrieben, bezahlte Rechnungen bekommen die Zahlung zum angegebenen Datum, Angebote ihren Status (gesendet, angenommen, abgelehnt). Positionen werden als Zeilen eingegeben (`Titel | Menge | Einheit | Preis`), ein `~` macht eine Position bei Angeboten unverbindlich (Optionen, Richtwerte, Spannen).
- Importierte Belege tragen in Liste und Detailansicht die Marke „Altbeleg“. Der App-Zähler und die Nummern der App sind davon unabhängig.
- Eine importierte Rechnung lässt sich wie jede andere per Stornorechnung stornieren (neue Nummer aus dem Storno-Kreis).

**Geändert**
- **Datensicherung wird gestreamt**: Dateien werden Block für Block gelesen und sofort ausgeliefert statt als ganzes ZIP im Arbeitsspeicher aufgebaut. Der Speicherbedarf bleibt klein, egal wie groß Belege und Archiv werden. Das ZIP-Format ist kompatibel (Prüfsumme und Größe stehen hinter jeder Datei); ab 4 GiB bricht die Sicherung mit Fehler ab, statt ein beschädigtes ZIP zu liefern. Ein abgebrochener Abruf räumt den Zwischenordner auf.
- Regeln-Seite: Der Eintrag „Nummernformat“ nannte fälschlich einen täglichen Neustart des Zählers. Richtig und jetzt so beschrieben: Der Zähler läuft je Art fortlaufend und wird nie zurückgesetzt.

**Tests (neu)**
- ZIP-Strom: Blockweise Prüfsumme, Umlaute, leere Dateien, Prüfung mit Python `zipfile`, Abbruch, Lesefehler.
- Sicherung: Zwischenordner wird nach vollständigem und abgebrochenem Abruf entfernt.
- Altbeleg: Eingabeprüfung, Positionen (Optionen, Spannen), Import mit Archiv (Bytegleichheit), Zähler unberührt, GoBD-Sperre, doppelte Nummer, Zahlung, Angebot mit Optionen, Import und Storno.

**Hinweise**
- Migration `legacy_documents` fügt Document eine Spalte hinzu, bestehende Belege bleiben unverändert.
- Altbelege können wie alle festgeschriebenen Belege nicht mehr geändert werden. Fehler beim Import lassen sich nur per Storno und neuem Beleg korrigieren, also vor dem Absenden die Nummer und Beträge prüfen.

---

## 0.40.0 · 15.11.2026 · Sicherung außerhalb des Servers, Alarm, mehr Tests

**Neu**
- **Nächtliche Kopie über GitHub** (`.github/workflows/backup.yml`): Der Job holt jede Nacht die komplette Sicherung, prüft sie (ZIP, Datenbank enthalten), verschlüsselt sie mit AES-256 und deinem Passwort und legt sie 30 Tage als Artefakt ab. Eine Gegenprobe entschlüsselt die Datei und vergleicht sie mit dem Original. Fehlt ein Secret oder schlägt der Abruf fehl, wird der Job rot und GitHub schickt eine E-Mail.
- **Alarm**: Die App merkt sich, wann die Daten zuletzt abgeholt wurden (Abruf oder Download von Hand). Nach mehr als 3 Tagen, oder wenn es noch nie eine Sicherung gab, steht auf dem Dashboard ein roter Hinweis „Sicherung“. Unter Einstellungen, System zeigt die neue Karte „Kopie außerhalb des Servers“ beide Zeitpunkte.
- `scripts/backup-crypt.sh` zum Entschlüsseln auf deinem Rechner, `docs/backup.md` mit Einrichtung, Entschlüsseln und Wiederherstellen.

**Tests (neu)**
- **Restore-Test**: erzeugt eine Sicherung, spielt sie in einen leeren Ordner zurück und prüft Datenbank (Integrität, Daten, Tabellen), Belege, Archiv und Prüfsummen.
- **Zugriffsregeln**: welche Pfade öffentlich und welche geschützt sind, Umleitung und 401, Backup-Schlüssel nur für GET auf den Backup-Endpunkt, Sperre ohne `ADMIN_PASSWORD`.
- **Sitzung und Passwort**: Ablauf nach 7 Tagen, manipulierte und fremde Token, Passwort-Hash.
- **Archiv**: nie überschreiben, jede Veränderung (auch ein Byte) fällt auf, kein Zugriff außerhalb des Archivs.
- **Verschlüsselung** mit dem echten Skript, **Workflow** (statische Prüfung), Backup-Status, Alarm-Logik, Dashboard-Hinweis.

**Hinweise**
- Damit die Kopie läuft, müssen einmalig drei Secrets im GitHub-Repo angelegt werden: `FLY_URL`, `BACKUP_TOKEN`, `BACKUP_PASSPHRASE`. Schritt für Schritt in `docs/backup.md`. Das Passwort gehört in deinen Passwortmanager, ohne es sind die Sicherungen unlesbar.
- Bis die Secrets gesetzt sind und der Job einmal lief, zeigt das Dashboard den roten Hinweis. Das ist gewollt.
- Das NAS-Skript bleibt als optionale zweite Kopie im Repo, es ist nicht eingerichtet.
- Die End-to-End-Tests schalten den Alarm ab (`BACKUP_ALARM=off`).

---

## 0.39.0 · 14.11.2026 · Seite „Regeln & Entscheidungen“

**Neu**
- **Regeln & Entscheidungen** unter Konfiguration im Menü (`/regeln`). Die Seite sammelt alles, was für die App festgelegt wurde: Rechnungen und Steuern, Wochenlimit, Menü und Handy, Design, Texte und Ton, Betrieb und Zusammenarbeit. Jede Regel nennt, was gilt, warum, seit welcher Version und wo du sie in der App siehst.
- Ganz unten steht „Noch offen“: Entscheidungen, die noch ausstehen (Primärfarbe, Logo, Hell und Dunkel nach Sonnenuntergang u. a.), und bekannte Lücken.

**Hinweise**
- Die Einträge liegen in `src/features/decisions/data.ts`. Eine neue Entscheidung ist ein neuer Eintrag. Ein Test prüft, dass jede genannte Version im Changelog steht, die Links bestehen und die Texte den Ton-Regeln folgen.
- Die Seite ist statisch und braucht keine Datenbank.

---

## 0.38.0 · 14.11.2026 · Wochenlimit für abgerechnete Stunden

**Neu**
- **Stundenlimit pro Woche** unter Einstellungen, Standards (leer = kein Limit). Gedacht für Nebentätigkeit, z. B. 8 Stunden. Es ist ein Hinweis, gesperrt wird nichts.
- **Gezählt werden abgerechnete Stunden aus Rechnungen** (Stundenpositionen, ein Tagessatz zählt 8 Stunden, Stornos mindern). Jede Rechnung verteilt ihre Stunden gleichmäßig nach Kalendertagen auf die Wochen ihres Leistungszeitraums. Wer eine Rechnung über vier Wochen streckt, belastet jede Woche nur anteilig. Ohne Leistungszeitraum zählt das Rechnungsdatum. Entwürfe zählen mit, Wochen laufen Montag bis Sonntag.
- **Zeiterfassung:** Karte „Wochenlimit“ mit Balken (grün, ab 75 % gelb, darüber rot), Restzeit und kleinem Verlauf der letzten acht Wochen. Darunter die erfassten, abrechenbaren und noch nicht abgerechneten Stunden, mit Hinweis, über wie viele Wochen du sie abrechnen müsstest.
- **Rechnungseditor:** Ein gelber Hinweis unter den Positionen nennt die Wochen, die diese Rechnung über das Limit bringt, und wie viele Wochen Leistungszeitraum reichen würden. Beim Festschreiben steht derselbe Hinweis im Dialog. Speichern und Festschreiben bleiben möglich.
- **Dashboard:** „Heute zu tun“ meldet ab 75 % des Wochenlimits „Wochenlimit fast erreicht“, darüber „Wochenlimit überschritten“.

**Hinweise**
- Das Limit zählt nur Rechnungen, nicht die erfasste Zeit. Erfasste Zeit zählt erst, wenn du sie abrechnest.
- Die Datenbank bekommt eine neue Spalte (Migration `weekly_hour_limit`), bestehende Daten bleiben unberührt.

---

## 0.37.0 · 14.11.2026 · Als App aufs iPhone

**Neu**
- **Installierbare Web-App (PWA):** In Safari die Seite öffnen, Teilen, „Zum Home-Bildschirm“. Danach startet die Buchhaltung im Vollbild ohne Safari-Leiste, mit eigenem Icon (Initialen „DS“ auf dunklem Grund) und dem Namen „Buchhaltung“. Auf Android genauso über „App installieren“ im Browsermenü.
- Statusleiste und Tab-Leiste respektieren Home-Indikator und Notch, die Farbe der Browserleiste folgt Hell und Dunkel.

**Hinweise**
- Die App lädt ihre Daten wie die Webseite vom Server, es gibt keinen Offline-Modus. Updates kommen sofort mit jedem Deploy, nichts ist neu zu installieren.
- Das Icon ist ein Platzhalter. Sobald es ein Logo gibt, genügen vier Dateien in `public/` (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).

---

## 0.36.0 · 14.11.2026 · Menü mit Zählern, Tab-Leiste auf dem Handy

**Neu**
- **Zähler am Menü:** Rechnungen zeigt die überfälligen (rot), Belege die zu prüfenden (gelb), Bankabgleich die ungeklärten Umsätze (grau). Ohne offene Aufgabe steht keine Zahl da. Ab 100 steht „99+“. Die Zahlen kommen live aus den Daten.
- **Handy: untere Tab-Leiste** mit Heute, Rechnungen, großem „+“, Belege und Mehr. Das „+“ öffnet Rechnung, Angebot, Beleg hochladen und Kunde. „Mehr“ öffnet ein Sheet mit allen übrigen Bereichen in Kacheln, dazu Abmelden und Version. Der Hamburger und der Drawer entfallen, oben bleibt die Marke.

**Geändert**
- **Sidebar nach Arbeitsablauf gruppiert:** Tagesgeschäft (Dashboard, Angebote, Rechnungen, Belege), Geld (Bankabgleich, Berichte), Stammdaten (Kunden, Zeiterfassung), Konfiguration (Vorlagen, Einstellungen).
- **Eingeklappte Sidebar:** Die dringenden Zähler (überfällig, zu prüfen) sitzen als kleine Zahl an der Icon-Ecke. Der Tooltip nennt den Zähler im Klartext („Belege · 2 zu prüfen“). Der graue Bankzähler entfällt dort, sein Wert steht im Tooltip. Die Gruppen sind durch feine Linien getrennt.

**Behoben**
- Eingeklappte Sidebar: Die unsichtbaren Gruppentitel haben das letzte Icon der Gruppe darüber überdeckt und Klicks abgefangen.
- Einstellungen: Die „Speichern“-Leiste liegt auf dem Handy über der Tab-Leiste.

**Hinweise**
- Die Zahlen aktualisieren sich nach jeder Aktion (bezahlt buchen, Beleg prüfen) und beim Neuladen. Wird eine Rechnung um Mitternacht fällig, springt der Zähler erst beim nächsten Laden.

---

## 0.35.0 · 14.11.2026 · Alle Seiten im gleichen Stil

**Geändert**
- **Wiederkehrende Rechnungen** stehen in Gruppen: Fällig, Aktiv, Pausiert (eingeklappt). Fällige haben die Aktion „Jetzt erstellen“, bei mehreren verpassten Stichtagen „3 erstellen“. Der Hinweis oben blendet auf dieser Seite den überflüssigen Link „Ansehen“ aus.
- **Leistungskatalog** nutzt dieselbe Zeile: Beschreibung unter dem Namen, Einheit und Nutzung in der Mitte, Preis mit Steuersatz rechts.
- **Zeiterfassung:** Die Tage sind Gruppen mit Titel in Space Grotesk und Tagessumme, einklappbar. Die Dauer steht fett.
- **Dashboard:** „Letzte Rechnungen“ nutzt die Listenzeile. Auf dem Handy wird nichts mehr abgeschnitten, der Status steht in der Zeile. Der Titel „Einnahmen & Ausgaben“ bricht dort nicht mehr in vier Zeilen um, die Schalter rutschen darunter.
- **Berichte, Projekte, Formulare:** Kennzahlen und Beträge in der Schrift des Dashboards. Abschnittstitel in Formularen (Einstellungen, Rechnungseditor) in Space Grotesk.
- **Bankabgleich:** Beträge der Umsätze fett, Name normal, wie in den anderen Listen.
- **Gruppenköpfe getönt:** Die Kopfzeile jeder Gruppe ist leicht in der Statusfarbe eingefärbt und der Titel in der Statusfarbe gesetzt (Überfällig rose, Offen amber, Bezahlt grün, Entwürfe neutral), hell wie dunkel.
- Die Mittelspalte der Listenzeile ist etwas breiter (Rhythmus und Datum eines Abos stehen in einer Zeile).

**Hinweise**
- Unverändert bleiben: PDF-Vorlagen und ihre Vorschau (eigene Schriften), der Vorlagen-Editor, Dialoge und Formulare im Inneren, Tabellen in Dialogen. Die Tabellen im Diagramm-Umschalter („Tabelle“) und im Vorlagen-Editor sind Datentabellen und bleiben Tabellen.

---

## 0.34.0 · 14.11.2026 · Belege und Kunden im gleichen Stil

**Geändert**
- **Belege** stehen wie die Rechnungen in Gruppen: Zu prüfen, Offen, Bezahlt (eingeklappt), mit Anzahl und Summe. Je Beleg gibt es eine Aktion: „Prüfen“ oder „Als bezahlt buchen“. Die Vorsteuer steht unter dem Betrag, die Kategorie unter dem Lieferanten.
- **Kunden** nutzen dieselbe Zeile: Name, darunter Kundennummer und Ansprechperson, dazu Ort und E-Rechnung. Ein Klick öffnet wie bisher das Bearbeiten-Fenster.
- **Kennzahlen** (Belege, Bankabgleich) sind eine gemeinsame Karte in der Schrift des Dashboards: Beschriftung in Versalien, Zahl in Space Grotesk. Bei den Belegen bleiben nur Ausgaben und Vorsteuer, „Noch zu bezahlen“ und „Zu prüfen“ stehen jetzt in den Gruppen.
- Auf dem Handy bricht die Zeile sauber um: Name und Betrag oben, darunter Datum bzw. Ort und die Aktion.

**Hinweise**
- Die Spalten Netto, Vorsteuer und Kategorie der alten Beleg-Tabelle gibt es nicht mehr einzeln. Die Summen stehen weiter in den Gruppen und Kennzahlen, Netto zeigt der Beleg selbst.
- Berichte, Zeiterfassung, Leistungen und Abos haben noch den alten Stil.

---

## 0.33.0 · 14.11.2026 · Rechnungen und Angebote nach Dringlichkeit

**Neu**
- **Liste nach Dringlichkeit:** Rechnungen stehen in Gruppen: Überfällig, Offen, Entwürfe, Bezahlt, Storniert. Jede Gruppe zeigt Anzahl und Summe. Bei Überfällig und Offen ist es der noch offene Restbetrag, er stimmt mit dem Dashboard überein. Bezahlt und Storniert starten eingeklappt. Angebote sind nach Stand gruppiert: Gesendet, Entwürfe, Angenommen, Abgelehnt.
- **Fälligkeit als Satz:** „46 Tage überfällig“, „fällig in 2 Tagen“ statt zwei Datumsspalten. Ab einer Woche vor Fälligkeit wird der Text amber, danach rose. Bei Angeboten steht „gültig noch 26 Tage“.
- **Eine passende Aktion je Zeile:** Überfällig → „Mahnen“, Offen → „Als bezahlt buchen“, Entwurf → „Weiterbearbeiten“. Die Zeile bleibt als Ganzes klickbar.
- **Gemeinsame Bausteine** (`src/components/list`): Gruppenkopf, Zeile und Fälligkeitstext. Sie nutzen dieselbe Typografie wie das Dashboard (Space Grotesk für Gruppentitel und Summen, Inter für Zeilen). Belege und Kunden ziehen später nach.

**Geändert**
- Die drei Kennzahlkarten über der Liste entfallen, die Gruppenköpfe zeigen die Summen. Der Zahlungseingang des Jahres steht weiter im Dashboard.
- Bei teilbezahlten Rechnungen steht der Restbetrag groß und „von …“ (Gesamtbetrag) klein darunter.
- Ist ein Filter oder eine Suche aktiv, sind alle Gruppen aufgeklappt.

**Hinweise**
- „Mahnen“ öffnet die Rechnung, dort liegt wie bisher das Mahnwesen. Eine Sammelaktion für mehrere Rechnungen gibt es noch nicht.
- Belege, Kunden und Zeiterfassung haben noch die alte Tabelle.

---

## 0.32.0 · 14.11.2026 · Typografie: bolder mit Space Grotesk

**Geändert**
- **Titel und große Zahlen** stehen jetzt in Space Grotesk: Seitentitel 44 px und fett, Kartentitel fett, Hauptkennzahl im Dashboard 64 px. Die kleine Beschriftung darüber steht in Versalien mit weitem Abstand.
- Fließtext, Tabellen und Beträge in Listen bleiben Inter, damit die Ziffern in kleinen Größen ruhig bleiben.
- Die Schrift wird mit der App ausgeliefert (`@fontsource-variable/space-grotesk`), es gibt keine Anfrage an Google.

**Hinweise**
- PDF-Vorlagen und ihre Schriften sind unverändert.
- Auf dem Handy bricht der Titel „Einnahmen & Ausgaben“ im Dashboard-Diagramm weiter um. Das war schon vorher so und ist noch offen.

---

## 0.31.0 · 14.11.2026 · Dashboard: „Heute zu tun“

**Neu**
- **Heute zu tun:** Ein Block ganz oben zeigt nur, was auf dich wartet, nach Dringlichkeit sortiert: überfällige Rechnungen, Belege zur Prüfung, Rechnungsentwürfe und die USt-Voranmeldung. Jede Zeile hat Betrag und eine Aktion. Bei genau einer Rechnung führt sie direkt hinein, sonst in die Liste. Ist nichts offen, steht dort ein kurzer Hinweis.

**Geändert**
- **Kennzahlen:** „Offene Forderungen“ ist jetzt die große Zahl, mit einem Balken für überfällig und noch nicht fällig. Einnahmen, Ausgaben und Ergebnis des Monats stehen ruhig in einer Karte.
- Die USt-Zahllast ist keine eigene Kennzahl mehr, sie steht bei „Heute zu tun“ (nicht bei Kleinunternehmern).
- Der gelbe Beleg-Banner entfällt, die Belege stehen jetzt im neuen Block.

**Hinweise**
- Neuer Unit-Test für die Auswahl und Reihenfolge der Punkte (`todos.test.ts`).

---

## 0.30.1 – 13.11.2026 · Fehler auf der Vorlagen-Seite behoben

**Behoben**
- Die Seite *Vorlagen* lud seit 0.29.0 nicht („A server error occurred“). Das Render-Modell enthielt eine Funktion für die Seitenzahl, die sich nicht vom Server an die Vorschau im Browser übergeben ließ. Die Seitenzahl ergibt sich jetzt aus der Dokumentsprache.

**Hinweise**
- Ein neuer Test stellt sicher, dass das Render-Modell keine Funktionen enthält; das gilt für alle fünf Varianten, beide Sprachen und mehrteilige Angebote.
- Der Smartphone-Test ruft jetzt auch `/vorlagen` auf.

---

## 0.30.0 – 13.11.2026 · Entwürfe aus der Übersicht löschen, Smartphone-Optimierung

**Neu**
- **Entwürfe direkt in der Übersicht löschen** (Angebote und Rechnungen): im Aktionsmenü (`…`) unter „Entwurf löschen“, mit Rückfrage „Angebots-Entwurf wirklich löschen?“. Der Eintrag verschwindet sofort, es entsteht keine Lücke im Nummernkreis.
- **Versendete Angebote** lassen sich nicht löschen. Im Aktionsmenü stehen sie stattdessen auf „Als abgelehnt markieren“ (GoBD).
- **Beleg fotografieren:** Auf dem Smartphone öffnet ein eigener Knopf direkt die Rückkamera. Die Upload-Fläche bietet Kamera, Fotos und Dateien an (`accept="image/*,application/pdf"`).

**Geändert**
- **Menü auf dem Handy:** Der Drawer schließt nach dem Tippen auf einen Menüpunkt; bisher blieb er offen und verdeckte die Seite. Der Menü-Knopf heißt jetzt „Menü ein- oder ausblenden“.
- **Kennzahlen auf dem Handy:** kompakt nebeneinander statt drei bildschirmfüllender Karten (Angebote, Rechnungen, Belege, Bankabgleich).
- **Listen auf dem Handy:** Der Kunde steht unter der Nummer, sodass Status, Betrag und Aktionsmenü im Bild bleiben. Breite Tabellen scrollen innerhalb ihrer Karte.
- **Berichte:** Die Export-Leiste bricht auf schmalen Bildschirmen um; die Seite scrollte bisher seitlich.
- HEIC-Fotos aus der iPhone-Mediathek bekommen eine verständliche Meldung. Direkt mit der Kamera aufgenommene Bilder kommen als JPEG.

**Hinweise**
- Neuer E2E-Test „Smartphone“ (390 × 844):
  - kein seitliches Scrollen auf allen Hauptseiten;
  - der Drawer öffnet und schließt;
  - der Kamera-Upload ist vorhanden;
  - das Löschen eines Entwurfs läuft mit Rückfrage.

---

## 0.29.0 – 13.11.2026 · Englische Dokumente und EU Reverse Charge

**Neu**
- **Dokumentsprache Deutsch/Englisch:**
  - Im Angebots- und Rechnungs-Editor steht der Umschalter „Sprache“; beim Kunden legst du die Standardsprache fest, und der Editor übernimmt sie bei der Kundenauswahl.
  - Auf Englisch erscheinen alle festen Beschriftungen in PDF und Live-Vorschau englisch: Invoice, Quote, Credit Note, Invoice No., Date, Due Date, Description, Quantity, Unit Price, Total, Page X of Y, DRAFT, außerdem das Leistungsangebot und die Fußzeilen.
  - Beträge erscheinen englisch formatiert (€1,190.00), Datumsangaben als 13/11/2026.
  - Ohne eigenen Text nutzt ein englisches Dokument englische Standardtexte in der Ich-Form; auch der E-Mail-Kopiertext ist dann englisch.
- **EU Reverse Charge:**
  - Im Editor wählst du die Steuerart, beim Kunden gibt es die Option „EU Reverse Charge“. Damit erhalten alle Positionen 0 % und die Steuerkategorie AE, und auf dem Dokument steht der Pflichthinweis:
    - deutsch: „Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge gemäß § 13b UStG).“
    - englisch: „Reverse Charge – VAT payable by the recipient (Art. 196 Council Directive 2006/112/EC).“
  - Die USt-IdNr. des Kunden steht in den Angaben, die eigene in der Fußzeile (§ 14a UStG).
  - **XRechnung:** Steuerkategorie `AE`, Befreiungscode `VATEX-EU-AE`, der Hinweis in der Dokumentsprache sowie die USt-IdNrn. von Verkäufer (BT-31) und Käufer (BT-48).
- **Auch für Kleinunternehmer:** Reverse-Charge-Positionen bleiben `AE` statt § 19. Der § 19-Hinweis erscheint nur noch für die übrigen Positionen.

**Geändert**
- Festschreiben mit Reverse Charge verlangt beide USt-IdNrn., ab jetzt auch für Kleinunternehmer. Der XRechnung-Check meldet eine fehlende eigene USt-IdNr. (BR-AE-02).
- Ein Kunde mit Reverse Charge braucht eine gültige USt-IdNr. und einen Sitz im Ausland.
- Wiederkehrende Rechnungen und der YAML-Import übernehmen die Sprache des Kunden. Umwandlung und Storno behalten die Sprache des Ausgangsdokuments.

**Hinweise**
- Die Migration ergänzt `Customer.language`, `Customer.reverseCharge` und `Document.language`. Die Sprache gehört zum festgeschriebenen Inhalt und ist per GoBD-Trigger gesperrt.
- Mahnungen bleiben vorerst deutsch.
- Für Reverse Charge brauchst du eine eigene USt-IdNr. Kleinunternehmer beantragen sie beim Bundeszentralamt für Steuern. Bitte die steuerliche Einordnung im Einzelfall mit der Steuerberatung klären.

---

## 0.28.0 – 13.11.2026 · Kundentexte in der Ich-Form

**Geändert**
- **Vorlagen-Standardtexte** in der Ich-Form:
  - „gerne unterbreite ich Ihnen folgendes Angebot:“
  - „Ich freue mich auf Ihre Rückmeldung und die Zusammenarbeit.“
  - „vielen Dank für Ihren Auftrag. Hiermit berechne ich Ihnen folgende Leistungen:“
- **E-Mail-Texte zum Kopieren:** „anbei sende ich Ihnen meine Rechnung …“ bzw. „… mein Angebot …“ und „… die Stornorechnung zu meiner Rechnung …“. Darunter steht „Bei Fragen stehe ich Ihnen gerne zur Verfügung.“, beim Angebot zusätzlich „Ich freue mich auf Ihre Rückmeldung.“
- **Mahnungen**, alle drei Stufen, in PDF und E-Mail:
  - „meine Rechnung …“, „ich konnte bisher keinen Zahlungseingang feststellen“, „Ich fordere Sie hiermit letztmalig auf …“.
  - Zahlungserinnerung und 1. Mahnung bieten an, bei Fragen zur Verfügung zu stehen.
- **Stornorechnung:** „hiermit storniere ich meine Rechnung …“.
- **Hinweise in der App** sprechen nicht mehr als „wir“, sondern neutral oder direkt an dich („Die Kundennummer wird automatisch vergeben.“, „Du bekommst Vorschläge …“).
- **DESIGN_PRINCIPLES §6:** Kundentexte per Sie in der Ich-Form, die App per Du ohne „wir“.

**Hinweise**
- Die Migration ersetzt in bestehenden Vorlagen nur die bisherigen Standardtexte. Selbst formulierte Texte bleiben, festgeschriebene Dokumente sind unverändert (GoBD).
- Ein Test prüft, dass in Vorlagen-, E-Mail- und Mahntexten kein „wir“, „uns“ oder „unser“ mehr vorkommt.

---

## 0.27.0 – 13.11.2026 · Drei neue Layouts und kompakte Vorlagen-Auswahl

**Neu**
- **Modern Horizon:**
  - Logo oben rechts, darüber der Anschrift eine einzeilige graue Absenderzeile.
  - Rechts daneben ein **SEPA-GiroCode** (EPC-QR) für Rechnungen, abschaltbar unter *Layout*.
  - Metadaten-Leiste zwischen zwei feinen Linien: Datum, Ansprechpartner, Referenz/Leitweg-ID, Lieferdatum, Kundennummer.
  - Tabellenkopf in Versalien, Positionstitel fett, zentrierte Fußzeile mit der Seitenzahl darüber.
- **Color Header:**
  - Vollflächiger Farbkopf mit Logo-Kachel (ohne Logo: Monogramm) und weißer Absenderzeile.
  - Angaben rechts neben der Anschrift, Linien in der Primärfarbe.
  - Fußzeile in zwei Spalten: links der Schlusstext, rechts Bankverbindung und Steuerdaten.
- **Accent Banner:**
  - Logo und Firmenname oben links, Steuerdaten oben rechts, „Empfänger“-Block.
  - Abgerundetes Titel-Banner in der Primärfarbe, farbige Tabellen- und Summenbeschriftung.
  - Zentrierte Fußzeile mit Schlusstext, Bankverbindung und Steuerdaten.
- **Kompakte Vorlagen-Auswahl im Layoutdesigner:**
  - Fünf Mini-Seiten (Wireframes) in der aktuellen Primärfarbe, drei je Zeile, Name in 11 px.
  - Die aktive Vorlage bekommt einen Ring und ein Häkchen; ein Tooltip beschreibt die Variante.
- **Vorlagen-Auswahl im Editor** mit Mini-Vorschau und Name der Design-Variante. „Neue Vorlage“ zeigt die Varianten ebenfalls als Mini-Seiten.

**Geändert**
- Die Design-Varianten setzen Seitenaufbau, Schrift, Tabellenabstände und Fußzeile. **Farben bleiben erhalten**: Deine Markenfarbe gilt in jeder Variante.
- „Studio Nordic“ heißt jetzt „Studio Clean“. Das Preset „Technical Mono“ entfällt; die Schrift Technical Mono bleibt wählbar und ist Teil von „Editorial Mono“.
- Bei Color Header und Accent Banner beginnt der Inhalt tiefer, wenn rechts viele Angaben stehen. Nichts überlappt mehr.

**Hinweise**
- Alle Layouts nutzen Primärfarbe, Schrift und Firmendaten der Vorlage und unterstützen den Kleinunternehmer-Modus: keine USt-Zeile, Hinweis nach § 19 UStG.
- Die Migration ergänzt `DocumentTemplate.layout` und `showGiroCode`. Bestehende Vorlagen bleiben „Studio Clean“ bzw. „Editorial Mono“.

---

## 0.26.0 – 13.11.2026 · Eine Schrift je Vorlage

**Geändert**
- Die Schriftmischung „Roboto + Mono“ ist entfernt; jede Vorlage hat genau eine Schrift. Überschriften, Beträge und Fußzeile nutzen dieselbe Schrift wie der Text.
- Das Preset **„Editorial Mono“** nutzt jetzt **Technical Mono** (JetBrains Mono), mit Tiefschwarz und der Editorial-Fußzeile.

**Hinweise**
- Vorlagen mit „Roboto + Mono“ stellt die Migration automatisch auf Technical Mono um.

---

## 0.25.1 – 13.11.2026 · Preset „Klar“ entfernt

**Geändert**
- Das Stil-Preset „Klar“ ist entfernt. Es wiederholte „Editorial Mono“ ohne dessen Fußzeile. Die Schrift „Roboto + Mono“ bleibt wählbar.

**Hinweise**
- Vorlagen, die mit „Klar“ gestaltet wurden, bleiben unverändert; ihre Einstellungen sind in der Vorlage gespeichert.

---

## 0.25.0 – 13.11.2026 · Fußzeile „Editorial Mono“

**Neu**
- **Fußzeilen-Stil „Editorial Mono“** für Angebote, Rechnungen und Mahnungen, in der Live-Vorschau und im PDF:
  - Ein kurzer, kräftiger Akzentbalken oben links.
  - Darunter ein Raster aus drei Spalten in Mono-Schrift. In Schwarz Name und Telefon (`T …`), Straße und E-Mail (`M …`), PLZ und Ort.
  - Darunter in Grau Finanzamt, Steuernummer und USt-IdNr., dann Bank und BIC, dann IBAN.
  - Die Seitenzahl steht rechts auf Höhe des Balkens.
- **Preset „Editorial Mono“** im Layoutdesigner: Roboto + Roboto Mono, Tiefschwarz, Editorial-Fußzeile mit einem Klick.
- **Auswahl im Layoutdesigner** unter *Fußzeile → Stil*: „Spalten“ (bisher) oder „Editorial Mono“. Auch als Freitext möglich: Zeile 1–2 dunkel, ab Zeile 3 grau.
- **Finanzamt** als neues Feld unter *Einstellungen → Steuern*, in der Fußzeile als „FA Musterstadt“.

**Hinweise**
- Alle Angaben kommen aus den Firmendaten. Leere Felder, etwa eine fehlende IBAN, entfallen ohne Lücke, und der Platz für den Inhalt passt sich an.
- Die Migration ergänzt nur zwei Spalten (`DocumentTemplate.footerStyle`, `CompanySettings.taxOffice`). Bestehende Vorlagen behalten ihre Fußzeile.

---

## 0.24.0 – 13.11.2026 · Leistungsangebot im Format aus dem Claude-Chat

**Neu**
- **Leistungsangebot für mehrteilige Angebote**, aufgebaut wie die Angebote aus dem Chat (PDF und Live-Vorschau):
  - Seite 1: Übersicht der Teile mit Kurzbeschreibung, Zeitraum, Betrag und „zzgl. Richtwert“.
  - Jeder Teil auf eigener Seite. Abschnittsköpfe mit Art, Satz und Zeitraum („Stundenkontingent · 80 €/h · Okt. 2026 bis Jan. 2027“).
  - Positionen mit Menge („6 h“, „5 bis 7 h“), Tagessätze als Datum | Leistung | Betrag.
  - Abschnittsfuß („35 h à 80 €“, „Pauschale (ca. 9 h)“, „Richtwert 11 bis 17 h à 100 €“), „Ergebnis:“ und graue Hinweise mit Fettdruck.
  - Danach Kostenübersicht (Position | Rechnung | Betrag, zusätzlich die Richtwerte), „Anmerkungen zum Angebot“ mit Zwischentiteln und „Nicht enthalten“.
- **Schrift „Roboto + Mono“** und Stil-Preset **„Klar“**: Text in Roboto, Überschriften und Beträge in Roboto Mono, schwarz-weiß.
- **YAML-Import versteht das Chat-Format vollständig:**
  - `absender` (nur als Hinweis), `kunde.adresse` als Liste.
  - `kurz`/`zeitraum` je Teil, `art: stunden | tage | pauschale | richtwert`.
  - Positions-Arrays als zusammenhängender Text.
  - `konditionen.standard` mit Textbausteinen (zahlung, ust_kleinunternehmer, vertrag, datenschutz) und Markdown-Fettdruck.
- **Teilrechnung:** Pauschal-Abschnitte (z. B. B1, C1) werden eine Position „B1 Klärung und Konzept – Pauschale“ mit den Leistungen als Aufzählung. Abschnitte nach Aufwand (A1) bleiben einzelne Stunden.
- Grußformel passend zur Anrede: „Viele Grüße“ bei „Lieber …“, sonst „Mit freundlichen Grüßen“.

**Behoben**
- Die Seitenzahl „Seite x von y“ fehlte im PDF auf vielen Seiten, das betraf auch normale Rechnungen.
- `art: pauschale` ohne Betrag ergab 0,00 €. Jetzt gilt Stunden × Satz.
- Der Import-Dialog lässt sich bei langem YAML scrollen; „Angebotsentwurf anlegen“ war sonst nicht erreichbar.

**Hinweise**
- Hinterlege die Sätze unter *Einstellungen → Standards → Sätze für Angebote aus YAML* (laut deinem Angebot: Event 80 €, Beratung 100 €, Tagessatz 800 €). Die Import-Prüfung zeigt, welche Sätze sie verwendet hat.
- Für das Aussehen wie im Chat wähle im Layoutdesigner das Preset „Klar“ oder die Schrift „Roboto + Mono“.

---

## 0.23.0 – 13.11.2026 · Mehrteilige Angebote aus YAML, fortlaufender Nummernzähler

**Neu**
- **Angebote aus YAML importieren** (`/angebote/neu` → „Aus YAML importieren“): YAML aus dem Chat einfügen oder als `.yaml`-Datei wählen, prüfen, Entwurf anlegen. Der Kunde wird über Kürzel oder Namen gefunden oder neu angelegt. Übernommen werden Betreff, Anrede, Einleitung, Teile und Abschnitte (Kennung, Titel, Zeitraum, Beschreibung, Ergebnis, Hinweise, Abrechnung), Positionen als Array oder Tages-Objekt, Kostenhinweise, individuelle Konditionen und „nicht enthalten“. Format: [`docs/angebot-yaml.md`](./docs/angebot-yaml.md).
- **Mehrteilige Angebote:** Gliederung in Teile (A, B, C) und Abschnitte (A1, A2 …) im Editor, in der Live-Vorschau, im Layoutdesigner (Ansicht „Mehrteilig“) und im PDF – mit Abschnittssummen, Ergebnis-Box, Hinweisen, Abrechnungsinfo und Positionsnummern wie „A1.2“.
- **Richtwerte:** unverbindliche Positionen und Mengenspannen („5–7 Std.“) erscheinen mit Spanne im PDF, zählen aber nicht zur Angebotssumme. Die Summe der Richtwerte steht separat unter der Angebotssumme.
- **Teilrechnungen:** „In Rechnung umwandeln“ fragt bei mehrteiligen Angeboten, welche Abschnitte abgerechnet werden (z. B. nur B1 und C1 im Dezember). Bereits abgerechnete Abschnitte sind markiert.
- **Sätze für den YAML-Import** unter *Einstellungen → Standards*: `stundensatz_event`, `stundensatz_beratung`, `tagessatz`.
- **Schrift „Roboto Mono“** im Layoutdesigner und im PDF.

**Geändert**
- **Nummern zählen global fortlaufend je Dokumentart:** `EM-R-20261113-0001`, `EM-R-20261114-0002`, `EM-R-20261120-0003` – der Zähler beginnt nicht mehr jeden Tag neu. Rechnungen, Angebote und Stornos haben je einen eigenen Zähler.

**Hinweise**
- Beim ersten Festschreiben nach dem Update übernimmt der Zähler den Stand aus den bereits vergebenen Nummern im aktuellen Format (Anzahl bzw. höchster Zähler). So kann keine Nummer doppelt entstehen.
- Die Migration ergänzt nur Spalten. Die Gliederung festgeschriebener Dokumente ist wie alle übrigen Inhalte per GoBD-Trigger gesperrt.
- Rechnungen enthalten nie Richtwerte. Bei der Umwandlung werden sie mit der unteren Menge übernommen; die tatsächliche Menge trägst du im Entwurf ein.

---

## 0.22.0 – 13.11.2026 · Versionsanzeige

**Neu**
- **Version in der App:** unten in der Sidebar („Version 0.22.0“, Klick führt zu *Einstellungen → Datensicherung & System*). Dort stehen Version, Build (Commit) und Erstellungszeit. So siehst du nach einem Deployment sofort, welcher Stand live läuft.
- `npm run deploy:fly` meldet am Ende Version und Build und weist auf nicht committete Änderungen hin. Hängt der Build bei Fly.io, hilft `npm run deploy:fly -- --recreate-builder` (frischer Build-Server); die laufende Version bleibt bei einem Fehlschlag unverändert.

**Geändert**
- Firmenkürzel für Nummern: 2–3 statt 2–5 Großbuchstaben.

**Hinweise**
- Die Versionsnummer steht in `package.json`; ein Test stellt sicher, dass sie zum neuesten Eintrag hier im CHANGELOG passt.

---

## 0.21.0 – 12.11.2026 · Neues Nummernformat mit Firmenkürzel

**Neu**
- **Nummern mit eigenem Firmenkürzel:** Rechnungen `ABC-R-20261112-0001`, Angebote `ABC-A-…`, Stornorechnungen `ABC-S-…` – Kürzel, Art, 8-stelliges Datum, 4-stelliger Zähler. Der Zähler beginnt je Art täglich bei 0001.
- **Einstellungen → Standards:** Firmenkürzel (2–3 Großbuchstaben, Vorschlag aus dem Firmennamen) mit Live-Vorschau der nächsten Nummern; Nummernvorlagen mit Platzhaltern (`{COMPANY}`, `{CUSTOMER}`, `YYYY`, `YY`, `MM`, `DD`, `{SEQ4}`), geprüft und untereinander eindeutig.
- Die nächste Nummer steht im Editor sofort fest – ein Kundenkürzel ist nicht mehr nötig.
- **⌘K-Suche** findet Nummern auch ohne Trennzeichen („abcr202611120001“, „ABC R 20261112“).

**Geändert**
- Präfixe und das Format-Feld („Jahr“ bzw. „Kundenkürzel + Datum“) sind durch die Vorlagen ersetzt. Bereits vergebene Nummern bleiben unverändert (GoBD); neue Dokumente bekommen das neue Format.

**Hinweise**
- Fehlt das Firmenkürzel, wird es beim ersten Festschreiben aus dem Firmennamen abgeleitet und gespeichert (bei dir: „DS“).
- Der Bankabgleich erkannte Nummern schon unabhängig von Trennzeichen; Tests für das neue Format sind ergänzt.

---

## 0.20.0 – 12.11.2026 · Betrieb auf Fly.io mit Sicherung aufs NAS

**Neu**
- **`npm run deploy:fly`:** Ersteinrichtung (App, 1-GB-Datenträger in Frankfurt, Passwort, Sitzungs- und Backup-Schlüssel als Fly-Secrets) und jedes weitere Update mit einem Befehl. Gebaut wird auf den Servern von Fly.io, lokal ist kein Docker nötig.
- **`fly.toml`** für unter 5 $/Monat: 512 MB RAM plus Auslagerungsspeicher, automatisches Anhalten im Leerlauf, Gesundheitsprüfung, HTTPS.
- **Schlankes Docker-Image:** nur Standalone-Server, Migrationen und Prisma-CLI (gemessener Spitzenverbrauch mit Texterkennung: rund 380 MB).
- **Backup-Schlüssel** (`BACKUP_TOKEN`): öffnet ausschließlich den Backup-Download, für den automatischen Abruf.
- **`scripts/nas-backup-pull.sh`** für die Synology (auch DSM 7.1): holt nachts das Backup von Fly.io und behält 30 Stände.

**Behoben**
- Im Produktions-Build fehlten die Worker von Tesseract (Texterkennung) und pdf.js (PDF-Textebene, ZUGFeRD). Mit `npm start`, auf dem Server und im Container scheiterte deshalb die Analyse von Fotos und PDF-Belegen. Beide sind jetzt fest im Build enthalten.

**Hinweise**
- Das Docker-Image ist weiterhin nicht lokal gebaut worden (kein Docker auf diesem Rechner). Getestet wurde die gleiche Ordnerstruktur ohne Container: Migration über die Runtime-Konfiguration, kompletter E2E-Durchlauf, alle fünf Belegarten, Speicherverbrauch, Backup-Abruf.
- `deploy:nas` bleibt für Server mit Node.js ≥ 20; die DS214play (32 Bit, DSM 7.1) kann die App nicht selbst betreiben.

---

## 0.19.0 – 12.11.2026 · Produktivstart auf dem Synology NAS

**Neu**
- **`npm run deploy:nas`** (`scripts/deploy-nas.sh`): baut, stellt ein Paket nur aus Produktions-Build, statischen Dateien, `public` und Migrationen zusammen, prüft es auf Daten und Geheimnisse, überträgt es per `scp` und richtet auf dem NAS alles ein: leere `storage`-Ordner, Prisma und better-sqlite3 für die NAS-Plattform, Sicherung, Migration, Start, Erreichbarkeitsprüfung. `start.sh`/`stop.sh` für Neustart und Autostart; die letzten 3 Versionen bleiben erhalten. Modi `--package` (nur Paket) und `--local` (Ablauf lokal testen).
- **Isolierte Tests:** Vitest nutzt `storage/db/test.db`, Playwright `storage/db/test-e2e.db`; frisch migriert, eigene Testdaten, danach gelöscht. Die echte Datenbank wird nie berührt (Sperre im Code).
- `output: "standalone"` für einen eigenständigen Server ohne vollständige `node_modules`.

**Behoben**
- Die Login-Seite wurde beim Bauen statisch vorgerendert: Ohne Passwort im Build zeigte sie dauerhaft „nicht eingerichtet“, auch wenn auf dem Server eines gesetzt war. Login-Seite und Abmelden-Knopf entscheiden jetzt zur Laufzeit.
- Der Build zog über die Start-Routine Dateien aus `storage/` (Belege, Archiv) und die lokale `.env` mit. Das Deploy-Paket filtert beides und bricht ab, falls doch etwas enthalten wäre.

**Hinweise**
- Der Ablauf ist vollständig mit `--local` getestet (Erstinstallation mit leerer Datenbank, Update mit Sicherung, kompletter E2E-Durchlauf gegen den ausgelieferten Server), aber noch nicht auf einem echten Synology NAS.
- Auf dem NAS braucht es SSH und Node.js ≥ 20 aus dem Paket-Zentrum sowie beim ersten Update Internet (Installation von Prisma und better-sqlite3).

---

## 0.18.0 – 12.11.2026 · Entwicklungs- und Update-Workflow

**Neu**
- **Zwei Branches:** `dev` zum Entwickeln und Testen, `main` für das Live-System. Die CI läuft jetzt auch bei jedem Push auf `dev`.
- **`scripts/safe-migrate.js`:** Vor jedem Produktionsstart wird die Datenbank gesichert (`storage/db/backups/auto-backup-JJJJ-MM-TT_HH-MM.db`, geprüft, die letzten 10 bleiben), erst danach laufen die Migrationen. Eingebunden in `npm start` und das neue `Dockerfile`; einzeln mit `npm run migrate`.
- **Dockerfile** für Docker, Fly.io und NAS: Daten im Volume `/app/storage`, Start ohne Root-Rechte.

**Hinweise**
- Das Docker-Image ist nicht gebaut und getestet worden, weil auf diesem Rechner kein Docker installiert ist.
- Die Auto-Backups liegen im selben Volume wie die Datenbank. Sie schützen vor fehlgeschlagenen Migrationen, nicht vor Datenverlust des Datenträgers – dafür gibt es das Backup-ZIP unter *Einstellungen → Datensicherung & System*.

---

## 0.17.0 – 12.11.2026 · Login, Datensicherung, automatisierte Tests

**Neu**
- **Anmeldung** unter `/login`: Einzelbenutzer mit Passwort-Hash (`ADMIN_PASSWORD`, erzeugt mit `npm run passwort`), verschlüsseltes HTTP-only-Sitzungscookie (jose), Schutz aller Seiten und `/api/*` über `src/proxy.ts`, Bremse gegen Durchprobieren, „Abmelden“ unten in der Sidebar.
- **Einstellungen → Datensicherung & System:** „Backup herunterladen“ als `buchhaltung-backup-JJJJ-MM-TT.zip` mit Datenbank, Uploads und GoBD-Archiv; Systemzustand von Datenbank, Speicherordnern, XRechnung-Erzeugung und Anmeldung.
- **Vitest** statt node:test (`npm test`), neue Tests für Nummernvergabe gegen eine echte Datenbank (inkl. Parallelität), EÜR/UStVA an einem durchgerechneten Quartal (Kleinunternehmer vs. Regelbesteuerung, Storno, Teilzahlungen) und XRechnung-Codes (S, E, 384).
- **Playwright-E2E** (`npm run test:e2e`) auf isolierter Datenbank: Login → Kunde → Angebot → Rechnung → XRechnung → Storno → EÜR → Backup.
- **GitHub Actions** (`.github/workflows/ci.yml`): Lint, Build und Tests bei jedem Push auf `main`.

**Geändert**
- Wird ein Angebot ohne Leistungsdatum in eine Rechnung umgewandelt, ist das Leistungsdatum jetzt mit heute vorbelegt (wie bei neuen Rechnungen). Vorher scheiterte das Festschreiben an der Pflichtangabe.

**Hinweise**
- Ohne `ADMIN_PASSWORD` bleibt die App lokal (`npm run dev`) offen; `next start` ist ohne Passwort gesperrt.
- Wiederherstellen ist bewusst kein Knopf: Server stoppen, ZIP entpacken, starten. Die Anleitung liegt im Backup.
- Die E2E-Tests laufen nicht in CI, nur lokal.

---

## 0.16.0 – 12.11.2026 · Design-System umbenannt

**Geändert**
- Das Stil-Preset für Rechnungen und Angebote heißt jetzt „Studio Nordic“. Verweise auf externe Vorbilder sind aus Code und Dokumentation entfernt.

---

## 0.15.0 – 12.11.2026 · Abos, Mahnwesen, Steuer-Paket

**Neu**
- **Wiederkehrende Rechnungen** unter *Rechnungen → Wiederkehrend* (`/rechnungen/abos`): im Rechnungs-Editor über `⋯ → Als wiederkehrende Rechnung speichern` anlegen; monatlich, quartalsweise oder jährlich, mit optionalem Enddatum und „automatisch festschreiben“.
- **Banner** auf Dashboard und Rechnungsliste: „3 fällige Abo-Rechnungen bereit zum Erstellen“. Ein Klick erzeugt je verpasstem Stichtag eine Rechnung mit heutigem Datum, passendem Leistungszeitraum und aktueller Kundenanschrift. Platzhalter `{monat}`, `{quartal}`, `{jahr}`, `{zeitraum}` in Betreff, Texten und Positionen.
- **Abo-Verwaltung:** Rhythmus, Stichtag, Ende, Automatik und Positionen (Bezeichnung, Menge, Preis) bearbeiten; pausieren, fortsetzen, löschen.
- **Mahnwesen in drei Stufen** an überfälligen Rechnungen: Zahlungserinnerung (kostenlos), 1. Mahnung, letzte Zahlungsaufforderung. Vorschau der Beträge vor dem Erstellen, PDF im Design der Rechnungsvorlage mit Bezug auf Rechnung und Teilzahlungen, revisionssicher archiviert, Mahnhistorie an der Rechnung, „Mahntext für Proton Mail kopieren“.
- **Einstellungen → Standards → Mahnwesen:** Gebühr 1. und 2. Mahnung, neue Frist in Tagen (Standard 5,00 € / 5,00 € / 7 Tage).
- **Komplettes Steuer-Paket (.zip)** unter *Berichte* für Monat, Quartal oder Jahr: `01_Einnahmen` (PDF + XRechnung), `02_Ausgaben` (Belege als `JJJJ-MM-TT_Lieferant_Brutto`), `03_Auswertung` (EÜR, Buchungsjournal mit SKR03-Konten, UStVA bei Regelbesteuerung, LIESMICH mit fehlenden Dateien).

**Hinweise**
- Kann ein Abo nicht automatisch festgeschrieben werden (z. B. fehlende Pflichtangabe), bleibt die Rechnung als Entwurf liegen und der Hinweis nennt den Grund. Der Stichtag rückt trotzdem weiter.
- Mahngebühren sind nur in Höhe tatsächlicher Kosten durchsetzbar. Verzugszinsen und die 40-€-Pauschale (§ 288 BGB) berechnet die App nicht. Gebühren erhöhen nicht den offenen Betrag der Rechnung.
- Im Steuer-Paket folgen die Ordner 01/02 dem Rechnungs- bzw. Belegdatum, die EÜR dem Zahlungsdatum. Belege ohne Datei stehen im Journal und in der LIESMICH, aber nicht im Ordner.
- Das Kommandozeilen-`unzip` von macOS zeigt Umlaute in Dateinamen falsch an; der Finder und andere Programme lesen sie korrekt.

---

## 0.14.0 – 12.11.2026 · E-Rechnungen: Eingang & Versand

**Neu**
- **E-Rechnungen als Belege:** Der Beleg-Upload nimmt XRechnung-XML (UBL und CII) und ZUGFeRD-/Factur-X-PDFs an und liest sie exakt aus, ohne OCR: Lieferant mit Anschrift, USt-IdNr. und IBAN, Rechnungsnummer, Rechnungs- und Fälligkeitsdatum, Netto, Umsatzsteuer je Satz und Brutto.
- **Badge „E-Rechnung (100 % verifiziert ausgelesen)“**, sobald alle Summen der XML aufgehen. Sonst gelb mit Hinweis.
- **Lesbare Rechnungsansicht** für XML-Belege mit Positionen, Lieferant und Zahlungsdaten, umschaltbar auf den XML-Quelltext. Bei ZUGFeRD zusätzlich das PDF.
- **Bankabgleich:** Die IBAN aus der E-Rechnung zählt bei der Zuordnung wie ein Namenstreffer.
- **Strukturprüfung der XRechnung** (EN 16931 / XRechnung 3.0) in der Rechnungsansicht: Pflichtfelder, IBAN-Prüfsumme, Leitweg-ID, Einheitencodes, Summen, § 19 UStG. Jede Meldung nennt Feld, BT-Nummer und Regel.
- **Versenden:** Dialog mit „Versand-Paket herunterladen (.zip)“ (PDF + XML, benannt nach der Rechnungsnummer), Empfänger, Betreff und einem fertigen E-Mail-Text zum Kopieren, gedacht für Proton Mail.
- Beispieldateien: `docs/beispielbelege/xrechnung-wolkenwerk.xml` und `zugferd-bueromarkt.pdf`.

**Geändert**
- In der Rechnungsansicht ersetzt „Versenden“ den PDF-Knopf. Das PDF allein gibt es im Dialog und im `…`-Menü.
- Der XRechnung-Download heißt jetzt `<Nummer>.xml` statt `<Nummer>_xrechnung.xml`.

**Hinweise**
- Die Strukturprüfung ersetzt nicht den offiziellen KoSIT-Validator (Schematron).
- Sie läuft nur für festgeschriebene Rechnungen; Entwürfe prüft weiterhin der Live-Check im Editor.
- Gutschriften (Typ 381) als Eingangsbeleg werden mit positiven Beträgen erfasst und in der Beschreibung als „Gutschrift“ markiert.
- Der Status ändert sich beim Herunterladen des Pakets nicht; „versendet“ gilt weiterhin ab dem Festschreiben.

---

## 0.13.0 – 12.11.2026 · Kleinunternehmer & Berichte

**Neu**
- **Steuerprofil** in *Einstellungen → Besteuerung*: Kleinunternehmer (§ 19 UStG) oder Regelbesteuerung mit Ist- oder Soll-Versteuerung und monatlicher oder vierteljährlicher Voranmeldung. Bei einer neuen Installation ist Kleinunternehmer vorausgewählt.
- **Berichte** unter `/berichte` mit Zeitraum-Auswahl (Monat, Quartal, Jahr) und Export als PDF und CSV.
- **Umsatzsteuer für Kleinunternehmer:** Karte „Keine regelmäßige Umsatzsteuer-Voranmeldung nötig“ mit Umsatzgrenzen-Monitor (25.000 € Vorjahr, 100.000 € laufendes Jahr, Warnung ab 80 %, Hinweis aufs Folgejahr).
- **Umsatzsteuer-Voranmeldung bei Regelbesteuerung:** ELSTER-Kennzahlen 81, 86, 66 und 83 mit Kopier-Knopf. Umsätze zu 0 % landen in Kz 48, 41, 43, 21, 60, 87 oder 45.
- **Einnahmenüberschussrechnung** nach Zufluss und Abfluss (§ 11 EStG): Einnahmen nach Zahlungseingang, Ausgaben nach Zahlungsdatum, gruppiert nach SKR03. Bewirtung zu 70 % abziehbar, Ergebniskarte mit Vorjahresvergleich.
- **Drill-down:** Jede Zeile, Kennzahl und jeder Grenzbalken öffnet eine Seitenleiste mit allen Einzelbelegen und Rechnungen.

**Geändert**
- XRechnung schreibt bei Kleinunternehmern als Befreiungsgrund „Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG“ (Kategorie `E`).
- Versteuerungsart und Voranmeldungszeitraum sind aus „Für die Steuerkanzlei“ in den neuen Abschnitt „Besteuerung“ gewandert. Dort stehen jetzt nur noch die DATEV-Nummern.

**Hinweise**
- Kz 66 rechnet nach Belegdatum, nicht nach Zahlung (§ 15 UStG). In der EÜR zählen Belege dagegen nach Zahlungsdatum.
- Ausgaben in der EÜR richten sich nach dem *aktuellen* Steuerprofil. Bei einem Wechsel mitten im Jahr stimmt die Zeit davor nicht ganz.
- Die EÜR ist vorläufig: Abschreibungen, Privatanteile, Einlagen und die an das Finanzamt gezahlte Umsatzsteuer fehlen. Ebenso fehlen Reverse-Charge-Bezüge (Kz 46/47, 84/85) und Korrekturen nach § 17 UStG.
- Belege ohne Zahlungsdatum zählen erst, wenn sie als bezahlt markiert sind. Die Seite zeigt sie gesondert an.

---

## 0.12.0 – 12.11.2026 · Mehrseitige Vorschau

**Behoben**
- Rechnungen und Angebote mit vielen Positionen wurden in der Vorschau abgeschnitten („Inhalt läuft auf Seite 2 über“). Die Vorschau verteilt den Inhalt jetzt auf so viele DIN-A4-Blätter wie nötig. Briefkopf steht nur auf Seite 1, Tabellenkopf, Fußzeile und „Seite x von y“ auf jeder Seite, nichts liegt unter Kopf- oder Fußbereich.
- Im PDF erschien der Tabellenkopf auch auf einer Seite ohne Positionen (nur Summe und Schlusstext). Er erscheint jetzt nur noch, solange die Tabelle läuft.

**Hinweise**
- Vorschau und PDF brechen nicht immer an exakt derselben Stelle um. Maßgeblich ist das PDF.

---

## 0.11.0 – 12.11.2026 · Validierung nach § 14 UStG

**Neu**
- **Pflichtangaben beim Festschreiben von Rechnungen** (§ 14 Abs. 4 UStG): Anschrift und Steuernummer oder USt-IdNr. des Ausstellers (auch für Kleinunternehmer), Empfängeranschrift, Leistungsdatum, Menge und Art jeder Position, Befreiungsgrund bei steuerfreien Positionen, USt-IdNrn. bei Reverse Charge und innergemeinschaftlicher Lieferung (§ 14a), Betrag über 0 €.
- **Kleinbetragsrechnung bis 250 € brutto** (§ 33 UStDV) mit den gesetzlichen Erleichterungen.
- **Markierung im Editor:** Fehlende Angaben stehen am betroffenen Feld, der Hinweis nennt die Rechtsgrundlage.
- **Entwürfe:** Widersprüchliche Angaben werden beim Speichern abgelehnt, z. B. Fälligkeit vor Rechnungsdatum, Rabatt über 100 % oder Steuerkategorie passt nicht zum Satz.
- **Kunden:** Anschrift vollständig oder leer, deutsche PLZ mit 5 Ziffern, Telefonformat, Leitweg-ID mit Prüfziffer (nur für deutsche Kunden).

**Behoben**
- Datenbankfehler wie eine verschobene SQLite-Datei führten zum Absturz der Seite. Jetzt gibt es eine verständliche Meldung.

**Hinweise**
- Ob eine USt-IdNr. tatsächlich vergeben ist, prüft nur das BZSt bzw. VIES, die App prüft das Format.

---

## 0.10.0 – 12.11.2026 · Datenablage in `storage/` & GitHub

**Neu**
- Alle Laufzeitdaten liegen in `storage/`: Datenbank (`storage/db/database.db`), Belege und Logos (`storage/uploads/…`), GoBD-Archiv (`storage/archive/`), Cache (`storage/cache/`). Versioniert ist nur die Ordnerstruktur über `.gitkeep`.
- `ensureStorage()` legt fehlende Ordner beim Serverstart, vor der ersten Datenbankverbindung und in `npm run setup` an.
- `npm run setup` macht einen frischen Klon mit einem Befehl betriebsbereit, eine `.env` ist nicht nötig.
- `/api/files/[...path]` liefert Logos und Belege aus, sonst nichts. Datenbank, Archiv und Cache sind darüber nicht erreichbar.
- Repository auf GitHub (privat).

**Geändert**
- Vorlagen-Logos liegen als Datei statt als Text in der Datenbank. Gleiche Logos teilen sich eine Datei.
- `DATABASE_URL` ist `file:./storage/db/database.db`, relativ zum Projektordner (Prisma 7).

---

## 0.9.0 – 12.11.2026 · Dokument-Stil im Layoutdesigner

**Neu**
- Stil-Presets „Studio Nordic (Luftig)“ und „Technical Mono (Präzise & minimalistisch)“ setzen Schrift, Farben und Tabellenabstände mit einem Klick.
- Schriftart *Technical Mono* (JetBrains Mono), auch im PDF eingebettet.
- Tabellenabstände „Luftig“ und „Kompakt“.
- „Neue Vorlage“ bietet beide Presets als Startpunkt an.

**Hinweise**
- Ein app-weiter Theme- und Dichte-Umschalter war kurz eingebaut und ist wieder entfernt worden. Die Oberfläche hat nur Hell und Dunkel, der Stil gilt allein für Dokumente.

---

## 0.8.0 – 12.11.2026 · Design-Überarbeitung

**Neu**
- [`DESIGN_PRINCIPLES.md`](./DESIGN_PRINCIPLES.md) mit sieben verbindlichen Regeln und einer Checkliste. Die Oberfläche spricht per Du, Kundendokumente bleiben per Sie.
- Baustein `<Disclosure>` für eingeklappte Bereiche mit sprechender Zusammenfassung.

**Geändert**
- **Überall:** eine Hauptaktion pro Ansicht, Karten mit `p-6`, Abstände `gap-6`, tabellarische Ziffern, Klickziele mindestens 32 px, Skeletons in Form des Inhalts, freundliche Leerzustände.
- **Dashboard & Kopfzeile:** größere Kennzahlen, ruhige Kopfzeile (bleibt bei 390–1280 px einzeilig).
- **Zeiterfassung:** Schnellerfassung mit vier Feldern, Details eingeklappt, Filter in einem Knopf.
- **Kunden & Projekte:** Steuerfelder eingeklappt, Budgetbalken mit 80-%-Marke.
- **Rechnungen & Angebote:** Hauptaktion oben rechts, seltene Aktionen im `…`-Menü, Status direkt in der Liste änderbar, XRechnung-Check als Accordion.
- **Belege, Bankabgleich, Einstellungen:** Netto/Vorsteuer, Handelsregister, Nummernkreise und DATEV eingeklappt.

**Behoben**
- Die Tätigkeitsspalte der Zeiterfassung war bei 1024 px auf 0 px gequetscht.

---

## 0.7.0 – 11.11.2026 · Globale Suche

**Neu**
- Befehlspalette mit ⌘K bzw. Strg+K: sucht Rechnungen, Angebote, Kunden, Projekte, Belege und Beträge. Schnellaktionen (u. a. Stoppuhr starten), Direktlinks auf Kunden und Projekte.

**Behoben**
- Absturz beim Klick auf die Suche in der Kopfzeile.

**Hinweise**
- Groß-/Kleinschreibung wird bei Umlauten unterschieden (SQLite). Verwendungszwecke im Bankabgleich und Zeiteinträge werden nicht durchsucht.

---

## 0.6.0 – 11.11.2026 · Bankabgleich

**Neu**
- Import von CAMT.053 und CSV (Sparkasse, Volksbank/VR, N26, Kontist, Qonto, DKB) mit Duplikaterkennung.
- Zuordnung zu offenen Rechnungen und Belegen in Trefferstufen von 100 % bis 40 %, Sammelbestätigung für eindeutige Treffer, Teilzahlungen, Zuordnung aufheben, Ignorieren.
- Beispieldateien unter `docs/beispielumsaetze/`.

**Hinweise**
- Die CSV-Formate sind mit selbst erstellten Beispielen getestet, echte Exporte können abweichen.

---

## 0.5.0 – 11.11.2026 · GoBD, Zahlungen, Storno

**Neu**
- **Festschreibung:** Datenbank-Trigger sperren festgeschriebene Dokumente. PDF und XRechnung werden revisionssicher archiviert (SHA-256).
- **Stornorechnung** mit einem Klick (XRechnung Typ 384 mit Bezug aufs Original).
- **Zahlungen:** Teilzahlungen; Status (offen, teilbezahlt, bezahlt) ergibt sich allein aus den Zahlungen.
- **Steuerstatus-Snapshot** am Dokument: Kleinunternehmer ja/nein zum Zeitpunkt der Ausstellung.

**Hinweise**
- Rückerstattungen nach einem Storno werden nicht gebucht.
- Ältere Rechnungen werden beim ersten Abruf nachträglich archiviert.

---

## 0.4.0 – 11.11.2026 · Zeiterfassung & Projekte

**Neu**
- Globale Stoppuhr in der Kopfzeile, Zeiterfassung mit flexibler Dauer-Eingabe („2,5h“, „02:30“, „90m“).
- Projekte mit Budget in Stunden oder Euro, Leistungskatalog, Abrechnung offener Zeiten mit einem Klick.
- Rechnungsnummern wahlweise `RE-2026-0001` oder `RE-[KÜRZEL]-JJMMTT-XXX`.

---

## 0.3.0 – 11.11.2026 · Belege, OCR, DATEV

**Neu**
- Beleg-Upload mit Duplikaterkennung, Texterkennung (PDF-Text oder tesseract.js offline), Split-Screen-Erfassung, SKR03-Vorschlag.
- Echte Dashboard-Kennzahlen.
- DATEV-Export (EXTF 700, SKR03).

---

## 0.2.0 – 11.11.2026 · Angebote, Rechnungen, XRechnung

**Neu**
- Angebote und Rechnungen mit Entwurf → Festschreiben, lückenlose Nummernkreise, PDF nach DIN 5008.
- XRechnung 3.0 (UBL) mit Live-Check vor dem Export.
- Umwandlung Angebot → Rechnung.

---

## 0.1.0 – 11.11.2026 · Grundgerüst

**Neu**
- Next.js 16, Prisma 7 + SQLite, App-Shell mit Sidebar und Kopfzeile, Hell- und Dunkelmodus.
- Firmeneinstellungen, Kundenverwaltung.
- Layoutdesigner mit Live-DIN-A4-Vorschau.
