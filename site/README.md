# Landingpage von quittiert

Statische Seite für GitHub Pages, ohne Build-Schritt: `index.html`, `styles.css`, `assets/`.
Schriften liegen lokal (keine Anfragen an Dritte), Screenshots zeigen erfundene Demo-Daten.

- **Screenshots neu erzeugen** (nach UI-Änderungen): `npm run build`, dann `node scripts/site-screenshots.mjs`.
  Das Skript legt eine eigene Demo-Datenbank im Temp-Ordner an, importiert den Beispiel-Kontoauszug aus
  `docs/beispielumsaetze/` und schreibt je Ansicht eine helle und eine dunkle Fassung nach `assets/screenshots/`.
- **Lokal ansehen:** `npx serve site` oder `python3 -m http.server -d site`.
- **Veröffentlichen:** automatisch über GitHub Pages (`.github/workflows/pages.yml`), sobald sich `site/` auf `main`
  ändert. Adresse: https://dirkschmid.github.io/quittiert/

Diese Datei wird nicht veröffentlicht.
