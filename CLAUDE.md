@AGENTS.md

# Arbeiten an quittiert mit Claude Code

Kurz gehalten mit Absicht: Diese Datei wird in jeder Sitzung geladen. Details stehen in CONTRIBUTING.md,
DESIGN_PRINCIPLES.md und docs/entwicklung.md; dort nachlesen, wenn eine Aufgabe sie braucht.

## Delegieren (Hauptkontext sauber halten)

- **runner** (`.claude/agents/runner.md`): Prüfläufe mit viel Ausgabe oder über 30 Sekunden: `tsc`, Lint, Vitest, `check:private`, `test:a11y`, `anleitungen`. Lange Läufe im Hintergrund starten.
- **ci-watcher**: auf GitHub-Läufe, Release, Pages oder Deploy warten. Immer im Hintergrund, nie selbst pollen.
- **scout**: Suche über mehr als einen Fachbereich oder „wo passiert X?“. Liefert Pfad und Zeile, keine Dateiinhalte.
- **ui-check**: Oberfläche bei 390 und 1440 px ansehen. Bilder nur selbst öffnen, wenn sein Befund unklar ist.
- **reviewer**: Diff vor dem PR gegen die Projektregeln prüfen.
- Kleine, gezielte Dinge (eine Datei lesen, ein Test, ein `grep`) direkt erledigen: Ein Agent startet ohne Vorwissen und lohnt sich nur bei viel Ausgabe.

## Ausgaben und Dateien

- Befehlsausgaben in eine Logdatei im temporären Verzeichnis der Sitzung schreiben und nur Zusammenfassung oder Fehler zeigen (`grep -E 'Tests |FAIL|Error'`). Nie volle Test- oder Build-Ausgaben in den Kontext holen.
- Große Dateien (`documents/actions.ts`, `document-view.tsx`, `document-editor.tsx`, `quote-yaml.ts`) nur ausschnittsweise lesen: erst `grep -n`, dann `sed -n a,bp`.
- Kein Prettier auf ganze Dateien: Das Projekt formatiert nicht mit Prettier, `--write` formatiert alles um.

## Landkarte

- Fachbereiche: `src/features/<bereich>/` mit `actions.ts` (Server Actions), `queries.ts`, UI, `__tests__/`.
- Angebote und Rechnungen: `src/features/documents/` (Gliederung `structure.ts`, Umwandeln `actions.ts`, Zahlungsplan `payment-plan.ts`, Abschläge `installments.ts`).
- Rechnen und Steuern: `src/lib/calc.ts`, Berichte und UStVA `src/lib/reports.ts`, DATEV `src/lib/datev.ts`, E-Rechnung `src/lib/xrechnung.ts`.
- Projekte und Zeiten: `src/features/projects/`, `src/features/time/`, Rundung `src/lib/time-rounding.ts`.
- YAML-Format: `src/lib/quote-yaml.ts`, Beschreibung `quote-yaml-spec.ts` (erzeugt `docs/angebot-yaml.md`, `UPDATE_DOCS=1`).
- Anleitungen: `src/features/guides/guides.ts`, Bilder aus `e2e/anleitungen/anleitungen.spec.ts`, Website `scripts/site-anleitungen.mts`.
- Beispieldaten: `prisma/seed-demo.ts`, `prisma/seed-time.ts`. Website: `site/`.

## Regeln, die man sonst teuer lernt

- **Migrationen** von Hand mit `ALTER TABLE … ADD COLUMN`, nie Tabellen neu anlegen (die GoBD-Trigger auf `Document` gingen verloren). Skill `migration`.
- **GoBD in Tests:** Dokumente erst mit Positionen anlegen, dann festschreiben (`finalizedAt` per Update). Positionen an festgeschriebenen Dokumenten sperrt der Trigger.
- **DB-Tests** (`*.db.test.ts`) legen ihre Daten selbst an und hängen nicht von anderen Tests ab; `next/cache` mocken.
- **Commit nur bei grünen Tests**, Exit-Code prüfen, keine gefilterte Ausgabe in einer `&&`-Kette.
- **Keine Versionsnummer in Feature-PRs**, Changelog unter „Unveröffentlicht“. Release über den Skill `release`.
- **Vor jedem UI-PR:** 390 und 1440 px ansehen, `npm run test:a11y`, Ergebnis im PR nennen.
- **Keine Namen von Mitbewerbern** im Repository, `npm run check:private` muss grün sein.
- **Texte auf der Website** (`site/`, auch erzeugte Anleitungsseiten) erst als Vorschlag zeigen, nach Zustimmung umsetzen.
- Für eine einzelne Anleitung `npx playwright test -c playwright.anleitungen.config.ts -g "Titel"`; der volle Lauf nur beim Release.
- Nach einem Branchwechsel mit Schemaänderung `npx prisma generate`, sonst scheitern Builds mit „ColumnNotFound“.

Private Hinweise (Betrieb, eigene Instanz) gehören in `CLAUDE.local.md`, nicht hierher.
