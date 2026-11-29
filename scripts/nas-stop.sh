#!/bin/sh
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$DIR/app.pid" ] && kill -0 "$(cat "$DIR/app.pid")" 2>/dev/null; then kill "$(cat "$DIR/app.pid")" && echo "Gestoppt."; else echo "Läuft nicht."; fi
rm -f "$DIR/app.pid"
