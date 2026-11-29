#!/bin/sh
# Startet die aktive Version (current/) im Hintergrund. Auch für die Synology-Aufgabenplanung
# („Ausgelöste Aufgabe → Hochfahren“): bash /volume1/meine-buchhaltung/start.sh
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
export PATH="/usr/local/bin:/var/packages/Node.js_v22/target/usr/local/bin:/var/packages/Node.js_v20/target/usr/local/bin:$PATH"
if [ -f app.pid ] && kill -0 "$(cat app.pid)" 2>/dev/null; then echo "Läuft bereits (PID $(cat app.pid))."; exit 0; fi
[ -f .env ] && { set -a; . ./.env; set +a; }
export NODE_ENV=production
export DATABASE_URL="${DATABASE_URL:-file:$DIR/storage/db/database.db}"
export STORAGE_DIR="${STORAGE_DIR:-$DIR/storage}"
export PORT="${PORT:-3000}"
# Synology setzt HOSTNAME auf den Gerätenamen – der Server soll auf allen Schnittstellen lauschen
export HOSTNAME="${BIND_ADDRESS:-0.0.0.0}"
mkdir -p logs
cd current
nohup node server.js >> "$DIR/logs/app.log" 2>&1 &
echo $! > "$DIR/app.pid"
echo "Gestartet (PID $!, Port $PORT)."
