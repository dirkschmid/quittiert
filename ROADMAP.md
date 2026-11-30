# Roadmap

Woran an quittiert gearbeitet wird und was danach kommen soll. Die Roadmap ist ein Plan, kein Versprechen: Reihenfolge und Umfang können sich ändern, vor allem durch Rückmeldungen. Was schon fertig ist, steht in [`FEATURES.md`](./FEATURES.md), was sich wann geändert hat im [`CHANGELOG.md`](./CHANGELOG.md). Ausarbeitungen zu den einzelnen Vorhaben stehen in [`docs/planung.md`](./docs/planung.md).

Wünsche und Fehler gern als [Issue](https://github.com/dirkschmid/quittiert/issues). Was mehrere Leute brauchen, rückt nach oben.

## Leitlinien

- **Für Selbstständige mit EÜR** in Deutschland, als Kleinunternehmer oder mit Umsatzsteuer. Nicht für Bilanzierung, Lohnabrechnung oder Teams.
- **Selbst betrieben:** Die Daten liegen bei dir, auf Rechner, Server oder NAS. Einen gehosteten Dienst für andere wird es nicht geben.
- **Einfacher Weg zuerst:** Die üblichen Fälle funktionieren ohne Einstellungen. Spezialfunktionen erscheinen erst, wenn man sie nutzt.
- **Nachvollziehbar statt automatisch:** Die App rechnet und schlägt vor, festgeschrieben und abgegeben wird von dir.

## In Arbeit

- **Sicherung ohne GitHub.** Seit 0.81 sichert die App nach eigenem Zeitplan verschlüsselt in einen Ordner, per SFTP, WebDAV oder in einen S3-Speicher. Als Letztes fehlt eine Meldung per E-Mail, wenn eine Sicherung ausbleibt. [Details](./docs/planung.md#backup-ohne-github-zeitplan-und-ziele-in-der-app)

## Als Nächstes

- **Ausprobieren ohne Installation.** Eine Online-Demo mit Beispieldaten, die sich jede Nacht zurücksetzt, und Demo-Daten für die eigene Installation, die sich mit einem Klick wieder entfernen lassen. [Details](./docs/planung.md#ausprobieren-ohne-installation)
- **Auswertungen nach Kunden und Projekten.** Umsatz je Kunde, Projekt und Angebot im gewählten Zeitraum, mit Vorjahr und Hinweis, wenn ein Kunde einen großen Teil ausmacht. [Details](./docs/planung.md#auswertungen-kunden-und-projekte)
- **Bankimport für jede Bank.** Unbekannte CSV-Formate selbst zuordnen und als Bankprofil merken, dazu weitere Banken fest eingebaut. [Details](./docs/planung.md#bankimport-spalten-selbst-zuordnen-und-weitere-banken)
- **Abschlagsrechnungen nach Zahlungsplan.** Im Angebot festlegen, wann welcher Anteil fällig wird, daraus Abschlags- und Schlussrechnung mit einem Klick. [Details](./docs/planung.md#abschlagsrechnungen-und-zahlungsplan-im-angebot)
- **Offene Posten zum Stichtag.** Offene Forderungen und unbezahlte Belege zu einem wählbaren Datum, etwa zum Jahreswechsel, als CSV. [Details](./docs/planung.md#offene-posten-zum-stichtag-csv)

## Später

- **Voranmeldung an ELSTER übergeben:** zuerst leichteres Übertragen der Kennziffern, danach eine Datei für Mein ELSTER. [Details](./docs/planung.md#voranmeldung-an-elster-übergeben)
- **Bankumsätze automatisch abrufen**, zuerst über die Schnittstelle einzelner Banken, FinTS nur bei großer Nachfrage. [Details](./docs/planung.md#bankumsätze-automatisch-abrufen)
- **Jahresabschluss als Ritual** wie der Monatsabschluss: alle Monate erledigt, Anlagen, Privatanteile und Einlagen, Steuer-Paket fürs Jahr.
- **Wiederkehrende Ausgaben** wie Miete, Hosting und Abos als Vorlage, die jeden Monat einen Beleg erwartet, danach eine **Liquiditätsvorschau**.
- **Effektiver Stundensatz** je Projekt: abgerechnete Beträge gegen erfasste Zeiten.
- **Berichte verfeinern:** Vorjahr je EÜR-Zeile, Monatsbalken im Dashboard bis zu den einzelnen Buchungen. [Details](./docs/planung.md#feinschliff-an-den-berichten)
- **Benachrichtigungen** zu überfälligen Rechnungen, Voranmeldung und auslaufenden Angeboten per E-Mail oder Push. [Details](./docs/planung.md#benachrichtigungen)
- **Belege per „Teilen“** vom iPhone oder Mac direkt in die App, Upload ganzer Ordner.
- **E-Mail-Versand aus der App** statt Paket und Text für das eigene Postfach.
- **AfA-Wahlrechte:** Sammelposten und degressive Abschreibung.
- **Umzug aus anderer Buchhaltungssoftware:** Rechnungen, Belege und Kontakte übernehmen, je Jahr mit Abgleich.
- **Vollständiger Export in offenem Format**, damit ein Wechsel jederzeit möglich ist.
- **Lesezugang für die Steuerberatung**, der nur lesen und exportieren kann. Braucht mehrere Benutzer und ist deshalb ein eigenes Vorhaben.

## Nicht geplant

- **Gehosteter Dienst:** quittiert bleibt Software zum selbst Betreiben.
- **Bilanzierung und Lohnabrechnung:** Dafür gibt es passendere Werkzeuge.
- **Direkte Übermittlung an ELSTER über ERiC:** Hersteller-Registrierung, native Bibliothek je Plattform und jährliche Pflicht-Updates stehen in keinem Verhältnis zu vier bis zwölf Meldungen im Jahr.

## Erledigt

| Version | Meilenstein |
|---|---|
| 0.81 | Sicherung ins Netz: SFTP, WebDAV, S3-Speicher |
| 0.80 | Sicherung nach Zeitplan in einen Ordner, verschlüsselt |
| 0.79 | Öffentliches Repository, erstes Release mit Docker-Image, Landingpage. Vorlagen-Farben überarbeitet |
| 0.78 | Englische Dokumente durchgehend, Leistungskatalog auf Englisch |
| 0.77 | Dauerfristverlängerung, Zahlungen ans Finanzamt vollständig |
| 0.75 | EÜR vollständig: Umsatzsteuer-Zahlungen und Erstattungen mit 10-Tage-Regel |
| 0.72 bis 0.73 | Anlagen und Abschreibungen, Aufbewahrungsfristen im Steuer-Paket |
| 0.70 bis 0.71 | KI-Assistenten per MCP anbinden, Konditionen als Liste, einfacher Weg für einfache Angebote |

Alles davor und jede Änderung im Einzelnen: [`CHANGELOG.md`](./CHANGELOG.md).
