---
name: release
description: Release von quittiert bauen und veröffentlichen (Version, Changelog, ROADMAP, Anleitungsbilder, Release-PR, Merge, Tag, Läufe abwarten). Benutzen, wenn ein Release gewünscht ist, etwa „mach das Release“.
---

# Release

Voraussetzung: Alle Feature-PRs sind gemergt, `## Unveröffentlicht` im CHANGELOG enthält die Einträge.

1. **Version wählen:** neue Funktionen → Minor (0.105.0 → 0.106.0), nur Fehlerbehebungen → Patch (0.105.1). Datum heute als `TT.MM.JJJJ`.
2. **Branch:** `git checkout main && git pull -q && git checkout -b release/X.Y.Z` (gibt es den Branch lokal schon: prüfen, ob er eigene Commits hat, sonst `git branch -d`).
3. **Version:** `npm version X.Y.Z --no-git-tag-version` (ändert package.json und package-lock.json).
4. **CHANGELOG:** unter `## Unveröffentlicht` (bleibt leer stehen) einfügen:
   `## X.Y.Z · TT.MM.JJJJ · Titel` und einen Einleitungssatz (zwei höchstens), darunter die bisherigen Einträge (Neu, Verbessert, Behoben).
5. **ROADMAP:** unter `## Erledigt` direkt nach der Tabellenkopfzeile `| X.Y | Meilenstein in einer Zeile |`.
6. **Anleitungen nur, wo sich etwas geändert hat.** Nicht bei jedem Release alle Bilder neu erzeugen.
   - Änderungen seit dem letzten Release: `git diff --name-only $(git describe --tags --abbrev=0)..HEAD -- src prisma/seed*.ts` und den CHANGELOG-Abschnitt lesen.
   - Je Anleitung in `src/features/guides/guides.ts` prüfen, ob eine Änderung etwas zeigt, das in ihren Schritten zu sehen ist (Seite, Dialog, Knopf, Beschriftung, Beispieldaten). Reine Logik ohne sichtbare Folge zählt nicht.
   - Nur diese Anleitungen über den Agenten **runner** neu erzeugen: `npx prisma generate`, dann `npx playwright test -c playwright.anleitungen.config.ts -g "Titel A|Titel B"`, danach `npm run site:anleitungen`. Bilder anderer Anleitungen, die sich dabei verändert haben, zurücksetzen (`git checkout -- public/anleitungen/<slug>`).
   - Betrifft eine Änderung alle Seiten (Menü, Kopfzeile, Farben, Schrift), den Nutzer fragen, ob alle Bilder neu sollen.
   - Keine betroffene Anleitung: Schritt auslassen und im PR „Anleitungen: keine Änderung“ notieren. Neue Anleitungstexte auf der Website brauchen die Zustimmung des Nutzers.
7. **Prüfen** über **runner**: `tsc`, `npm test`, `npm run check:private`. Nur bei grün weiter.
8. **Commit und PR:** `git add -A && git -c commit.gpgsign=false commit -m "Release X.Y.Z: Titel"`, push, `gh pr create` mit Liste der Änderungen (Version, CHANGELOG-Abschnitt mit PR-Nummern, ROADMAP, erneuerte Anleitungen mit Grund) und den Prüfergebnissen.
9. **Prüfungen abwarten** über **ci-watcher** (`gh pr checks <nr>`), dann `gh pr merge <nr> --merge`. „Base branch was modified“ oder „blocked“: Prüfungen erneut abwarten. Auto-Merge ist im Repository aus.
10. **Tag erst nach bestätigtem Merge:**
    `[ "$(gh pr view <nr> --json state -q .state)" = MERGED ] || exit 1`
    `git checkout main && git pull -q && grep '"version"' package.json && git tag vX.Y.Z && git push origin vX.Y.Z`
11. **Läufe abwarten** über **ci-watcher** im Hintergrund: Workflow „Release“ (Docker-Image, GitHub-Release, dauert 15 bis 30 Minuten), „Landingpage“ (Website), „CI“ auf main.
12. **Betrieb:** weitere Schritte für eigene Instanzen stehen, falls vorhanden, in `CLAUDE.local.md`.

Bericht an den Nutzer: Version, gemergte PRs, Link zum GitHub-Release, Stand von Website und Deploy, offene manuelle Schritte.
