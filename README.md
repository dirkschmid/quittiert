<p align="center"><img src="docs/assets/logo.svg" width="72" height="72" alt=""></p>
<h1 align="center">quittiert.</h1>
<p align="center">Buchhaltung, die stimmt. Für Selbstständige in Deutschland, selbst gehostet.</p>
<p align="center"><a href="https://dirkschmid.github.io/quittiert/">Website</a> · <a href="https://quittiert-latest.onrender.com">Demo ausprobieren</a> · <a href="https://github.com/dirkschmid/quittiert/releases/latest">Neueste Version</a> · <a href="docs/selbst-hosten.md">Selbst hosten</a></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/assets/screenshots/dashboard-dark.png">
  <img src="site/assets/screenshots/dashboard-light.png" alt="Dashboard von quittiert mit Umsatz, verfügbarem Netto, offenen Forderungen und Handlungsbedarf">
</picture>

Angebote, Rechnungen, Belege, Bankabgleich und Umsatzsteuer in einer ruhigen Web-App. Deine Daten liegen in einer SQLite-Datei auf deinem Rechner, Server oder NAS, nicht bei einem Anbieter.

## Für wen

Für Selbstständige im Projektgeschäft, die ihre Einnahmenüberschussrechnung (EÜR) selbst im Griff haben wollen: Designerinnen, Entwickler, Beraterinnen, Texter. Typisch sind Angebote mit Phasen, Stunden- oder Tagessätze, Kontingente, die abgerechnet werden, und ein paar Belege im Monat. Als Kleinunternehmer genauso wie mit Umsatzsteuer.

Nicht gedacht ist quittiert für GmbHs mit Bilanz, für Lohnabrechnung oder für Teams mit mehreren Benutzern. Dafür gibt es bessere Werkzeuge.

## Was quittiert kann

- **Angebote und Rechnungen** mit Live-Vorschau, Pflichtangaben nach § 14 UStG, ZUGFeRD-PDF und XRechnung 3.0, Versand-Paket
- **Festschreiben nach den GoBD:** lückenlose Nummern, Sperre in der Datenbank, Archiv mit Prüfsumme, Storno statt Ändern
- **Belege** mit Texterkennung und Lieferanten-Gedächtnis, E-Rechnungen (XRechnung, ZUGFeRD) exakt gelesen
- **Bankabgleich** per CAMT.053 oder CSV von jeder Bank (unbekannte Formate einmal zuordnen), Zahlungen finden ihre Rechnung
- **Umsatzsteuer-Voranmeldung, EÜR, Steuer-Paket, DATEV-Export**, Kleinunternehmer-Monitor
- **Anlagen und Abschreibungen (AfA)** monatsgenau, auch für Geräte aus Privatbesitz
- **Monatsabschluss, Zeiterfassung, Abrechnungs-Wächter, Angebote nachfassen, Steuertermine im eigenen Kalender**
- **KI-Assistenten anbinden (MCP):** Claude oder ein anderer Assistent liest deine Zahlen und legt Angebote und Rechnungen als Entwurf an; festschreiben und versenden bleibt bei dir

Alles im Detail: [`FEATURES.md`](./FEATURES.md)

**Ausprobieren ohne Installation:** [Online-Demo](https://quittiert-latest.onrender.com) mit einer ausgedachten Firma, ohne Anmeldung. Alle sehen dieselben Daten, jede Nacht beginnt sie neu. Nach längerer Pause braucht der erste Aufruf etwa eine Minute.

## Ohne Technik einrichten

Nur mit dem Browser, in etwa 15 Minuten, in deinem eigenen Konto auf einem Server in Deutschland: bei [blitz.cloud](https://blitz.cloud/r/quittiert) (Empfehlungslink) aus Regensburg ab 3 € im Monat, kostenlos ausprobierbar, oder bei [Sliplane](https://sliplane.io?utm_source=ref_ucqh9g0g1ipi) (Empfehlungslink) aus Berlin für rund 11 € im Monat mit täglicher Sicherung. Schritt für Schritt: [`docs/einrichten-ohne-technik.md`](./docs/einrichten-ohne-technik.md)

[![Bei blitz.cloud starten](https://blitz.cloud/badge/deploy.svg)](https://dashboard.blitz.cloud/new?repo=https://github.com/dirkschmid/quittiert&src=readme)

Der Knopf öffnet blitz.cloud mit quittiert. Wähl dort das fertige Image `ghcr.io/dirkschmid/quittiert:latest`, dann startet die App ohne eigenen Build. Was danach noch einzustellen ist, steht in der Anleitung.

Lieber einrichten lassen? [Ich richte dir quittiert ein](https://www.dirkschmid.de/quittiert-einrichten/), zum Festpreis.

Noch einfacher wäre ein Klick bei PikaPods (EU, wenige Euro im Monat). Aufgenommen wird nach Nachfrage: [Stimm dort für quittiert ab](https://feedback.pikapods.com/posts/1306/quittiert-self-hosted-bookkeeping-for-freelancers-in-germany).

## Selbst betreiben mit Docker

```bash
docker compose up -d     # danach http://localhost:3000 öffnen
```

Beim ersten Aufruf legst du ein Passwort fest (mit dem Einrichtungs-Code aus `docker compose logs quittiert`), danach führt dich die App durch die ersten Schritte. Ausführlich und ohne Fachjargon: [`docs/selbst-hosten.md`](./docs/selbst-hosten.md)

### Von einem Agenten aufsetzen lassen

Du musst dich mit Servern nicht auskennen. Gib einem KI-Agenten mit Terminal-Zugang (zum Beispiel Claude Code) dieses Repository und Zugang zu deinem Server oder NAS und sag ihm:

> Setz quittiert auf meinem Server auf, nach docs/selbst-hosten.md. Richte die nächtliche Sicherung nach docs/backup.md ein und sag mir am Ende, wo ich den Einrichtungs-Code finde.

Das Passwort legst du danach selbst im Browser fest; der Agent bekommt es nie zu sehen.

## Schnellstart für Entwicklung

Voraussetzung: Node.js 20 oder neuer.

```bash
npm install
npm run setup         # Datenordner storage/ und Datenbank anlegen
npx prisma db seed    # optional: Musterfirma mit Demo-Daten
npm run dev           # http://localhost:3000
```

Lokal braucht es keine `.env`. Auf einem Server ohne Docker: `npm run build && npm start` (sichert die Datenbank, spielt Migrationen ein, startet); das Passwort legst du beim ersten Aufruf im Browser fest.

Docker, Fly.io (unter 5 $ im Monat), Synology NAS, Updates und Sicherungen: [`docs/betrieb.md`](./docs/betrieb.md)

## Dokumentation

| | |
|---|---|
| [`FEATURES.md`](./FEATURES.md) | Was die App kann |
| [`CHANGELOG.md`](./CHANGELOG.md) | Was sich wann geändert hat |
| [`ROADMAP.md`](./ROADMAP.md) | Was als Nächstes kommt |
| [`docs/einrichten-ohne-technik.md`](./docs/einrichten-ohne-technik.md) | Ohne Technik einrichten, nur im Browser (blitz.cloud oder Sliplane, Deutschland) |
| [`docs/selbst-hosten.md`](./docs/selbst-hosten.md) | Selbst betreiben mit Docker, Schritt für Schritt |
| [`docs/betrieb.md`](./docs/betrieb.md) | Server, Docker, Fly.io, NAS, Updates, Datenablage |
| [`docs/backup.md`](./docs/backup.md) | Sicherung einrichten, entschlüsseln, wiederherstellen |
| [`docs/demo.md`](./docs/demo.md) | Öffentliche Demo mit Beispieldaten betreiben, auch kostenlos |
| [`docs/angebot-yaml.md`](./docs/angebot-yaml.md) | YAML-Format für Angebote und Rechnungen |
| [`docs/entwicklung.md`](./docs/entwicklung.md) | Arbeitsweise, Stack, Aufbau, technische Notizen |
| [`DESIGN_PRINCIPLES.md`](./DESIGN_PRINCIPLES.md) | Regeln für die Oberfläche |
| [`site/README.md`](./site/README.md) | Landingpage und Screenshots |

In der App erklärt **Hilfe** alle Steuerbegriffe und Rechenregeln.

## Stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Prisma 7 mit SQLite, Vitest und Playwright.

## Wie quittiert entsteht

quittiert entwickle ich, [Dirk Schmid](https://www.dirkschmid.de), Designer, Frontend-Entwickler und Projektmanager aus Berlin, mit KI-Unterstützung (Claude Code). Jede Änderung ist getestet, im [`CHANGELOG.md`](./CHANGELOG.md) beschrieben und läuft seit November 2026 in meiner eigenen Selbstständigkeit. Die Entscheidungen, was die App tut und wie sie rechnet, trifft nicht die KI; sie sind in der App unter **Hilfe › Wie die App rechnet** begründet.

## Mitmachen und Lizenz

Fehler, Ideen und Pull Requests sind willkommen: [`CONTRIBUTING.md`](./CONTRIBUTING.md). quittiert steht unter der [GNU Affero General Public License 3.0](./LICENSE) (AGPL-3.0): Du darfst die App frei nutzen, verändern und weitergeben. Wer eine veränderte Fassung für andere betreibt, muss ihnen den Quellcode dieser Fassung zugänglich machen.

## Häufige Fragen

**Woher weiß ich, dass die Zahlen stimmen?**
Jede Rechenregel steht in der App unter **Hilfe › Wie die App rechnet**, mit Paragraf und Begründung. Jede Zahl in EÜR und Voranmeldung lässt sich anklicken bis zur einzelnen Rechnung, Zahlung oder zum Beleg. Hinter der Rechnung stehen über 600 automatische Tests, dazu Durchläufe im Browser vom ersten Start bis zur Stornorechnung. Und quittiert läuft in meiner eigenen Selbstständigkeit.

**Ist das GoBD-konform?**
quittiert ist nach den GoBD gebaut: Festgeschriebene Rechnungen sind in der Datenbank gesperrt, Nummern lückenlos, PDF und XRechnung archiviert mit Prüfsumme, Änderungen an Belegen und Zahlungen protokolliert. Zertifiziert ist die App nicht, und eine Software allein macht keinen Betrieb GoBD-konform: Die Verfahrensdokumentation (wie du Belege erfasst, prüfst und aufbewahrst) bleibt deine Aufgabe.

**Was kostet es?**
Die App ist kostenlos und quelloffen. Kosten entstehen nur für den Betrieb: nichts auf deinem eigenen Rechner oder NAS, auf Fly.io unter 5 $ im Monat. Wer die Entwicklung unterstützen möchte, kann das freiwillig tun.

**Wo liegen meine Daten?**
Dort, wo du die App betreibst: eine SQLite-Datei und ein Ordner mit Belegen und Archiv. Es gibt keinen Anbieter dazwischen, kein Konto und keine Telemetrie; nach außen geht nur ein täglicher, abschaltbarer Blick, ob es eine neue Version gibt. Eine Sicherung ist ein Klick (ZIP) oder läuft nachts automatisch auf dein NAS.

**Ersetzt quittiert die Steuerberatung?**
Nein. Die App rechnet nach den üblichen Regeln und sagt dir, wo du nachfragen solltest (etwa bei Reverse Charge, gemischt genutzten Geräten oder dem Pkw). Für deine Steuerberatung gibt es das Steuer-Paket und den DATEV-Export.
