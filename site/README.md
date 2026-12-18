# Landingpage von quittiert

Statische Seite für GitHub Pages, ohne Build-Schritt: `index.html`, `styles.css`, `assets/`.
Schriften liegen lokal (keine Anfragen an Dritte), Screenshots zeigen erfundene Demo-Daten.

- **Screenshots neu erzeugen** (nach UI-Änderungen): `npm run build`, dann `node scripts/site-screenshots.mjs`.
  Das Skript legt eine eigene Demo-Datenbank im Temp-Ordner an, importiert den Beispiel-Kontoauszug aus
  `docs/beispielumsaetze/` und schreibt je Ansicht eine helle und eine dunkle Fassung als WebP nach `assets/screenshots/`, das Dashboard zusätzlich als PNG (README, Vorschaubild für Links).
- **Anleitungen** (`anleitungen/`, Abschnitt „So einfach geht’s“ in `index.html` zwischen `<!-- anleitungen:start/end -->`):
  erzeugt `npm run anleitungen` mit (oder allein `npm run site:anleitungen`) aus denselben Texten wie in der App
  (`src/features/guides/guides.ts`). Nicht von Hand ändern. Die Bilder liegen nur in `public/anleitungen/`; für die
  lokale Vorschau kopiert das Skript sie nach `anleitungen/bilder/` (ignoriert), der Pages-Workflow beim Veröffentlichen.
- **Lokal ansehen:** `npx serve site` oder `python3 -m http.server -d site`.
- **Veröffentlichen:** automatisch über GitHub Pages (`.github/workflows/pages.yml`), sobald sich `site/` auf `main`
  ändert. Adresse: https://dirkschmid.github.io/quittiert/

Diese Datei wird nicht veröffentlicht.
