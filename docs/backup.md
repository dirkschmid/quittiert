# Datensicherung

Die App sichert Datenbank, Belege, Logos und das GoBD-Archiv in einer ZIP-Datei. Es gibt drei Ebenen:

1. **Auto-Backup vor jeder Migration** (die letzten 10) liegt auf dem Server-Volume. Es schützt vor einer misslungenen Migration, nicht vor einem Ausfall des Servers.
2. **Kopie vor jedem Ausrollen** über GitHub: Bevor die CI eine neue Version auf Fly.io bringt, holt sie eine frische Sicherung und legt sie verschlüsselt als Artefakt `vor-deploy-<commit>` ab, 30 Tage lang. Klappt das nicht, wird nicht ausgerollt.
3. **Nächtliche Kopie über GitHub** (dieses Dokument). Sie liegt außerhalb des Servers, verschlüsselt, 30 Tage lang.
4. **Download von Hand** unter Einstellungen, System, Backup herunterladen.

> **Nur in einem privaten Repository.** GitHub legt beide Kopien als Artefakt ab, und Artefakte eines öffentlichen Repositorys kann jeder angemeldete GitHub-Nutzer herunterladen. Deshalb laufen die Kopie vor dem Ausrollen und die nächtliche Kopie nur in einem privaten Repository. Wer quittiert selbst betreibt, nutzt dafür ein eigenes privates Repository (etwa einen privaten Klon) mit den Secrets unten.

Die App merkt sich, wann die Daten zuletzt abgeholt wurden (Ebene 2 oder 3). Ist das länger als 3 Tage her, steht auf dem Dashboard ein roter Hinweis.

## Einrichten (einmalig, 5 Minuten)

Im Repository unter **Settings, Secrets and variables, Actions, New repository secret** drei Secrets anlegen:

| Secret | Wert |
| --- | --- |
| `FLY_URL` | `https://<deine-app>.fly.dev` (die Adresse deiner App, ohne Schrägstrich am Ende) |
| `BACKUP_TOKEN` | der Backup-Schlüssel, steht in der Datei `.env.fly` auf deinem Rechner (`BACKUP_TOKEN=…`), alternativ `fly secrets list` zeigt nur den Namen, nicht den Wert |
| `BACKUP_PASSPHRASE` | ein langes Passwort, das du selbst wählst. **Lege es in deinem Passwortmanager ab.** Ohne dieses Passwort sind die Sicherungen unlesbar. |

Danach unter **Actions, Backup, Run workflow** einmal von Hand starten. Nach einer Minute steht bei „Nächtliche Sicherung“ ein grüner Haken, und unter Einstellungen, System erscheint der Zeitpunkt des Abrufs.

Fehlt ein Secret oder schlägt der Abruf fehl, wird der Job rot und GitHub schickt eine E-Mail. Zusätzlich warnt die App nach 3 Tagen ohne Sicherung.

## Sicherung herunterladen und entschlüsseln

1. Repository, **Actions, Backup**, einen Lauf öffnen, unten bei **Artifacts** `buchhaltung-backup` herunterladen und entpacken. Darin liegt `buchhaltung-backup-JJJJ-MM-TT.zip.enc`.
2. Im Terminal, im Projektordner:

   ```bash
   bash scripts/backup-crypt.sh decrypt buchhaltung-backup-2026-11-15.zip.enc sicherung.zip
   ```

   Das Passwort wird abgefragt. Heraus kommt `sicherung.zip` mit `storage/db/database.db`, `storage/uploads/` und `storage/archive/`.

## Wiederherstellen

1. App stoppen (lokal) oder per `fly ssh console` auf den Server (Fly).
2. Den Ordner `storage/` umbenennen (nicht löschen), das ZIP im Projektordner entpacken.
3. App neu starten. Beim Start läuft die Migration mit eigener Sicherung vorab.
4. Prüfen: Einstellungen, System zeigt „Alles bereit“, eine festgeschriebene Rechnung lässt sich als PDF öffnen (die Prüfsumme des Archivs stimmt).

Ein automatischer Test (`src/features/system/__tests__/backup.db.test.ts`) spielt bei jedem Lauf der Tests eine Sicherung in eine leere Umgebung zurück und prüft Datenbank, Dateien und Prüfsummen.

## Updates und Migrationen

Migrationen laufen immer automatisch, du musst nichts von Hand tun:

- **Fly.io:** Nach einem Merge auf `main` läuft die CI. Ist sie grün, holt sie die Sicherung vor dem Ausrollen (Ebene 2) und rollt aus. Beim Start sichert die App ihre Datenbank auf dem Volume (Ebene 1) und spielt erst danach die Migrationen ein (`scripts/safe-migrate.js`). Die Daten liegen auf dem Volume `buchhaltung_daten` und bleiben bei jedem Ausrollen erhalten; ersetzt wird nur das Programm.
- **Lokal:** `npm run dev` spielt fehlende Migrationen vorher ein, mit Sicherung in `storage/db/backups/`. Ist alles aktuell, passiert nichts. `npm start` migriert wie auf dem Server.

**Wenn eine Migration scheitert:** Die App startet nicht, die Datenbank bleibt, wie sie vor dem Update war (die Sicherung liegt zusätzlich in `storage/db/backups/`). Die letzte Version läuft wieder mit einem Revert auf `main` (die CI rollt sie aus) oder sofort mit `fly releases` und `fly deploy --image <vorheriges Image>`.

## Grenzen

- GitHub hebt Artefakte höchstens 30 Tage auf (so eingestellt). Für ältere Stände lade gelegentlich eine Sicherung herunter und lege sie ab.
- Artefakte zählen zum Speicherplatz deines GitHub-Kontos. Bei privaten Repositories im kostenlosen Tarif sind das 500 MB. Wächst die Sicherung über etwa 10 MB, die Retention im Workflow (`retention-days`) senken oder einen externen Speicher nutzen.
- Das Backup-Passwort darf nicht verloren gehen. GitHub kennt es nur als Secret und kann es nicht anzeigen.
