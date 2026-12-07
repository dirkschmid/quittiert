# Öffentliche Demo

Die öffentliche Demo von quittiert: https://quittiert-latest.onrender.com

Mit `DEMO=1` wird aus dem normalen Docker-Image eine Demo zum Ausprobieren: Beispieldaten der fiktiven Muster Digital GmbH, keine Anmeldung, jede Nacht frisch. Ein eigenes Image braucht es nicht (ab Version 0.83.0).

## Was der Demo-Modus macht

- **Beispieldaten beim Start:** Rechnungen, Angebote, Belege, Kunden und Zeiten, alles relativ zum heutigen Datum. Was vorher in der Datenbank stand, wird dabei gelöscht.
- **Zurücksetzen jede Nacht um 3 Uhr** (Berliner Zeit): alle Tabellen leeren, Uploads, Archiv und Einstellungsdateien löschen, Beispieldaten neu anlegen. Läuft die App bei einem Anbieter, der sie im Leerlauf anhält, setzt schon jeder Neustart zurück.
- **Ohne Anmeldung:** `/login` und `/einrichtung` führen zum Dashboard. Ein Hinweisband oben sagt, dass alle Besucher dieselbe Demo sehen, und verlinkt Beispielbelege, Beispiel-Kontoauszüge und den Quellcode.
- **Abgeschaltet:**
  - Sicherung nach Zeitplan, damit der Server keine Verbindungen zu fremden Zielen aufbaut
  - KI-Zugang (MCP), Anlegen von Schlüsseln und die Schnittstelle selbst
  - Hinweis auf neue Versionen
  - Einrichtungs-Code und Passwort
- **Erlaubt** bleibt alles andere, auch Belege hochladen mit Texterkennung, Bankimport, Festschreiben und das Herunterladen einer Sicherung.

**Nie mit echten Daten:** Der Demo-Modus leert die Datenbank im Speicherordner (oder die, auf die `DATABASE_URL` zeigt). Als Schutz startet er nur mit einer leeren Datenbank oder einer, die schon eine Demo war (Datei `DEMO` im Speicherordner). Findet er Daten ohne diese Datei, bricht der Start mit einer Meldung ab und löscht nichts. Trotzdem: den Schalter nur in einer eigenen, leeren Umgebung setzen.

## Lokal ausprobieren

```bash
docker run --rm -p 3000:3000 -e DEMO=1 ghcr.io/dirkschmid/quittiert:latest
```

Danach http://localhost:3000 öffnen. Ohne Volume ist nach dem Beenden alles weg, wie gewünscht.

## Im Netz betreiben

Die App braucht in der Demo rund 400 MB Arbeitsspeicher, auch mit Texterkennung; 512 MB reichen. Kein Datenträger anhängen: Die Demo soll beim Neustart frisch beginnen.

Die Angebote der Anbieter ändern sich häufig. Vor dem Einrichten auf deren Seite prüfen, was gerade gilt.

### Fly.io (empfohlen, ein paar Cent im Monat)

Die Maschine läuft nur, solange jemand die Demo benutzt, und hält danach an. Beim nächsten Aufruf startet sie in wenigen Sekunden mit frischen Beispieldaten. Kosten fallen fast nur für die Laufzeit an, bei gelegentlichen Besuchern meist unter 1 € im Monat.

```bash
fly apps create quittiert-demo
fly deploy -c fly.demo.toml -a quittiert-demo
```

Die Konfiguration steht in [`fly.demo.toml`](../fly.demo.toml): Image `ghcr.io/dirkschmid/quittiert:latest`, `DEMO=1`, 512 MB, Frankfurt, anhalten im Leerlauf. Die Demo ist danach unter `https://quittiert-demo.fly.dev` erreichbar.

### Render (kostenlos, aber langsamer Start)

1. Konto anlegen, **New**, **Web Service**, **Existing Image**.
2. Image: `ghcr.io/dirkschmid/quittiert:latest`.
3. Instance Type **Free**, Region Frankfurt.
4. Environment: `DEMO` = `1`.
5. Health Check Path: `/login`.

Render hält die App nach 15 Minuten ohne Besucher an. Das Aufwachen dauert etwa eine Minute, so lange sieht der erste Besucher eine Ladeseite von Render. Mit 0,1 CPU sind Seiten spürbar langsamer.

**Koyeb** bietet neuen Konten seit Februar 2026 keine kostenlose Instanz mehr an (Stand Dezember 2026).

### Neue Versionen

`latest` wird nicht von selbst neu geholt. Nach einem Release neu ausrollen: bei Fly `fly deploy -c fly.demo.toml -a quittiert-demo`, bei Render **Manual Deploy**.

## Nutzungsstatistik und Rückmeldung (optional)

Wer die Demo betreibt, sieht damit, was Besucher ausprobieren. Die Statistik ist nur in der Demo möglich, nie in normalen Installationen.

1. Bei [Umami Cloud](https://umami.is) ein Konto anlegen (kostenlos, 100.000 Ereignisse im Monat, Stand Dezember 2026) und eine Website eintragen, Adresse der Demo.
2. Die Website-ID (UUID) kopieren und beim Anbieter als Umgebungsvariable `DEMO_ANALYTICS_ID` eintragen, neu ausrollen.
3. Fertig. Das Hinweisband nennt die Statistik. Gezählt werden Seitenaufrufe (Pfad, Land, Gerät, Quelle) und die Klicks auf „Rückmeldung geben“, „Selbst installieren“, „Beispielbelege“ und „Beispiel-Kontoauszüge“. Keine Cookies, keine Inhalte, keine IP-Adressen im Klartext, „Do Not Track“ wird beachtet.

Eine eigene Umami-Instanz: zusätzlich `DEMO_ANALYTICS_SRC` auf deren Skript-Adresse (https) setzen.

Das Hinweisband verlinkt bei aktiver Statistik die Datenschutzerklärung („mehr dazu“), Standard ist die der quittiert-Website. Wer eine eigene Demo betreibt, setzt `DEMO_PRIVACY_URL` (https) auf die eigene Erklärung; darin gehört ein Absatz zur Demo-Statistik (Anbieter, Zweck, keine Cookies, Widerspruch über „Do Not Track“). Bei Umami Cloud beim Anlegen des Kontos die Datenregion Europa wählen.

**Ereignisse im Überblick** (Namen in Umami unter *Events*):

| Ereignis | Wann |
|---|---|
| `suche-geoeffnet` | Suche geöffnet (Knopf oder Strg/⌘ K) |
| `kuerzel-liste-geoeffnet` | Liste der Tastenkürzel geöffnet |
| `stoppuhr-gestartet` | Stoppuhr in der Kopfzeile gestartet |
| `beleg-hochgeladen` | Beleg hochgeladen und analysiert |
| `bankimport` | Kontoauszug importiert |
| `rechnung-festgeschrieben`, `angebot-festgeschrieben` | Dokument erfolgreich festgeschrieben |
| `angebot-zu-rechnung` | Angebot in Rechnung umgewandelt |
| `texte-sprache-en` | Auf die englische Fassung der Texte umgeschaltet |
| `ausstieg-link` | Link aus der Demo heraus angeklickt, mit `ziel` (nur der Host, etwa `github.com`); Links im Hinweisband zählen nur mit ihrem eigenen Ereignis |
| `demo-rueckmeldung`, `demo-selbst-installieren`, `demo-beispielbelege`, `demo-beispiel-kontoauszuege`, `demo-datenschutz` | Klicks im Hinweisband |

Weitere Auswertungen ohne eigene Ereignisse: **Journeys** zeigt Wege durch die Seiten und wo Besucher aufhören (Ausstiegsseite), **Funnels** machen aus Ereignissen einen Trichter, etwa Suche geöffnet, Beleg hochgeladen, Rechnung festgeschrieben. Ereignisse feuern bei Erfolg (nicht beim bloßen Klick) und enthalten nie Inhalte; neue Ereignisse stehen in `src/lib/demo-track.ts`.

„Rückmeldung geben“ öffnet das Formular `.github/ISSUE_TEMPLATE/demo-feedback.yml` als öffentliches GitHub-Issue. Besucher brauchen ein GitHub-Konto. Wer die Demo mit einer eigenen Fassung betreibt, ändert `NEXT_PUBLIC_SOURCE_URL`.

## Selbst bauen

Wer den Demo-Modus mit einer eigenen Fassung betreibt, setzt zusätzlich `NEXT_PUBLIC_SOURCE_URL` beim Build auf das eigene Repository. Der Link „Selbst installieren“ im Hinweisband und der Quellcode-Link (AGPL-3.0) zeigen dann dorthin.
