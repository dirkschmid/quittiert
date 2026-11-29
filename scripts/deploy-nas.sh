#!/usr/bin/env bash
# Produktions-Deployment auf ein Synology NAS (oder jeden Linux-Server mit SSH und Node.js ≥ 20).
#
#   npm run deploy:nas              Bauen, Paket prüfen, per scp übertragen, auf dem NAS sichern, migrieren, starten
#   npm run deploy:nas -- --package Nur bauen und das Paket in .deploy/ prüfen (kein Upload)
#   npm run deploy:nas -- --local /pfad   Wie auf dem NAS, aber in einen lokalen Ordner (Test des Ablaufs)
#
# Konfiguration in .env.nas (nicht im Git) oder per Abfrage:
#   NAS_HOST=192.168.178.XX   NAS_USER=admin   NAS_PORT=22   NAS_DIR=/volume1/meine-buchhaltung   APP_PORT=3000
#
# Übertragen wird NUR der Produktions-Build (.next/standalone, .next/static, public, prisma/migrations + Schema).
# Der lokale storage/-Ordner, .env-Dateien und Datenbanken gelangen nie aufs NAS – das Paket wird vor dem Upload geprüft.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"

MODE="remote"; LOCAL_DIR=""
case "${1:-}" in
  --package) MODE="package" ;;
  --local) MODE="local"; LOCAL_DIR="${2:?Zielordner für --local fehlt}" ;;
  "") ;;
  *) echo "Unbekannte Option: $1"; exit 1 ;;
esac

say() { printf '\033[1m[deploy]\033[0m %s\n' "$*"; }
fail() { printf '\033[31m[deploy] %s\033[0m\n' "$*" >&2; exit 1; }

# ── 1. Ziel ──
[ -f .env.nas ] && { set -a; . ./.env.nas; set +a; }
NAS_USER="${NAS_USER:-admin}"; NAS_PORT="${NAS_PORT:-22}"; NAS_DIR="${NAS_DIR:-/volume1/meine-buchhaltung}"; APP_PORT="${APP_PORT:-3000}"
if [ "$MODE" = "remote" ]; then
  if [ -z "${NAS_HOST:-}" ]; then
    read -r -p "NAS-IP oder Hostname (z. B. 192.168.178.XX): " NAS_HOST
    read -r -p "NAS-Benutzer [$NAS_USER]: " input; NAS_USER="${input:-$NAS_USER}"
    [ -n "$NAS_HOST" ] || fail "Keine NAS-Adresse angegeben."
    printf 'NAS_HOST=%s\nNAS_USER=%s\nNAS_PORT=%s\nNAS_DIR=%s\nAPP_PORT=%s\n' "$NAS_HOST" "$NAS_USER" "$NAS_PORT" "$NAS_DIR" "$APP_PORT" > .env.nas
    say "Gespeichert in .env.nas (nicht im Git)."
  fi
  say "Ziel: $NAS_USER@$NAS_HOST:$NAS_DIR (Port $APP_PORT)"
fi

# ── 2. Build ──
say "Baue Produktionsversion …"
rm -rf .next/standalone
npm run build

# ── 3. Paket zusammenstellen ──
RELEASE="$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD 2>/dev/null || echo local)"
STAGE="$ROOT/.deploy/$RELEASE"
rm -rf "$ROOT/.deploy" && mkdir -p "$STAGE/app" "$STAGE/runtime"
say "Stelle Paket $RELEASE zusammen …"
# Next kopiert .env und (über die Start-Routine) storage/ in den Standalone-Build – beides fliegt hier raus
rsync -a \
  --exclude '/storage' --exclude '.env' --exclude '.env.*' --exclude '/src' \
  --exclude '*.db' --exclude '*.db-journal' --exclude '*.db-wal' --exclude '.DS_Store' \
  .next/standalone/ "$STAGE/app/"
mkdir -p "$STAGE/app/.next"
rsync -a .next/static "$STAGE/app/.next/"
rsync -a --exclude '.DS_Store' public "$STAGE/app/"
mkdir -p "$STAGE/app/prisma" "$STAGE/app/scripts"
rsync -a prisma/schema.prisma prisma/migrations "$STAGE/app/prisma/"     # keine Seeds, keine Demo-Daten
cp scripts/safe-migrate.js "$STAGE/app/scripts/"
cp scripts/nas-remote.sh "$STAGE/"
cp scripts/nas-start.sh "$STAGE/start.sh"; cp scripts/nas-stop.sh "$STAGE/stop.sh"

# Laufzeitwerkzeuge in exakt den Versionen dieses Builds (auf dem NAS für dessen Plattform installiert)
node scripts/runtime/write-package.mjs "$STAGE/runtime"
cp scripts/runtime/prisma.config.mjs "$STAGE/runtime/"
# Plattformspezifische Binärdatei (macOS) entfernen – das NAS installiert seine eigene
rm -rf "$STAGE/app/node_modules/better-sqlite3/build" "$STAGE/app/node_modules/better-sqlite3/prebuilds"

# ── 4. Sicherheitsprüfung: keine Daten, keine Geheimnisse ──
LEAKS=$(cd "$STAGE" && find . \( -path './app/storage' -o -name '.env' -o -name '.env.*' -o -name '*.db' -o -name '*.db-*' -o -path '*/uploads/receipts/*' -o -path '*/archive/20*' \) -print | head -20)
[ -z "$LEAKS" ] || fail "Paket enthält Daten oder Geheimnisse – Abbruch:\n$LEAKS"
grep -rqs "ADMIN_PASSWORD=scrypt" "$STAGE" && fail "Paket enthält einen Passwort-Hash – Abbruch."
SIZE=$(du -sh "$STAGE" | cut -f1)
say "Paket geprüft: keine Datenbank, kein storage/, keine .env ($SIZE)."

TAR="$ROOT/.deploy/meine-buchhaltung-$RELEASE.tgz"
COPYFILE_DISABLE=1 tar -czf "$TAR" -C "$ROOT/.deploy" "$RELEASE"
say "Archiv: .deploy/$(basename "$TAR") ($(du -h "$TAR" | cut -f1))"

case "$MODE" in
  package)
    say "Nur Paket erstellt (--package). Kein Upload."
    ;;
  local)
    mkdir -p "$LOCAL_DIR/releases"
    tar -xzf "$TAR" -C "$LOCAL_DIR/releases"
    bash "$LOCAL_DIR/releases/$RELEASE/nas-remote.sh" "$(cd "$LOCAL_DIR" && pwd)" "$RELEASE" "$APP_PORT"
    ;;
  remote)
    SOCK="$(mktemp -u /tmp/mb-ssh-XXXXXX)"
    SSH=(ssh -p "$NAS_PORT" -o ControlMaster=auto -o ControlPath="$SOCK" -o ControlPersist=60 "$NAS_USER@$NAS_HOST")
    trap '"${SSH[@]}" -O exit >/dev/null 2>&1 || true' EXIT
    say "Verbinde mit dem NAS …"
    "${SSH[@]}" "mkdir -p '$NAS_DIR/releases'"
    say "Übertrage Paket per scp …"
    scp -P "$NAS_PORT" -o ControlPath="$SOCK" "$TAR" "$NAS_USER@$NAS_HOST:$NAS_DIR/releases/"
    "${SSH[@]}" "cd '$NAS_DIR/releases' && tar -xzf '$(basename "$TAR")' && rm '$(basename "$TAR")' && bash '$NAS_DIR/releases/$RELEASE/nas-remote.sh' '$NAS_DIR' '$RELEASE' '$APP_PORT'"
    say "Fertig: http://$NAS_HOST:$APP_PORT"
    ;;
esac
