# Öffentliche Demo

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

**Nie mit echten Daten:** Der Demo-Modus leert die Datenbank, auf die `DATABASE_URL` zeigt. Als Schutz startet er nur mit einer leeren Datenbank oder einer, die schon eine Demo war (Datei `DEMO` im Speicherordner). Findet er Daten ohne diese Datei, bricht der Start mit einer Meldung ab und löscht nichts. Trotzdem: den Schalter nur in einer eigenen, leeren Umgebung setzen.

## Lokal ausprobieren

```bash
docker run --rm -p 3000:3000 -e DEMO=1 ghcr.io/dirkschmid/quittiert:latest
```

Danach http://localhost:3000 öffnen. Ohne Volume ist nach dem Beenden alles weg, wie gewünscht.

## Kostenlos im Netz betreiben

Die App braucht in der Demo rund 400 MB Arbeitsspeicher, auch mit Texterkennung. Die kostenlosen Angebote mit 512 MB reichen also. Mit 0,1 CPU sind Seiten aber spürbar langsamer als auf dem eigenen Rechner. Beide Anbieter halten die App im Leerlauf an, kein Volume anhängen.

Die Gratis-Angebote ändern sich häufig. Vor dem Einrichten auf der Seite des Anbieters prüfen, ob es sie noch gibt.

### Koyeb (wacht in Sekunden auf)

1. Konto anlegen, **Create Service**, **Web Service**, Quelle **Docker**.
2. Image: `ghcr.io/dirkschmid/quittiert:latest` (öffentlich, keine Zugangsdaten).
3. Instanz **Free**, Region Frankfurt.
4. Umgebungsvariable `DEMO` mit Wert `1`.
5. Port `3000` (HTTP), Health Check auf den Pfad `/login`.
6. Anlegen. Die Adresse steht danach in der Übersicht, etwa `https://quittiert-demo-….koyeb.app`.

Die Gratis-Instanz schläft nach einer Stunde ohne Besucher und ist beim nächsten Aufruf nach wenigen Sekunden wieder da.

### Render (Ausweichmöglichkeit)

1. Konto anlegen, **New**, **Web Service**, **Existing Image**.
2. Image: `ghcr.io/dirkschmid/quittiert:latest`.
3. Instance Type **Free**, Region Frankfurt.
4. Environment: `DEMO` = `1`.
5. Health Check Path: `/login`.

Render hält die App nach 15 Minuten ohne Besucher an. Das Aufwachen dauert etwa eine Minute, so lange sieht der erste Besucher eine Ladeseite von Render.

### Neue Versionen

Beide Anbieter holen `latest` nicht von selbst neu. Nach einem Release in der Oberfläche des Anbieters neu ausrollen (Koyeb: **Redeploy**, Render: **Manual Deploy**), oder statt `latest` eine feste Version wie `0.83.0` eintragen und sie beim Update ändern.

## Selbst bauen

Wer den Demo-Modus mit einer eigenen Fassung betreibt, setzt zusätzlich `NEXT_PUBLIC_SOURCE_URL` beim Build auf das eigene Repository. Der Link „Selbst installieren“ im Hinweisband und der Quellcode-Link (AGPL-3.0) zeigen dann dorthin.
