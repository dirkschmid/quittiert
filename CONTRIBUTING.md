# Mitmachen

Schön, dass du helfen möchtest. quittiert ist ein Projekt, das neben einer Selbstständigkeit entsteht. Antworten auf Issues und Pull Requests können deshalb ein paar Tage dauern.

## Fehler melden und Ideen

- **Fehler:** Was hast du gemacht, was ist passiert, was hättest du erwartet? Version (unten in der Seitenleiste) und Browser helfen. Bitte keine echten Buchhaltungsdaten, Belege oder Kontoauszüge anhängen, sondern nachgestellte Beispiele.
- **Sicherheitslücken** bitte nicht öffentlich als Issue, sondern über „Report a vulnerability“ im Reiter *Security* des Repositorys.
- **Ideen:** Ein kurzer Satz zum Anlass hilft mehr als eine fertige Lösung. Was schon geplant ist, steht in der [`ROADMAP.md`](./ROADMAP.md).
- **Ausprobieren und Rückmeldung geben, ganz ohne Programmieren:** Eine Viertelstunde mit der Demo hilft sehr. Die Aufgaben dafür stehen in [`docs/nutzertest.md`](./docs/nutzertest.md), Ergebnisse gern als Issue.
- **Steuerfragen** kann das Projekt nicht beantworten. Die App rechnet nach bestem Wissen, ersetzt aber keine Steuerberatung.

## Pull Requests

1. Für größere Änderungen vorher ein Issue öffnen, damit wir die Richtung klären.
2. Ein Branch je Änderung, Pull Request nach `main`.
3. Vor dem Pull Request: `npm run lint`, `npm test`, `npm run build` und `npm run test:a11y` (Barrierefreiheit, WCAG 2.2 AA) laufen grün.
4. Änderungen, die man in der App sieht, kommen in [`CHANGELOG.md`](./CHANGELOG.md) und gegebenenfalls in [`FEATURES.md`](./FEATURES.md).
5. Oberflächen folgen den [`DESIGN_PRINCIPLES.md`](./DESIGN_PRINCIPLES.md): eine Hauptaktion je Ansicht, Ansprache per Du, Dokumente für Kunden per Sie, nutzbar ab 390 px Breite.
6. Aufbau und technische Notizen: [`docs/entwicklung.md`](./docs/entwicklung.md).

## Herkunft deines Beitrags (DCO)

Jeder Commit eines Beitrags von außen trägt eine Zeile `Signed-off-by`. Commits des Maintainers brauchen sie nicht, er ist ohnehin Urheber. Mit der Zeile bestätigst du das [Developer Certificate of Origin](https://developercertificate.org/): Du darfst den Code beitragen, und er darf unter der Lizenz des Projekts veröffentlicht werden. Git setzt die Zeile mit `-s`:

```bash
git commit -s -m "Beschreibung der Änderung"
```

Eine Abtretung von Rechten (CLA) gibt es nicht. Dein Beitrag steht wie der Rest des Projekts unter der [AGPL-3.0](./LICENSE).
