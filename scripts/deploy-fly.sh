#!/usr/bin/env bash
# Deployment auf Fly.io (Frankfurt). Beim ersten Mal: App anlegen, Datenträger (1 GB) anlegen,
# Passwort, Sitzungs- und Backup-Schlüssel als Fly-Secrets setzen. Danach bei jedem Aufruf: neue Version bauen
# (auf den Servern von Fly, kein lokales Docker nötig) und ausrollen. Beim Start sichert die App ihre
# Datenbank und spielt Migrationen ein (scripts/safe-migrate.js).
#
#   npm run deploy:fly
#   npm run deploy:fly -- --recreate-builder   # wenn der Build bei Fly hängt oder abbricht
#
# Voraussetzung: flyctl (`brew install flyctl`) und `fly auth login`.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '\033[1m[fly]\033[0m %s\n' "$*"; }
fail() { printf '\033[31m[fly] %s\033[0m\n' "$*" >&2; exit 1; }

FLY="$(command -v fly || command -v flyctl || true)"
[ -n "$FLY" ] || fail "flyctl fehlt. Installieren mit: brew install flyctl – danach: fly auth login"
"$FLY" auth whoami >/dev/null 2>&1 || fail "Nicht bei Fly.io angemeldet. Bitte: fly auth login"

# Daten und Geheimnisse dürfen nie ins Image: .dockerignore muss sie ausschließen
for pattern in storage .env "*.db"; do
  grep -qxF "$pattern" .dockerignore || fail ".dockerignore schließt '$pattern' nicht aus – Abbruch."
done

# App-Name: Umgebung (FLY_APP) oder .env.fly, nie im Repository
if [ -z "${FLY_APP:-}" ] && [ -f .env.fly ]; then FLY_APP="$(sed -n 's/^FLY_APP=//p' .env.fly)"; fi
APP="${FLY_APP:-}"
REGION="$(sed -n 's/^primary_region = "\(.*\)"/\1/p' fly.toml)"

if [ -z "$APP" ] || ! "$FLY" status -a "$APP" >/dev/null 2>&1; then
  say "Ersteinrichtung auf Fly.io (Region $REGION)."
  # openssl statt `tr </dev/urandom | head`: Letzteres endet mit SIGPIPE und bricht unter pipefail still ab
  default="meine-buchhaltung-$(openssl rand -hex 3)"
  read -r -p "App-Name, wird zu https://<name>.fly.dev [$default]: " APP
  APP="${APP:-$default}"
  "$FLY" apps create "$APP" --org personal
  say "Lege Datenträger an (1 GB, $REGION) …"
  "$FLY" volumes create buchhaltung_daten --app "$APP" --region "$REGION" --size 1 --yes

  say "Passwort für die Anmeldung festlegen (mind. 12 Zeichen, wird nur als Hash gespeichert)."
  while :; do
    read -r -s -p "Passwort: " PW; echo
    read -r -s -p "Wiederholen: " PW2; echo
    [ "$PW" = "$PW2" ] && [ "${#PW}" -ge 12 ] && break
    echo "Nicht gleich oder kürzer als 12 Zeichen – bitte noch einmal."
  done
  HASH="$(npx tsx scripts/passwort.mts "$PW" | sed -n 's/^ADMIN_PASSWORD=//p')"
  unset PW PW2
  [ -n "$HASH" ] || fail "Passwort-Hash konnte nicht erzeugt werden."
  BACKUP_TOKEN="$(openssl rand -hex 32)"
  SESSION_SECRET="$(openssl rand -hex 32)"
  "$FLY" secrets set --app "$APP" --stage ADMIN_PASSWORD="$HASH" SESSION_SECRET="$SESSION_SECRET" BACKUP_TOKEN="$BACKUP_TOKEN" >/dev/null
  printf 'FLY_APP=%s\nFLY_URL=https://%s.fly.dev\nBACKUP_TOKEN=%s\n' "$APP" "$APP" "$BACKUP_TOKEN" > .env.fly
  chmod 600 .env.fly
  say "Secrets gesetzt. App-URL und Backup-Schlüssel stehen in .env.fly (nicht im Git) – für den Abruf durch das NAS."
fi

say "Baue und veröffentliche $APP (auf den Servern von Fly.io) …"
# --ha=false: genau ein Rechner – SQLite liegt auf einem Datenträger, der nur an einem Rechner hängen kann
COMMIT="$(git rev-parse --short=7 HEAD 2>/dev/null || true)"
[ -z "$(git status --porcelain 2>/dev/null)" ] || say "Hinweis: Es gibt nicht committete Änderungen – sie werden mit ausgerollt."
# Weitere Argumente gehen direkt an `fly deploy` (z. B. --recreate-builder)
"$FLY" deploy --app "$APP" --remote-only --ha=false --build-arg GIT_SHA="$COMMIT" "$@" \
  || fail "Deployment fehlgeschlagen. Die laufende Version bleibt unverändert. Hing der Build? Neuer Versuch mit frischem Build-Server: npm run deploy:fly -- --recreate-builder"

URL="https://$APP.fly.dev"
say "Prüfe $URL …"
for _ in $(seq 1 20); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "$URL/login" || true)"
  [ "$code" = "200" ] && break; sleep 3
done
[ "${code:-}" = "200" ] || fail "App antwortet nicht (HTTP ${code:-–}). Log: fly logs -a $APP"
say "Fertig: $URL – Version $(node -p 'require("./package.json").version') (Build ${COMMIT:-?})"
