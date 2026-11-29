# Landingpage von quittiert

Statische Seite für GitHub Pages, ohne Build-Schritt: `index.html`, `styles.css`, `assets/`.
Schriften liegen lokal (keine Anfragen an Dritte), Screenshots zeigen erfundene Demo-Daten.

- **Screenshots neu erzeugen** (nach UI-Änderungen): `npm run build`, dann `node scripts/site-screenshots.mjs`.
  Das Skript legt eine eigene Demo-Datenbank im Temp-Ordner an, importiert den Beispiel-Kontoauszug aus
  `docs/beispielumsaetze/` und schreibt je Ansicht eine helle und eine dunkle Fassung nach `assets/screenshots/`.
- **Lokal ansehen:** `npx serve site` oder `python3 -m http.server -d site`.
- **Veröffentlichen:** `bash scripts/site-publish.sh` spiegelt `site/` in ein eigenes öffentliches Repository
  (Standard `dirkschmid/meine-buchhaltung-site`). Vorher `impressum.html` ausfüllen; das Skript bricht sonst ab.

Diese Datei wird nicht veröffentlicht.
