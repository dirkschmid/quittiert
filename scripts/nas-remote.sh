#!/usr/bin/env bash
# Läuft AUF DEM NAS (bzw. im Testmodus lokal) – aufgerufen von scripts/deploy-nas.sh.
# Aufbau im Zielordner (NAS_DIR, Standard /volume1/meine-buchhaltung):
#   storage/        Live-Daten (Datenbank, Belege, Archiv) – wird nie überschrieben
#   releases/<ts>/  ausgelieferte Versionen, current → aktive Version (Symlink)
#   runtime/        Prisma-CLI und better-sqlite3 für Linux (nur bei Versionswechsel neu installiert)
#   .env            Geheimnisse des Live-Systems (ADMIN_PASSWORD …), nur auf dem NAS
#   start.sh / stop.sh, logs/app.log, app.pid
set -euo pipefail

NAS_DIR="${1:?Zielordner fehlt}"
RELEASE="${2:?Release-Name fehlt}"
APP_PORT="${3:-3000}"
export PATH="/usr/local/bin:/var/packages/Node.js_v22/target/usr/local/bin:/var/packages/Node.js_v20/target/usr/local/bin:$PATH"

say() { printf '\033[1m[NAS]\033[0m %s\n' "$*"; }
cd "$NAS_DIR"

command -v node >/dev/null || { echo "Node.js fehlt auf dem NAS. Paket-Zentrum → Node.js v20 oder neuer installieren."; exit 1; }
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 20 ] || { echo "Node.js $(node -v) ist zu alt, mindestens v20.9 nötig."; exit 1; }

# 1. Leere Live-Ordner anlegen (beim ersten Mal) – vorhandene Daten bleiben unberührt
mkdir -p storage/db storage/uploads/receipts storage/uploads/logos storage/archive logs releases
REL="releases/$RELEASE"
[ -d "$REL/app" ] || { echo "Release $REL fehlt"; exit 1; }

# 2. Laufzeitwerkzeuge für diese Plattform (Linux-Binary von better-sqlite3, Prisma-CLI)
if ! cmp -s "$REL/runtime/package.json" runtime/package.json 2>/dev/null || [ ! -d runtime/node_modules ]; then
  say "Installiere Laufzeitwerkzeuge (Prisma, better-sqlite3) für $(uname -m) …"
  rm -rf runtime && mkdir runtime
  cp "$REL/runtime/package.json" runtime/
  (cd runtime && npm install --omit=dev --no-audit --no-fund --loglevel=error)
fi
cp "$REL/runtime/prisma.config.mjs" runtime/prisma.config.mjs
rm -rf "$REL/app/node_modules/better-sqlite3"
cp -R runtime/node_modules/better-sqlite3 "$REL/app/node_modules/better-sqlite3"
for dep in bindings file-uri-to-path; do
  [ -d "runtime/node_modules/$dep" ] && [ ! -d "$REL/app/node_modules/$dep" ] && cp -R "runtime/node_modules/$dep" "$REL/app/node_modules/$dep"
done

# 3. Alte Version stoppen
if [ -f app.pid ] && kill -0 "$(cat app.pid)" 2>/dev/null; then
  say "Stoppe laufende Version (PID $(cat app.pid)) …"
  kill "$(cat app.pid)"; for _ in $(seq 1 20); do kill -0 "$(cat app.pid)" 2>/dev/null || break; sleep 0.5; done
fi
rm -f app.pid

# 4. Sichern und migrieren (bricht ab, wenn die Sicherung scheitert – dann bleibt alles beim Alten)
export DATABASE_URL="file:$NAS_DIR/storage/db/database.db"
export APP_DIR="$NAS_DIR/$REL/app"
export PRISMA_CONFIG="prisma.config.mjs"
say "Datenbank sichern und migrieren …"
(cd runtime && node "$NAS_DIR/$REL/app/scripts/safe-migrate.js")

# 5. Umschalten und starten
ln -sfn "$REL/app" current
cp "$REL/start.sh" "$REL/stop.sh" .
chmod +x start.sh stop.sh
if [ ! -f .env ]; then
  cat > .env <<'ENV'
# Live-Konfiguration auf dem NAS (wird von Deployments nie überschrieben)
# Passwort-Hash erzeugen (auf dem Entwicklungsrechner): npm run passwort
ADMIN_PASSWORD=
# Ohne HTTPS (Zugriff im Heimnetz per http://NAS-IP:PORT) muss das Sitzungscookie über http erlaubt sein:
SESSION_INSECURE=1
ENV
  say "Neue .env angelegt – bitte ADMIN_PASSWORD eintragen (ohne Passwort ist die App gesperrt)."
fi
PORT="$APP_PORT" ./start.sh

# 6. Läuft sie?
for _ in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$APP_PORT/login" || true)
  [ "$code" = "200" ] && break; sleep 1
done
[ "${code:-}" = "200" ] || { echo "App antwortet nicht (HTTP ${code:-–}). Log: $NAS_DIR/logs/app.log"; tail -n 30 logs/app.log || true; exit 1; }

# 7. Alte Releases aufräumen (die letzten 3 bleiben für ein Zurück)
ls -1dt releases/*/ 2>/dev/null | tail -n +4 | xargs -r rm -rf
say "Version $RELEASE läuft auf Port $APP_PORT."
