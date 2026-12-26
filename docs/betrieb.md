# Betrieb

Wie quittiert auf einem Server, im Docker-Container, bei Fly.io oder auf einem NAS läuft, wie Updates und Sicherungen funktionieren und wo die Daten liegen. Der Schnellstart für den eigenen Rechner steht in der [README](../README.md), die Sicherung im Detail in [`backup.md`](./backup.md).

## Updates einspielen (Server, Docker, NAS)

`npm start` führt zuerst `scripts/safe-migrate.js` aus, dann `next start`:

1. Existiert `storage/db/database.db`, entsteht eine konsistente Kopie über die SQLite-Backup-API unter `storage/db/backups/auto-backup-JJJJ-MM-TT_HH-MM.db`. Die Kopie wird geprüft (`PRAGMA quick_check`); es bleiben die letzten 10 (`AUTO_BACKUP_KEEP`).
2. Erst danach `prisma migrate deploy`. Scheitert die Sicherung, wird nicht migriert und nicht gestartet.

Update auf einem Server: `git pull` (auf `main`), `npm ci`, `npm run build`, `npm start`. Nur sichern und migrieren, ohne zu starten: `npm run migrate`.

**Fly.io** (`npm run deploy:fly`, Region Frankfurt): Voraussetzung `brew install flyctl` und `fly auth login`. Beim ersten Aufruf fragt das Skript nach einem App-Namen, legt die App an (`https://<name>.fly.dev`), einen Datenträger `buchhaltung_daten` (1 GB) unter `/app/storage` und setzt die Secrets `ADMIN_PASSWORD` (aus einer Passwortabfrage), `SESSION_SECRET` und `BACKUP_TOKEN`; URL und Backup-Schlüssel landen in `.env.fly` (nicht im Git). Fly baut das Image auf den eigenen Servern (`--remote-only`, kein lokales Docker nötig) und startet genau einen Rechner (`--ha=false`, SQLite). `fly.toml` ist auf unter 5 $/Monat ausgelegt: `shared-cpu-1x` mit 512 MB RAM + 512 MB Auslagerungsspeicher, geteilte IPv4, automatisches Anhalten im Leerlauf. Das Image (`Dockerfile`) enthält nur den Standalone-Server, Migrationen und Prisma-CLI; Daten und `.env` sind über `.dockerignore` ausgeschlossen und werden im Build zusätzlich geprüft. Logs: `fly logs`; Konsole: `fly ssh console`. Der App-Name steht nicht im Repository, sondern in `.env.fly` (`FLY_APP`); für einzelne Befehle `export FLY_APP=<name>` oder `-a <name>`. Für das Ausrollen über GitHub zusätzlich `FLY_APP` anlegen (Settings, Secrets and variables, Actions; als Variable oder als Secret).

**Nächtliche Kopie über GitHub** (`.github/workflows/backup.yml`): holt die Sicherung, verschlüsselt sie und legt sie 30 Tage als Artefakt ab. Einrichtung, Entschlüsseln und Wiederherstellen: `docs/backup.md`. Die App warnt auf dem Dashboard, wenn die letzte Sicherung älter als 3 Tage ist.

**Optional: Sicherung aufs NAS** (`scripts/nas-backup-pull.sh`, läuft auch auf DSM 7.1): holt `/api/system/backup` mit `Authorization: Bearer <BACKUP_TOKEN>` und behält die letzten 30 Stände. Der Schlüssel öffnet ausschließlich diesen Endpunkt. Einrichtung siehe Kopf des Skripts (Ordner, `backup.conf`, Aufgabenplanung).

**Eigener Linux-Server mit Node.js ≥ 20** (`npm run deploy:nas`, gedacht für ein Synology NAS ab DSM 7.2 – nicht für 32-Bit-Modelle wie die DS214play, Ziel `/volume1/quittiert`): Voraussetzungen auf dem NAS sind SSH (Systemsteuerung → Terminal) und Node.js ≥ 20 aus dem Paket-Zentrum. Das Skript fragt beim ersten Mal NAS-IP und Benutzer ab (gespeichert in `.env.nas`, nicht im Git), baut lokal, stellt ein Paket nur aus `.next/standalone`, `.next/static`, `public` und `prisma` (Schema + Migrationen, keine Seeds) zusammen und **prüft vor dem Upload, dass weder `storage/` noch `.env` noch Datenbanken enthalten sind**. Auf dem NAS (`scripts/nas-remote.sh`): leere Ordner `storage/db`, `storage/uploads/receipts`, `storage/uploads/logos` anlegen, Prisma und better-sqlite3 für die Plattform des NAS installieren, alte Version stoppen, Datenbank sichern, `prisma migrate deploy` (beim ersten Mal entsteht eine leere Live-Datenbank), neue Version starten und prüfen. Die letzten 3 Versionen bleiben unter `releases/`.

Auf dem Server danach einmalig: Passwort-Hash (`npm run passwort`, lokal) als `ADMIN_PASSWORD` in `/volume1/quittiert/.env` eintragen und `./stop.sh && ./start.sh` ausführen. Autostart: Systemsteuerung → Aufgabenplanung → Ausgelöste Aufgabe → Hochfahren → `bash /volume1/quittiert/start.sh`. Den Ablauf ohne NAS testen: `npm run deploy:nas -- --local /tmp/nas-test`; nur das Paket bauen: `npm run deploy:nas -- --package`.

**Docker** (`Dockerfile`): Daten im Volume `/app/storage`, Anmeldung per Umgebungsvariable.

```bash
docker build -t quittiert .
docker run -d -p 3000:3000 -v quittiert-daten:/app/storage -e ADMIN_PASSWORD='scrypt:…' quittiert
```

Der Container setzt beim Start die Rechte des Volumes auf den Nutzer `node` und läuft danach ohne Root-Rechte. Jeder Neustart mit einem neuen Image sichert und migriert automatisch. Auf Fly.io das Volume unter `/app/storage` einhängen; ohne HTTPS-Proxy davor `SESSION_INSECURE=1` setzen.


- **Kalender-Abo:** `GET /api/kalender/<schlüssel>.ics` ist ohne Anmeldung erreichbar und prüft den geheimen Schlüssel aus `storage/config/kalender.json` selbst (falscher Schlüssel: 404). Neu erzeugen unter *Einstellungen › Kalender*.
- **KI-Zugang (MCP):** `POST /api/mcp` (Schlüssel als `Authorization: Bearer qk_…`) oder `/api/mcp/qk_…` (Schlüssel im Pfad, für Connectoren ohne eigenen Header) ist ohne Sitzung erreichbar; die Route prüft den Schlüssel selbst (falsch oder gesperrt: 401). Gespeichert ist nur der SHA-256-Hash in der Tabelle `AiAccess`. Zustandslos (Streamable HTTP), Werkzeuge in `src/features/ai-access/tools.ts`: lesen, `entwurf_pruefen`, `entwurf_anlegen`, kein Festschreiben oder Versenden. Zugänge anlegen und sperren unter *Einstellungen › KI-Assistenten*. claude.ai und die Claude-App erreichen die App nur, wenn sie aus dem Internet erreichbar ist (HTTPS).
- **Anmeldung:** Beim ersten Aufruf ohne Passwort führt die App zu `/einrichtung`: Einrichtungs-Code aus dem Server-Protokoll eingeben, Passwort festlegen. Statt des erzeugten Codes gilt `SETUP_CODE` aus der Umgebung, wenn er mindestens 8 Buchstaben oder Ziffern hat (Schreibweise egal); dann steht er nicht im Protokoll. Gedacht für Hosting-Anbieter, bei denen man Umgebungsvariablen leichter einträgt als Protokolle liest. Hash und Sitzungsschlüssel liegen dann in `storage/config/zugang.json` (nur für den App-Nutzer lesbar, nicht in der Datensicherung). Alternativ wie bisher `npm run passwort` und `ADMIN_PASSWORD=…` in der `.env`; das hat Vorrang. `src/proxy.ts` schützt alle Seiten und `/api/*` (Seiten → `/login`, API → 401). Die Sitzung ist ein verschlüsseltes JWT (jose, A256GCM) im HTTP-only-Cookie, 7 Tage gültig; ein neues Passwort meldet alle Sitzungen ab. Ohne `ADMIN_PASSWORD` ist die App in der Entwicklung offen und mit `next start` komplett gesperrt. Fehlversuche werden gebremst (5 pro Minute).
- **HTTPS:** Im Produktivbetrieb wird das Cookie nur über HTTPS gesendet (Reverse-Proxy davor). Ohne HTTPS im Heimnetz: `SESSION_INSECURE=1`.
- **Datensicherung:** *Einstellungen → Datensicherung & System* lädt `buchhaltung-backup-JJJJ-MM-TT.zip` (konsistente Datenbankkopie per `VACUUM INTO`, `storage/uploads/`, `storage/archive/`, Anleitung zum Wiederherstellen). Dieselbe Seite zeigt den Zustand von Datenbank, Speicherordnern, XRechnung-Erzeugung und Anmeldung.

## Datenablage (`storage/`)

Alle Laufzeitdaten liegen in einem Ordner. Er ist in `.gitignore` gesperrt, nur die leere Struktur (`.gitkeep`) ist versioniert. Fürs Backup genügt es, `storage/` zu kopieren, solange die App nicht läuft.

```
storage/db/database.db        SQLite-Datenbank (DATABASE_URL="file:./storage/db/database.db")
storage/uploads/receipts/     Original-Belege, JJJJ/MM/<uuid>.<ext>
storage/uploads/logos/        Logos der Dokumentvorlagen, <sha256>.png|jpg
storage/archive/              festgeschriebene Rechnungen als PDF/XML (GoBD), JJJJ/<nummer>.<ext>
storage/cache/                wiederherstellbar, z. B. OCR-Sprachpakete
storage/vorher/               Stände vor dem Zurückspielen einer Sicherung
```

- **Pfade relativ zum Projektordner:** Die Prisma-CLI löst `file:`-URLs hier relativ zu `prisma.config.ts` auf, die App relativ zum Arbeitsverzeichnis. Beides ist der Projektordner, deshalb `./storage/...` und nicht `../storage/...`.
- **Ordner fehlen?** `ensureStorage()` (`src/lib/server/ensure-storage.ts`) legt sie beim Serverstart (`src/instrumentation.ts`), vor der ersten Datenbankverbindung und in `npm run setup` an.
- **Auslieferung:** `/api/files/logos/<datei>` und `/api/files/receipts/<pfad>`. Die Route kennt nur diese zwei Bereiche und nur PNG, JPG, WebP und PDF; Datenbank, Archiv und Cache sind darüber nicht erreichbar. Belege laufen in der Oberfläche weiter über `/api/belege/[id]/datei`, weil die Route den Originalnamen aus der Datenbank mitliefert.
- **Woanders ablegen:** `STORAGE_DIR` verlegt alles (z. B. auf ein Volume), die Datenbank liegt dann unter `STORAGE_DIR/db/database.db`. `DATABASE_URL` legt nur die Datenbank woanders hin und zählt nur, wenn sie auf eine SQLite-Datei zeigt (`file:…`). Eine andere Adresse, etwa eine PostgreSQL-Datenbank, die ein Hosting-Anbieter von selbst einträgt, ignoriert quittiert mit einem Hinweis im Protokoll.
