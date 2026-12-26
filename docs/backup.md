# Datensicherung

Die App sichert Datenbank, Belege, Logos und das GoBD-Archiv in einer ZIP-Datei. Die Sicherung ist zum **Wiederherstellen** gedacht und deshalb so aufgebaut wie der Speicher der App, nicht zum Durchsehen. Zum Aufbewahren und für die Steuerberatung gibt es das **Steuer-Paket** unter *Berichte*: Rechnungen, Stornos und E-Rechnungen getrennt, Belege je Monat, jede Datei mit Datum, Nummer, Partner und Betrag im Namen, dazu eine `Übersicht.csv`.

Es gibt diese Ebenen der Sicherung:

1. **Auto-Backup vor jeder Migration** (die letzten 10) liegt auf dem Server-Volume. Es schützt vor einer misslungenen Migration, nicht vor einem Ausfall des Servers.
2. **Sicherung nach Zeitplan**, eingestellt in der App (siehe unten): in einen Ordner, per SFTP, WebDAV oder in einen S3-Speicher.
3. **Kopie vor jedem Ausrollen** über GitHub: Bevor die CI eine neue Version auf Fly.io bringt, holt sie eine frische Sicherung und legt sie verschlüsselt als Artefakt `vor-deploy-<commit>` ab, 30 Tage lang. Klappt das nicht, wird nicht ausgerollt.
4. **Nächtliche Kopie über GitHub**. Sie liegt außerhalb des Servers, verschlüsselt, 30 Tage lang.
5. **Download von Hand** unter Einstellungen, System, Backup herunterladen.

> **Nur in einem privaten Repository.** GitHub legt beide Kopien als Artefakt ab, und Artefakte eines öffentlichen Repositorys kann jeder angemeldete GitHub-Nutzer herunterladen. Deshalb laufen die Kopie vor dem Ausrollen und die nächtliche Kopie nur in einem privaten Repository. Wer quittiert selbst betreibt, nutzt dafür ein eigenes privates Repository (etwa einen privaten Klon) mit den Secrets unten.

Die App merkt sich, wann die Daten zuletzt gesichert wurden (Ebene 2, 4 oder 5). Ist das länger als 3 Tage her, steht auf dem Dashboard ein roter Hinweis.

## Sicherung nach Zeitplan (in der App)

Unter **Einstellungen, System, Sicherung nach Zeitplan**:

- **Ziel**, „Verbindung prüfen“ testet Anmeldung und Schreibrecht und legt den Zielordner bei Bedarf an:
  - **Ordner auf dem Server:** ein vollständiger Pfad, am besten auf einem anderen Gerät, etwa eine eingebundene NAS-Freigabe. Die App warnt, wenn der Ordner auf demselben Datenträger wie die App-Daten liegt (das schützt nicht vor dessen Ausfall), und lehnt Ordner innerhalb der App-Daten ab.
  - **SFTP**, etwa eine Hetzner Storage Box (Port 23) oder ein NAS mit SSH: Server, Port, Benutzer, Passwort oder privater Schlüssel (OpenSSH, ohne Passphrase), Ordner. Beim ersten Speichern merkt sich die App den Schlüssel des Servers und prüft ihn bei jeder Verbindung; meldet sich ein anderer Server, bricht die Sicherung ab.
  - **WebDAV**, etwa Nextcloud (`https://…/remote.php/dav/files/<name>/quittiert`, am besten mit App-Passwort), ownCloud oder die Storage Box (`https://<benutzer>.your-storagebox.de/quittiert`).
  - **S3-Speicher**: Endpunkt (leer für AWS), Region, Bucket, Ordner im Bucket, Zugriffsschlüssel und geheimer Schlüssel. Für MinIO und manche NAS „Pfad-Adressierung“ einschalten. Der Schlüssel braucht Lese-, Schreib- und Löschrechte für den Bucket.
- **Rhythmus und Uhrzeit:** täglich, wöchentlich (montags) oder monatlich (am 1.), zu einer Stunde in deutscher Zeit. Lief der Server zu dieser Zeit nicht, holt die App die Sicherung beim nächsten Start nach. Schlägt sie fehl, versucht sie es nach einer Stunde erneut.
- **Sicherungen behalten:** so viele bleiben im Ziel, ältere löscht die App. Sie löscht nur Dateien namens `quittiert-backup-JJJJ-MM-TT_HHMM.zip` bzw. `.zip.enc`, andere Dateien bleiben.
- **Verschlüsseln:** im selben Format wie die GitHub-Sicherung (AES-256, PBKDF2), entschlüsseln mit `bash scripts/backup-crypt.sh decrypt <Datei>.zip.enc sicherung.zip` oder openssl. Passwort und Zugangsdaten des Ziels liegen nur auf dem Server in `storage/config/sicherung.json` (nur für die App lesbar), nicht in der Datenbank und nicht in der Sicherung selbst. **Lege es zusätzlich in deinem Passwortmanager ab.**
- **Jetzt sichern** sichert sofort mit den gespeicherten Einstellungen.

Jede Sicherung entsteht erst vollständig (und verschlüsselt) im Temp-Ordner des Servers und wird dann ins Ziel geladen; erst danach räumt die App auf. Ein Abbruch beim Hochladen hinterlässt im Ziel keine halbe Sicherung.

Unter **Docker** muss der Ordner als Volume eingebunden sein, sonst landet die Sicherung im Container. In der `docker-compose.yml` steht dafür eine auskommentierte Zeile, etwa `- /volume1/sicherungen/quittiert:/sicherungen`; in der App trägst du dann `/sicherungen` ein.

Auf **Fly.io** liegt jeder Ordner auf demselben Volume wie die Daten; nimm dort ein Ziel im Netz. Weil Fly die App im Leerlauf anhält, läuft die Sicherung, sobald die App wieder wach ist: Spätestens eine Minute nach dem nächsten Aufruf holt sie einen verpassten Termin nach. Der nächtliche Abruf über GitHub (falls eingerichtet) weckt die App jede Nacht.

Die Einstellungen gehören wie der Zugang nicht in die Sicherung. Nach einer Wiederherstellung auf einem neuen Server richtest du die Sicherung nach Zeitplan neu ein.

## Nächtliche Kopie über GitHub einrichten (einmalig, 5 Minuten)

Im Repository unter **Settings, Secrets and variables, Actions, New repository secret** drei Secrets anlegen:

| Secret | Wert |
| --- | --- |
| `FLY_URL` | `https://<deine-app>.fly.dev` (die Adresse deiner App, ohne Schrägstrich am Ende) |
| `BACKUP_TOKEN` | der Backup-Schlüssel, steht in der Datei `.env.fly` auf deinem Rechner (`BACKUP_TOKEN=…`), alternativ `fly secrets list` zeigt nur den Namen, nicht den Wert |
| `BACKUP_PASSPHRASE` | ein langes Passwort, das du selbst wählst. **Lege es in deinem Passwortmanager ab.** Ohne dieses Passwort sind die Sicherungen unlesbar. |

Danach unter **Actions, Backup, Run workflow** einmal von Hand starten. Nach einer Minute steht bei „Nächtliche Sicherung“ ein grüner Haken, und unter Einstellungen, System erscheint der Zeitpunkt des Abrufs.

Fehlt ein Secret oder schlägt der Abruf fehl, wird der Job rot und GitHub schickt eine E-Mail. Zusätzlich warnt die App nach 3 Tagen ohne Sicherung.

## Kopie in iCloud Drive per Kurzbefehl (iPhone)

iCloud hat keine Schnittstelle, über die ein Server hineinschreiben kann. Dein iPhone kann die Sicherung aber jeden Tag abholen und in iCloud Drive ablegen. Du brauchst dafür den Backup-Schlüssel (`BACKUP_TOKEN`, siehe oben).

**Wichtig:** Der Abruf liefert die Sicherung als **unverschlüsseltes ZIP**. Nutze diesen Weg nur mit eingeschaltetem **erweitertem Datenschutz** für iCloud (Einstellungen, dein Name, iCloud, Erweiterter Datenschutz); dann ist iCloud Drive Ende-zu-Ende-verschlüsselt. Der Kurzbefehl enthält den Schlüssel zu deiner ganzen Buchhaltung: nie teilen.

1. In der App **Kurzbefehle** einen neuen Kurzbefehl anlegen, etwa „quittiert sichern“, mit diesen Aktionen:
   1. **Inhalte von URL abrufen**: `https://<deine-app>/manifest.webmanifest`. Weckt die App, falls sie schläft.
   2. **Warten**: 20 Sekunden.
   3. **Inhalte von URL abrufen**: `https://<deine-app>/api/system/backup`, unter den Optionen ein **Header** `Authorization` mit dem Wert `Bearer ` und dahinter dein Schlüssel.
   4. **Details von Dateien abrufen**: Dateigröße. Dann **Wenn** sie kleiner als 100 KB ist: **Mitteilung anzeigen** („quittiert-Sicherung fehlgeschlagen“) und **Kurzbefehl beenden**. Eine echte Sicherung ist immer größer, eine Fehlermeldung nur ein paar Byte.
   5. **Datei sichern** nach *iCloud Drive, quittiert*, „Fragen, wohin“ aus. Der Dateiname mit Datum (`buchhaltung-backup-JJJJ-MM-TT.zip`) kommt vom Server; einen eigenen setzt **Name konfigurieren** davor.
2. Einmal von Hand starten und prüfen, ob die ZIP-Datei in der Dateien-App liegt und einen Ordner `db` enthält.
3. Unter **Automation**, **+**, **Tageszeit**: Uhrzeit (etwa 4:00), **Wiederholen: Täglich**, **Sofort ausführen**, dann den Kurzbefehl wählen. Auf iOS 16 und älter stattdessen „Vor dem Ausführen fragen“ ausschalten. Auf dem Mac gibt es Automationen erst ab macOS 15.

Alte Dateien löscht der Kurzbefehl nicht; die letzten paar reichen. quittiert zeigt unter Einstellungen, System, wann zuletzt abgeholt wurde, und warnt im Dashboard, wenn der Abruf ausbleibt.

## Sicherung herunterladen und entschlüsseln

1. Repository, **Actions, Backup**, einen Lauf öffnen, unten bei **Artifacts** `buchhaltung-backup` herunterladen und entpacken. Darin liegt `buchhaltung-backup-JJJJ-MM-TT.zip.enc`.
2. Im Terminal, im Projektordner:

   ```bash
   bash scripts/backup-crypt.sh decrypt buchhaltung-backup-2026-11-15.zip.enc sicherung.zip
   ```

   Das Passwort wird abgefragt. Heraus kommt `sicherung.zip` mit `storage/db/database.db`, `storage/uploads/` und `storage/archive/`.

## Wiederherstellen

Das geht in der App, auf jedem Server und ohne Zugriff auf dessen Dateien (Docker, Fly.io, Sliplane, NAS):

1. **Einstellungen, Datensicherung & System, Sicherung zurückspielen.** Auf einem neuen Server legst du zuerst ein Passwort fest, dann steht derselbe Knopf auf der Seite „Einrichten“.
2. Die ZIP-Datei auswählen, so wie sie ist. Verschlüsselte Sicherungen (`.zip.enc`) gehen direkt, quittiert fragt nach dem Passwort der Sicherung. Hat dein Browser das ZIP beim Laden entpackt (Safari), packst du den Ordner wieder ein, auch das erkennt quittiert.
3. quittiert prüft Datenbank, Belege und Archiv und zeigt Sicherung und jetzigen Stand nebeneinander, auch welche Rechnungen in der Sicherung fehlen. Bis hierher ist nichts geändert.
4. **Zurückspielen** bestätigen. Sicherungen aus älteren Versionen bringt quittiert dabei auf den aktuellen Stand. Stammt die Sicherung aus einer neueren Version, aktualisierst du zuerst die App.

Der bisherige Stand bleibt auf dem Server (`storage/vorher/`) und steht an derselben Stelle in den Einstellungen. „Zurückholen“ macht das Zurückspielen rückgängig. quittiert löscht aufgehobene Stände nie von selbst, brauchst du einen nicht mehr, entfernst du ihn dort. Geht der Server mitten im Tausch aus, stellt der nächste Start den vorherigen Stand wieder her. Das Zurückspielen steht im Änderungsprotokoll der Datenbank. Passwort und Sicherung nach Zeitplan gehören nicht zur Sicherung und bleiben, wie sie auf dem Server sind.

Auf dem Server braucht es kurz Platz für das Doppelte der Sicherung. Reicht er nicht, sagt quittiert das und ändert nichts.

### Von Hand

Nur nötig, wenn die App selbst nicht mehr startet, und nur mit Zugriff auf die Dateien (eigener Rechner oder Server ohne Docker):

1. App stoppen.
2. Den Ordner `storage/` umbenennen (nicht löschen), das ZIP im Projektordner entpacken. Nicht über die alten Dateien entpacken: Reste neben der Datenbank (`database.db-journal`) würden die neue beschädigen.
3. App mit `npm start` starten. Dabei läuft die Migration mit eigener Sicherung vorab.
4. Prüfen: Einstellungen, System zeigt „Alles bereit“, eine festgeschriebene Rechnung lässt sich als PDF öffnen (die Prüfsumme des Archivs stimmt).

In Docker und auf Fly.io ist `storage/` ein eingehängter Datenträger und lässt sich nicht umbenennen. Startet die App dort nicht mehr, richte sie neu ein und spiel die Sicherung wie oben in der App zurück.

Ein automatischer Test (`src/features/system/__tests__/backup.db.test.ts`) spielt bei jedem Lauf der Tests eine Sicherung in eine leere Umgebung zurück und prüft Datenbank, Dateien und Prüfsummen. `restore/__tests__/restore.db.test.ts` prüft das Zurückspielen in der App, auch aus einer älteren Version, mit falschem Passwort und mit Abbruch mittendrin.

## Updates und Migrationen

Migrationen laufen immer automatisch, du musst nichts von Hand tun:

- **Fly.io:** Nach einem Merge auf `main` läuft die CI. Ist sie grün, holt sie die Sicherung vor dem Ausrollen (Ebene 2) und rollt aus. Beim Start sichert die App ihre Datenbank auf dem Volume (Ebene 1) und spielt erst danach die Migrationen ein (`scripts/safe-migrate.js`). Die Daten liegen auf dem Volume `buchhaltung_daten` und bleiben bei jedem Ausrollen erhalten; ersetzt wird nur das Programm.
- **Lokal:** `npm run dev` spielt fehlende Migrationen vorher ein, mit Sicherung in `storage/db/backups/`. Ist alles aktuell, passiert nichts. `npm start` migriert wie auf dem Server.

**Wenn eine Migration scheitert:** Die App startet nicht, die Datenbank bleibt, wie sie vor dem Update war (die Sicherung liegt zusätzlich in `storage/db/backups/`). Die letzte Version läuft wieder mit einem Revert auf `main` (die CI rollt sie aus) oder sofort mit `fly releases` und `fly deploy --image <vorheriges Image>`.

## Grenzen

- GitHub hebt Artefakte höchstens 30 Tage auf (so eingestellt). Für ältere Stände lade gelegentlich eine Sicherung herunter und lege sie ab.
- Artefakte zählen zum Speicherplatz deines GitHub-Kontos. Bei privaten Repositories im kostenlosen Tarif sind das 500 MB. Wächst die Sicherung über etwa 10 MB, die Retention im Workflow (`retention-days`) senken oder einen externen Speicher nutzen.
- Das Backup-Passwort darf nicht verloren gehen. GitHub kennt es nur als Secret und kann es nicht anzeigen.
