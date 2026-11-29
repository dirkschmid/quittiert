# Roadmap

Was als Nächstes kommen soll, grob nach Reihenfolge. Was schon fertig ist, steht in [`FEATURES.md`](./FEATURES.md), was sich wann geändert hat im [`CHANGELOG.md`](./CHANGELOG.md). Die Liste ist ein Plan, kein Versprechen; Reihenfolge und Umfang können sich ändern.

## Als Nächstes: Veröffentlichung

Ziel: die App als Referenz zeigen und Selbstständige finden, die sie selbst betreiben. Modell: **Self-Hosting**, kein gehosteter Dienst für andere (keine Auftragsverarbeitung, keine Pflicht, fremde Buchhaltungsdaten jahrelang verfügbar zu halten). Unterstützung freiwillig, z. B. über GitHub Sponsors.

Bereits erledigt (Details im CHANGELOG): eigenständige Vorlagen und neutrale Demo-Daten, Lizenz AGPL-3.0, Self-Hosting mit Docker und Einrichtungs-Assistent, neuer Name „quittiert.“, Barrierefreiheit nach WCAG 2.2 AA in der CI, Kalender-Abo und Prüfsummen im Steuer-Paket.

Die EÜR ist vollständig, soweit die App das leistet (Anlagen und AfA seit 0.72 und 0.73, Aufbewahrungsfristen seit 0.73.2, Umsatzsteuer-Zahlungen seit 0.75). Offen bleiben Privatanteile und Geldeinlagen, die du oder deine Steuerberatung für die Anlage EÜR ergänzt.

1. **Marke absichern:** Recherche in DPMAregister und TMview von Hand (Klassen 9, 35, 36, 42), Domain (`quittiert.de` ist vergeben, aber ungenutzt; sonst `.app` oder `.io`), GitHub-Repository `quittiert`.
2. **Feinschliff vor dem Öffnen:**
   - **Positionierung, README und FAQ:** Entwurf steht im README (0.73.2: „Für wen“, „Von einem Agenten aufsetzen lassen“, „Häufige Fragen“). Gegengelesen und Landingpage angeglichen (0.76.1). Offen: Link für freiwillige Unterstützung ergänzen (erst mit GitHub Sponsors).
   - **Die App mit fremden Augen durchgehen:** Ist quittiert. zu sehr auf einen einzelnen Nutzer zugeschnitten? Maßstab sind drei Nutzerbilder: Projektgeschäft als Kleinunternehmer mit gegliederten Angeboten; regelbesteuerte Designerin mit 5 bis 10 Rechnungen im Monat und einfachen Angeboten; Entwickler mit Monats-Retainern und Stundenabrechnung. Regel für Spezialfunktionen: Der einfache Weg funktioniert ohne sie, sie erscheinen erst, wenn man sie nutzt.
     Erledigt in 0.70.1 bis 0.73.1: einfaches Angebot ohne „Nicht enthalten“ und Kostenhinweise, KI-Assistent statt Claude bzw. YAML, Konditionen als Liste, Textbausteine in Ich- oder Wir-Form, Voreinstellung „gegliedert beginnen“ und „Gliederung auflösen“, erste zehn Minuten mit frischer Installation (als Browser-Test), kleine Stoppuhr ohne Zeiteinträge.
3. **Öffnen:** neues öffentliches Repository mit bereinigtem Stand (ein Start-Commit, Autor mit noreply-Adresse), weil die Historie dieses Repositorys frühere persönliche Daten enthält. Secrets und Variable `FLY_APP` dort neu anlegen, altes Repository privat archivieren; Landingpage live (Impressum ausfüllen, öffentliches Repo für die Seite, GitHub Pages), Quickstart mit `git clone`, GitHub Sponsors. Danach die Barrierefreiheitsprüfung in der CI mit mehreren Workern versuchen (öffentliche Repositorys bekommen Maschinen mit 4 Kernen; mit 2 Kernen brachte das nur etwa 30 Sekunden, siehe geschlossenen PR #54), und zwar nur in der CI, weil lokal mit Chrome die Worker beim Beenden hängen.

## Erledigt: EÜR vollständig (0.75.0)

Umsatzsteuer-Zahlungen (Zeile 58) und Erstattungen (Zeile 18) mit 10-Tage-Regel sind umgesetzt, die Aufbewahrungsfristen im Steuer-Paket seit 0.73.2, Details im CHANGELOG. „Vorläufig“ nennt nur noch Privatanteile und Geldeinlagen.

## Geplant

### Backup ohne GitHub: Zeitplan und Ziele in der App

Die App sichert selbst, unabhängig von GitHub und von Fly.io: eigener Zeitplan, eigene Ziele, verschlüsselt wie bisher (AES-256, PBKDF2, `scripts/backup-crypt.sh`). Unter *Einstellungen › System › Backup*: Rhythmus (täglich, wöchentlich, monatlich), Aufbewahrung (wie viele Kopien), Ziele, „Jetzt sichern“ und „Verbindung testen“.

Warum: Artefakte in öffentlichen Repositorys kann jeder mit GitHub-Konto herunterladen, geplante Workflows schaltet GitHub dort nach 60 Tagen ohne Aktivität ab, und im kostenlosen Plan sind private Artefakte auf 500 MB begrenzt. Außerdem betreiben nicht alle auf Fly.io.

- **Auslöser:** Bei Docker und NAS ein interner Timer. Auf Fly.io hält die App im Leerlauf an; dort richtet `npm run deploy:fly` einen täglichen Fly-Zeitplan-Rechner ein, der die App aufweckt (zu prüfen: `fly machine run --schedule daily`). Beim Start holt die App Verpasstes nach.
- **Ziele in Stufen:** (1) **Zusätzlicher Ordner**, etwa eine eingebundene NAS-Freigabe: keine Einrichtung, nur ein Pfad. (2) **SFTP, WebDAV oder S3-kompatibel** (Hetzner Storage Box, Nextcloud, Backblaze B2, Cloudflare R2, MinIO). (3) Optional eine kleine **Notfallkopie per E-Mail** (nur Datenbank, nur wenn sie klein genug ist); als Hauptweg ungeeignet wegen Größenlimit, Zustellung und weil Buchhaltungsdaten im Postfach liegen.
- **Meldung bei Fehlern:** „Sicherung gelungen“ oder „seit 3 Tagen nicht gelungen“ per E-Mail über den eigenen SMTP-Zugang (Postfach des Nutzers, kein Fremddienst), zusätzlich wie heute der rote Hinweis im Dashboard. Auf Fly.io besser einen Relay-Dienst (Brevo gratis, 300 pro Tag), weil geteilte IPs bei SMTP oft abgewiesen werden. Ohne Beträge und Kundennamen in der Nachricht.
- **GitHub bleibt Zusatz** im privaten Betriebs-Repository. Selbsthoster legen ein privates Repository an, statt zu forken (gehört in `docs/backup.md`), dazu eine kurze Anleitung für den Abruf per Cron mit `scripts/backup-fetch.sh`.

Aufwand: Zeitplan und Ordner etwa 1 Tag, SFTP und S3 je 0,5 bis 1 Tag, Fehlermeldung per SMTP 0,5 Tag. *Prüfen:* Sicherung landet im Ziel, Wiederherstellung aus dem Ziel auf frischer Installation, Aufbewahrung löscht nur eigene Dateien, falsche Zugangsdaten melden sich im Dashboard, Zugangsdaten nicht im Klartext in der Datenbank, Test auf Fly mit angehaltener App.

### Später: weitere Benachrichtigungen

Überfällige Rechnungen, Voranmeldung, ablaufende Angebote als Push (ntfy) oder E-Mail. Nur angehen, wenn der Bedarf nach dem Backup-Teil real ist; das Kalender-Abo und das Dashboard decken vieles schon ab. Der Versandweg aus der Fehlermeldung (SMTP) wird dann mitgenutzt. Eine Idee dazu: ntfy mit QR-Code zum Abonnieren, ohne Konto.

### Auswertungen: Kunden und Projekte

Unter *Berichte* ein weiterer Reiter, ruhig und ohne neue Dashboard-Kacheln. Grundlage ist „in Rechnung gestellt (netto)“ aus festgeschriebenen Rechnungen (Stornos gegengerechnet, Entwürfe zählen nicht), klar getrennt von der EÜR, die nach Zahlungseingang rechnet.

- **Kunden-Rangliste:** Umsatz je Kunde im gewählten Zeitraum mit Anteil am Gesamtumsatz und Vorjahr, Drilldown auf die Rechnungen. Ein Satz, wenn ein Kunde einen großen Teil ausmacht („62 % des Umsatzes von einem Kunden“).
- **Nach Projekt bzw. Angebot:** Umsatz je Projekt und je Angebot (über die Verknüpfung „aus Angebot“), mit Angebotssumme daneben.
- **Auch für KI-Assistenten:** dieselben Zahlen als Lesewerkzeug im MCP-Zugang.

Keine Datenbankänderung nötig. Aufwand etwa 1 bis 1,5 Tage. *Prüfen:* Tests mit Storno, Teilrechnungen aus einem Angebot, Rechnung ohne Angebot, Zeitraum über den Jahreswechsel.

### Offene Posten zum Stichtag (CSV)

Offene Forderungen (mit Teilzahlungen) und unbezahlte Belege zu einem wählbaren Stichtag, zum Beispiel 31.12., als CSV unter *Berichte* zum Herunterladen. Aus den Zahlungsdaten rekonstruiert, ohne Datenbankänderung. Aufwand etwa ein halber bis ein Tag. *Prüfen:* Rechnung im Dezember gestellt und im Januar bezahlt erscheint zum 31.12. als offen, Teilzahlung mit Restbetrag.

### Feinschliff an den Berichten

- Vorjahr auch je EÜR-Zeile, nicht nur bei Gewinn und Summen.
- Monatsbalken im Dashboard anklickbar bis zu den einzelnen Zahlungen und Belegen, wie der Drilldown in der EÜR.

### Ausprobieren ohne Installation

- **Online-Demo** mit Beispieldaten (fiktive Firma, wie auf den Screenshots), die sich jede Nacht zurücksetzt. Das stärkste Argument, um es auszuprobieren.
- **In der eigenen Installation mit Demo-Daten starten** und sie später mit einem Klick wieder entfernen.

### Abschlagsrechnungen und Zahlungsplan im Angebot

Im Angebot festlegen, wann welcher Anteil fällig wird (z. B. 30 % bei Auftrag, 40 % nach Konzept, Rest bei Abnahme), daraus mit einem Klick die Abschlags- und die Schlussrechnung, die bereits gezahlte Abschläge abzieht. Passt zu den mehrteiligen Angeboten und zur Teilabrechnung.

### Bankimport: Spalten selbst zuordnen und weitere Banken

Heute erkennt der CSV-Import feste Spaltennamen (Sparkasse, Volksbank, N26, Kontist, Qonto, DKB) und bricht bei unbekannten Formaten mit „Spalten nicht erkannt“ ab.

- **Zweiter Schritt „Spalten zuordnen“:** Erkennt die App ein Format nicht sicher, zeigt sie die ersten Zeilen der Datei und lässt dich jeder benötigten Angabe eine Spalte zuweisen: Buchungsdatum, Betrag (oder getrennt Soll und Haben), Verwendungszweck, Name der Gegenseite, IBAN, optional Valutadatum und Saldo.
- **Format-Einstellungen in derselben Ansicht:** Trennzeichen, Dezimalzeichen, Datumsformat, Zeichensatz, Anzahl der Kopfzeilen; Vorschau der ersten Umsätze, bevor importiert wird.
- **Als Bankprofil merken:** Die Zuordnung wird unter einem Namen gespeichert und beim nächsten Import mit denselben Spalten automatisch verwendet. Profile lassen sich unter Einstellungen ansehen, umbenennen und löschen.
- **Auch für erkannte Banken:** „Zuordnung prüfen“ öffnet denselben Schritt, falls eine Bank ihr Format ändert.
- **Weitere Banken fest eingebaut:** z. B. ING, Commerzbank, Deutsche Bank, Postbank, comdirect, Fyrst, Holvi, Revolut Business, Wise und PayPal; je mit Beispieldatei in den Tests.
- Duplikaterkennung und automatische Zuordnung bleiben wie heute.

### Bankumsätze automatisch abrufen

- **Vivid Business API** (offene Beta, API-Schlüssel, letzte 90 Tage): einfach anzubinden, keine TAN. Laut Dokumentation fehlen bei Überweisungen aber Verwendungszweck sowie Name und IBAN des Gegenübers; Zahlungseingänge ließen sich dann nur über Betrag und Datum zuordnen. Erst mit echtem Schlüssel prüfen, welche Felder kommen; bis dahin bleibt der CSV-Export. Aufwand für den Einbau etwa ein Tag.
- **FinTS** für klassische Banken (Sparkassen, Volksbanken …): Produktregistrierung bei der Deutschen Kreditwirtschaft, TAN-Verfahren, Eigenheiten je Bank; etwa zwei bis vier Wochen. Nur, wenn sich viele Nutzer das wünschen.

### Voranmeldung an ELSTER übergeben

Heute: Kennziffern mit Kopier-Knopf, danach „Als abgegeben markieren“. Drei mögliche Wege, in dieser Reihenfolge:

1. **Abtippen leichter machen** (ein paar Stunden): Kennziffern in Reihenfolge und mit den Feldnamen des ELSTER-Formulars, Hinweis für einen KI-Assistenten im Browser, der die Felder ausfüllt, während du zuschaust, danach Abgleich mit der festgehaltenen Meldung.
2. **Datei für Mein ELSTER erzeugen** (etwa 2 bis 3 Tage, erst prüfen): die Voranmeldung als Datei, die du in Mein ELSTER einliest und dort mit deinem Zertifikat prüfst und abschickst. Vorher verlässlich klären, welches Format Mein ELSTER für die Voranmeldung annimmt.
3. **Nicht geplant: direkte Übermittlung über ERiC.** Braucht eine Hersteller-ID bei ELSTER, eine native Bibliothek je Plattform (Lizenz für ein öffentliches Projekt unklar), das Zertifikat des Nutzers in der App und jedes Jahr ein Pflicht-Update. Mehrere Wochen Aufwand plus dauerhafte Pflege, zu viel für vier bis zwölf Meldungen im Jahr.

## Später

- **Jahresabschluss als Ritual** (wie der Monatsabschluss): alle Monate abgeschlossen, Anlagen und AfA (siehe oben), Privatanteile und Einlagen in der EÜR, Rückerstattungen nach Storno, Steuer-Paket fürs Jahr.
- **Belege per „Teilen“** vom iPhone oder Mac direkt in „Zu prüfen“, Mehrfach-Upload eines ganzen Ordners.
- **Direkter E-Mail-Versand** aus der App (heute: Paket und Text für das eigene Postfach).
- **Umzug aus Lexware Office und sevDesk:** Rechnungen, Belege und Kontakte übernehmen, je Jahr mit Abgleich, ob alles da ist. Das wichtigste Argument für Wechsler, aber viel Arbeit je Anbieter.
- **Vollständiger Export in offenem Format** (JSON mit allen Dokumenten und Dateien), damit ein Umzug zu jeder anderen Software jederzeit möglich ist.
- **AfA-Wahlrechte:** Sammelposten (250 bis 1.000 €, 5 Jahre) und degressive AfA (nach aktuellem Stand für Anschaffungen von Mitte 2025 bis Ende 2027).
- **Effektiver Stundensatz:** abgerechnete Beträge gegen erfasste Zeiten je Projekt, damit sichtbar wird, wo Pauschalen sich lohnen und wo nicht.
- **Wiederkehrende Ausgaben** (Miete, Hosting, Abos) als Vorlage, die jeden Monat einen Beleg erwartet; erst danach eine **Liquiditätsvorschau**, weil sie ohne die festen Kosten zu optimistisch wäre.
- **Lesezugang für die Steuerberatung:** eigener Zugang, der nur lesen und exportieren kann. Erfordert mehr als einen Benutzer und ist deshalb ein eigenes Projekt.
