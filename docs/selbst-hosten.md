# quittiert selbst betreiben

Diese Anleitung ist für alle, die quittiert nutzen möchten, ohne selbst zu programmieren. Du brauchst etwa 15 Minuten.

Kein Rechner mit Docker zur Hand und keine Lust auf ein Terminal? Dann geht es auch ganz im Browser: [quittiert einrichten, ohne Technik](./einrichten-ohne-technik.md).

## Was du brauchst

- Einen Rechner, Server oder ein NAS, auf dem **Docker** läuft. Auf Mac und Windows ist das [Docker Desktop](https://www.docker.com/products/docker-desktop/), auf einem Synology-NAS der „Container Manager“ aus dem Paket-Zentrum.
- Die Datei [`docker-compose.yml`](../docker-compose.yml) aus diesem Repository.

Deine Daten bleiben auf diesem Gerät. quittiert schickt nichts an andere, außer einmal am Tag eine Frage an GitHub, ob es eine neue Version gibt (abschaltbar, siehe unten).

## 1. Starten

Lege die Datei `docker-compose.yml` in einen eigenen Ordner, öffne dort ein Terminal und starte:

```bash
docker compose up -d
```

Beim ersten Mal lädt Docker die App herunter, das dauert ein paar Minuten. Danach läuft quittiert im Hintergrund und startet nach einem Neustart des Geräts von selbst.

## 2. Einrichten

1. Öffne im Browser **http://localhost:3000** (auf einem NAS oder Server statt `localhost` dessen Adresse im Heimnetz, z. B. `http://192.168.178.20:3000`).
2. Die App fragt nach einem **Einrichtungs-Code**. Er steht im Protokoll:
   ```bash
   docker compose logs quittiert
   ```
   Dort steht eine Zeile wie „Einrichtungs-Code: K7QM-4XPA“. Der Code schützt eine neue Installation davor, dass jemand anderes sie zuerst einrichtet. Lieber einen eigenen Code? Dann in der `docker-compose.yml` bei `SETUP_CODE` einen mit mindestens 8 Buchstaben oder Ziffern eintragen und neu starten.
3. Lege ein **Passwort** fest (mindestens 12 Zeichen; ein Satz aus mehreren Wörtern ist leicht zu merken und sicher).
4. Danach führt ein Assistent in vier Schritten durch die Einrichtung: Firma, Steuern, Bankverbindung (überspringbar) und Arbeitsweise, die Bereiche wie Zeiterfassung, Projekte, Fahrten und Abos ein- oder ausblendet. Was offen bleibt (Layout, Sicherung), steht danach unter **Erste Schritte** in der Übersicht.

   Erst ausprobieren? Unter den ersten Schritten lädt **Mit Beispieldaten starten** eine ausgedachte Firma. Ein Hinweisband erinnert daran, und **Beispieldaten entfernen** macht die App wieder leer, damit du mit deinen eigenen Daten beginnst. Dein Passwort bleibt dabei erhalten.

## 3. Sichern

Alle Daten liegen im Docker-Volume `quittiert-daten`: die Datenbank, deine Belege und das Archiv der festgeschriebenen Rechnungen.

- **Von Hand:** *Einstellungen › Datensicherung & System › Backup herunterladen* erzeugt eine ZIP-Datei mit allem. Lege sie an einem zweiten Ort ab (USB-Stick, anderes Gerät, Cloud-Speicher deiner Wahl).
- **Automatisch** (für Fortgeschrittene): nächtlicher, verschlüsselter Abruf über GitHub oder auf ein NAS, siehe [`backup.md`](./backup.md).
- **Zurückspielen:** an derselben Stelle mit **Sicherung zurückspielen**, auf einem neuen Gerät schon auf der Seite „Einrichten“. Mehr dazu in [`backup.md`](./backup.md#wiederherstellen).
- quittiert erinnert dich im Dashboard, wenn die letzte Sicherung älter als drei Tage ist.

Rechnungen musst du 8 Jahre aufbewahren, Bücher und Jahresabschlüsse 10 Jahre. Eine Sicherung auf demselben Gerät reicht dafür nicht.

## 4. Aktualisieren

Gibt es eine neue Version, zeigt quittiert das unten in der Seitenleiste an. Aktualisieren im selben Ordner:

```bash
docker compose pull && docker compose up -d
```

Vor dem Start der neuen Version sichert die App ihre Datenbank selbst (die letzten 10 Stände bleiben im Volume) und spielt danach Änderungen an der Datenbank ein. Festgeschriebene Rechnungen ändern sich dabei nie.

## Gut zu wissen

- **Passwort vergessen?** Im Volume die Datei `config/zugang.json` löschen und die App neu starten. Dann fragt sie wieder nach dem Einrichtungs-Code (neuer Code im Protokoll), deine Daten bleiben erhalten:
  ```bash
  docker compose exec quittiert rm /app/storage/config/zugang.json && docker compose restart quittiert
  ```
- **Aus dem Internet erreichbar machen** nur hinter HTTPS (z. B. Reverse-Proxy des NAS, Caddy oder Traefik). Dann in der `docker-compose.yml` `SESSION_INSECURE` auf `0` setzen. Im Heimnetz ohne HTTPS bleibt es bei `1`.
- **Update-Prüfung abschalten:** `UPDATE_CHECK: off` in der `docker-compose.yml`.
- **Anderer Port:** In `ports` die linke Zahl ändern, z. B. `"8080:3000"`, dann ist die App unter Port 8080 erreichbar.
- **Ohne Docker** (Fly.io, eigener Linux-Server, Synology mit Node.js): siehe [`betrieb.md`](./betrieb.md).

quittiert ersetzt keine Steuerberatung. Die App ist nach den GoBD gebaut, aber nicht zertifiziert; die Verfahrensdokumentation für deinen Betrieb bleibt deine Aufgabe.
