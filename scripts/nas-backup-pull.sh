#!/bin/bash
# Läuft auf der Synology (auch DS214play / DSM 7.1): holt die Datensicherung von Fly.io und behält die letzten Stände.
#
# Einrichtung (einmalig):
#   1. Ordner anlegen, z. B. /volume1/backups/buchhaltung, dieses Skript hineinkopieren.
#   2. Daneben eine Datei backup.conf mit (Werte aus .env.fly auf dem Entwicklungsrechner):
#        FLY_URL=https://<app>.fly.dev
#        BACKUP_TOKEN=<schlüssel>
#        KEEP=30
#      Rechte einschränken: chmod 600 backup.conf
#   3. Systemsteuerung → Aufgabenplanung → Erstellen → Geplante Aufgabe → Benutzerdefiniertes Skript,
#      täglich z. B. 03:00:  bash /volume1/backups/buchhaltung/nas-backup-pull.sh
#      Optional „Ausführungsdetails per E-Mail senden, wenn das Skript abnormal beendet wird“ aktivieren.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
. "$DIR/backup.conf"
KEEP="${KEEP:-30}"
: "${FLY_URL:?FLY_URL fehlt in backup.conf}" "${BACKUP_TOKEN:?BACKUP_TOKEN fehlt in backup.conf}"

TARGET="$DIR/buchhaltung-backup-$(date +%Y-%m-%d).zip"
TMP="$TARGET.part"
# Die App schläft im Leerlauf – der erste Aufruf weckt sie, daher Wiederholungen bei Verbindungs- und Serverfehlern
# (nicht bei 401: ein falscher Schlüssel wird nicht durch Warten richtig)
curl --fail --silent --show-error --location --retry 5 --retry-delay 10 --retry-connrefused --max-time 600 \
  -H "Authorization: Bearer $BACKUP_TOKEN" -o "$TMP" "$FLY_URL/api/system/backup"

# Plausibilität: ZIP-Signatur und Mindestgröße
[ "$(head -c 2 "$TMP")" = "PK" ] || { echo "Antwort ist kein ZIP – Backup verworfen."; rm -f "$TMP"; exit 1; }
[ "$(wc -c < "$TMP")" -gt 10000 ] || { echo "Backup unplausibel klein – verworfen."; rm -f "$TMP"; exit 1; }
mv "$TMP" "$TARGET"
echo "Gesichert: $TARGET ($(du -h "$TARGET" | cut -f1))"

# Aufräumen: nur die neuesten KEEP Stände behalten
ls -1t "$DIR"/buchhaltung-backup-*.zip 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r old; do rm -f "$old"; echo "Entfernt: $(basename "$old")"; done
