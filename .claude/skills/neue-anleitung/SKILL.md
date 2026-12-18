---
name: neue-anleitung
description: Neue Anleitung „So geht’s“ für quittiert anlegen oder eine bestehende anpassen (Eintrag in guides.ts, Playwright-Lauf mit Bildern je Schritt, Website-Seite). Benutzen, wenn eine Funktion eine Anleitung bekommen soll.
---

# Neue Anleitung

1. **Eintrag** in `src/features/guides/guides.ts` (Array `GUIDES`, in der Reihenfolge des Bereichs):
   `slug` (Kleinbuchstaben, Bindestriche), `area` (einer aus `GUIDE_AREAS`), `title`, `summary` (ein Satz), `keywords` (Suchwörter für ⌘K, auch Synonyme), optional `module`, `steps` mit `{ title, text }`. Je Schritt ein bis zwei Sätze, Knöpfe in „…“ genau wie in der Oberfläche.
2. **Lauf** in `e2e/anleitungen/anleitungen.spec.ts`: ein `test("Titel", …)` mit `const s = "<slug>"`. Je Schritt genau ein `await shot(page, s, [ziel1, ziel2])` (markiert die Ziele gemeinsam), am Ende `done(s)` (prüft Bilder = Schritte). Hilfen: `go`, `open`, `main`, `clean`. Ziele über Rollen und Beschriftungen (`getByRole`, `getByLabel`), keine CSS-Klassen. Daten aus `prisma/seed-demo.ts`; fehlt etwas, dort ergänzen, ohne andere Anleitungen zu verändern.
3. **Einzeln laufen lassen** über den Agenten **runner**: `npx playwright test -c playwright.anleitungen.config.ts -g "Titel"`. Bilder landen in `public/anleitungen/<slug>/<n>.webp`. Ein oder zwei Bilder selbst ansehen.
4. **Nur die neuen Bilder committen.** Andere Bilder, die der Lauf verändert hat, zurücksetzen (`git checkout -- public/anleitungen/<andere>`); das Release erneuert nur Anleitungen, deren Bereich sich sichtbar geändert hat.
5. **Website:** `site/anleitungen/` erzeugt `npm run site:anleitungen`. Texte auf der Website erst nach Zustimmung des Nutzers: Text der Anleitung im Bericht zur Freigabe zeigen, die erzeugten Seiten bis dahin nicht committen.
6. CHANGELOG unter „Unveröffentlicht“ erwähnen, FEATURES nur bei neuer Funktion.
