#!/usr/bin/env bash
# Landingpage (site/) in ein eigenes öffentliches Repository spiegeln, das GitHub Pages ausliefert.
# Der Quellcode der App bleibt privat; ins öffentliche Repo gelangt nur der Inhalt von site/.
#
# Einmalig:
#   1. Öffentliches Repo anlegen, z. B.:  gh repo create dirkschmid/meine-buchhaltung-site --public
#   2. Impressum in site/impressum.html ausfüllen (das Skript bricht ab, solange der Platzhalter drinsteht)
#   3. Nach dem ersten Lauf: Repo-Einstellungen → Pages → „Deploy from a branch“, main, / (root)
#
# Danach bei jeder Änderung:  bash scripts/site-publish.sh
# Anderes Ziel-Repo:          SITE_REPO=besitzer/name bash scripts/site-publish.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SITE_REPO="${SITE_REPO:-dirkschmid/meine-buchhaltung-site}"

if grep -q "IMPRESSUM-PLATZHALTER" "$ROOT/site/impressum.html"; then
  echo "Abbruch: site/impressum.html enthält noch Platzhalter. Bitte ausfüllen und die Marke IMPRESSUM-PLATZHALTER entfernen." >&2
  exit 1
fi
if grep -rqiE "\.env|DATABASE_URL|ADMIN_PASSWORD|BACKUP_TOKEN" "$ROOT/site" --include=*.html --include=*.css; then
  echo "Abbruch: site/ enthält Hinweise auf Zugangsdaten oder Umgebungsvariablen. Bitte prüfen." >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
gh repo clone "$SITE_REPO" "$TMP/repo" -- --quiet
rsync -a --delete --exclude ".git" --exclude "README.md" "$ROOT/site/" "$TMP/repo/"

cd "$TMP/repo"
git add -A
if git diff --cached --quiet; then
  echo "Keine Änderungen an der Seite."
  exit 0
fi
SRC="$(git -C "$ROOT" rev-parse --short HEAD)"
git commit -q -m "Landingpage aus meine-buchhaltung@$SRC"
git push -q origin HEAD
echo "Veröffentlicht nach $SITE_REPO (Stand meine-buchhaltung@$SRC)."
