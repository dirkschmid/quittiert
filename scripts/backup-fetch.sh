#!/usr/bin/env bash
# Vollständige Sicherung (Datenbank, Belege, Archiv) vom Server holen, prüfen und verschlüsseln.
# Genutzt von der nächtlichen Sicherung und vor jedem Ausrollen (.github/workflows/backup.yml, ci.yml).
#
#   FLY_URL=… BACKUP_TOKEN=… BACKUP_PASSPHRASE=… bash scripts/backup-fetch.sh <ausgabe.zip.enc>
#
# Bricht mit Fehler ab, wenn etwas nicht stimmt: dann wird nicht ausgerollt bzw. GitHub meldet den Fehler.
set -euo pipefail
out="${1:?Ausgabedatei fehlt}"
fail() { echo "::error::$1"; exit 1; }

for v in FLY_URL BACKUP_TOKEN BACKUP_PASSPHRASE; do
  [ -n "${!v:-}" ] || fail "Secret $v fehlt (Settings, Secrets and variables, Actions; siehe docs/backup.md)."
done

# Die App schläft im Leerlauf: der erste Aufruf weckt sie, daher Wiederholungen
curl --fail --silent --show-error --location \
  --retry 5 --retry-delay 15 --retry-connrefused --retry-all-errors --max-time 900 \
  -H "Authorization: Bearer $BACKUP_TOKEN" -o backup.zip "${FLY_URL%/}/api/system/backup" \
  || fail "Die Sicherung konnte nicht abgeholt werden. Läuft die App, stimmen FLY_URL und BACKUP_TOKEN?"

[ "$(head -c 2 backup.zip)" = "PK" ] || fail "Die Antwort ist kein ZIP."
[ "$(wc -c < backup.zip)" -gt 10000 ] || fail "Die Sicherung ist unplausibel klein."
unzip -tq backup.zip >/dev/null || fail "Das ZIP ist beschädigt (Prüfsummen stimmen nicht)."
unzip -l backup.zip | grep -q "storage/db/database.db" || fail "In der Sicherung fehlt die Datenbank."

bash scripts/backup-crypt.sh encrypt backup.zip "$out"

# Gegenprobe: Was wir ablegen, muss sich mit dem Passwort wieder genau zurückholen lassen
bash scripts/backup-crypt.sh decrypt "$out" check.zip
cmp backup.zip check.zip || fail "Die Gegenprobe der Verschlüsselung ist fehlgeschlagen."
rm -f backup.zip check.zip
echo "Sicherung $out: $(du -h "$out" | cut -f1), verschlüsselt, Gegenprobe bestanden." | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
