# Entwicklung

Arbeitsweise, Aufbau und technische Notizen zu den einzelnen Bereichen. Was die App fachlich kann, steht in [`FEATURES.md`](../FEATURES.md).

## Arbeitsweise

- Jede Änderung entsteht auf einem eigenen Branch von `main` (`feat/…`, `fix/…`, `docs/…`) und kommt per Pull Request nach `main`.
- Die CI (Lint, Typen, Tests, Build, Barrierefreiheit, Docker-Image) läuft für jeden Pull Request; erst wenn sie grün ist, wird gemergt.
- `main` ist der Live-Stand: Nach dem Merge baut die CI das Image, sichert die Produktionsdatenbank und rollt auf Fly.io aus. Migrationen laufen dabei automatisch mit Sicherung vorab ([`betrieb.md`](./betrieb.md)).
- Jede Änderung trägt sich in [`CHANGELOG.md`](../CHANGELOG.md) unter **„Unveröffentlicht“** und, falls sichtbar, in [`FEATURES.md`](../FEATURES.md) ein. Die Version in `package.json` bleibt dabei unverändert.
- **Versionen gibt es erst beim Release.** Wird ein Release gebaut, bekommt der gesammelte Stand unter „Unveröffentlicht“ eine Nummer: neue Funktionen zählen die zweite Stelle hoch (0.95 → 0.96), reine Korrekturen die dritte (0.95.0 → 0.95.1). Ein Release fasst also mehrere Änderungen zusammen. Die Nummer sagt nichts über die Nähe zu 1.0, nach 0.99 kommt 0.100; 1.0 hängt allein an den Kriterien unter „Weg zu 1.0“ in der [Roadmap](../ROADMAP.md).
- Lokal prüfen: `npm run dev`, `npm test`, `npm run lint`, `npm run test:e2e`, `npm run test:a11y` (Barrierefreiheit nach WCAG 2.2 AA, läuft auch als eigener CI-Job).
- Für jede Oberfläche gelten die [`DESIGN_PRINCIPLES.md`](../DESIGN_PRINCIPLES.md).
- **Anleitungen „So geht’s“** (`src/features/guides/guides.ts`, Seiten unter `/hilfe/so-gehts`): Die Bilder erzeugt `npm run anleitungen` (eigene Konfiguration `playwright.anleitungen.config.ts`, eigener Server auf Port 3213 mit den Beispieldaten aus `prisma/seed.ts`, ohne Demo-Modus und mit dem E2E-Passwort, Skript `e2e/anleitungen/`; Pfade des Rechners werden vor jedem Bild ersetzt), mit markierter Klickstelle, nach `public/anleitungen/<slug>/<n>.webp` (doppelte Auflösung, WebP). Beim Release nur die Anleitungen neu erzeugen, deren Bereich sich sichtbar geändert hat, und mit committen. Die CI spielt die Anleitungen bei jedem PR durch (Job „Anleitungen“): Wird ein Knopf umbenannt, wird der Job rot, dann Text und Schritt anpassen. Zum schnellen Anpassen: `ANLEITUNGEN_OHNE_BUILD=1 npm run anleitungen` nimmt den vorhandenen Build. Am Ende baut der Lauf auch die Webseiten-Anleitungen (`scripts/site-anleitungen.mts`, `site/anleitungen/`).

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix, Lucide) · Prisma 7 + SQLite (Driver Adapter `better-sqlite3`) · Recharts · next-themes · `@react-pdf/renderer` · `xmlbuilder2`

## Struktur

```
prisma/schema.prisma        Datenmodell (CompanySettings, NumberSequence, Customer,
                            DocumentTemplate, Document, DocumentItem, Receipt)
src/app/(app)/              Routen mit App-Shell (Sidebar + Top-Bar)
src/components/layout/      Sidebar, Breadcrumbs, ⌘K-Suche, Neu-Menü, Theme-Toggle
src/components/ui/          shadcn/ui-Basiskomponenten
src/features/<modul>/       Fachmodule: dashboard, settings, customers, templates
                            (je Modul: schema.ts = zod, queries.ts = Lesen, actions.ts = Server Actions)
src/app/(app)/(main)/       Seiten mit zentriertem Container
src/app/(app)/vorlagen/[id] Vollflächiger Template-Editor
src/lib/db.ts               Prisma-Client (Singleton)
src/lib/format.ts           de-DE-Formatierung für Beträge & Datum
```

## Design-System

Tokens in `src/app/globals.css`. Für Beträge, Steuersätze und Nummern immer die Utilities `num` (tabular-nums) bzw. `amount` (tabular-nums, rechtsbündig) verwenden. Status-Farben: `bg-status-{paid|open|overdue|draft}-bg text-status-…` bzw. `<StatusBadge />`.

Die verbindlichen UI/UX-Regeln stehen in [`DESIGN_PRINCIPLES.md`](../DESIGN_PRINCIPLES.md): eine Hauptaktion pro Ansicht, seltene Felder eingeklappt (`<Disclosure>` in `src/components/disclosure.tsx`), Karten mit `p-6`, Abstände `gap-6`, Ansprache per Du. Ziffern sind global tabellarisch (`font-variant-numeric` in `globals.css`). Am Ende der Datei steht eine Checkliste für neue Ansichten.

### Dokument-Stil (nur Rechnungen & Angebote)

Schrift, Farben und Tabellenabstände gehören zur Vorlage, nicht zur App. Im Layoutdesigner (`/vorlagen`) setzen die Stil-Presets **Studio Nordic** und **Technical Mono** alle drei mit einem Klick (`TEMPLATE_PRESETS` in `src/features/templates/types.ts`). Vorschau und PDF lesen dieselben Maße aus `tableSpacing()`. Die App-Oberfläche selbst hat keinen Theme-Umschalter außer Hell/Dunkel.

## Wechsel auf PostgreSQL

1. In `prisma/schema.prisma` `provider = "postgresql"` setzen (optional `@db.Decimal(14, 2)` für Beträge).
2. `npm i @prisma/adapter-pg` und in `src/lib/db.ts` `PrismaBetterSqlite3` durch `PrismaPg` ersetzen.
3. `DATABASE_URL` anpassen, Migrationen neu erzeugen.

## Landingpage (`site/`)

Statische Seite für GitHub Pages mit Screenshots aus Demo-Daten (`node scripts/site-screenshots.mjs` nach `npm run build`). Veröffentlicht wird nur `site/`, über GitHub Pages (`.github/workflows/pages.yml`, bei jeder Änderung an `site/` auf `main`). Details: [`site/README.md`](../site/README.md).

## Datenzugriff (Next 16 / Cache Components)

SQLite über `better-sqlite3` ist synchron und würde sonst beim Prerendern ausgeführt. Jede Datenkomponente ruft deshalb
`await connection()` auf und steht in einem `<Suspense>`-Rahmen. Server Actions rufen nach Mutationen `refresh()` auf.

## Rechnungslogik & E-Rechnung

| Baustein | Datei | Aufgabe |
|---|---|---|
| Kalkulation | `src/lib/calc.ts` | Einzige Quelle aller Beträge (decimal.js, EN-16931-Rundung) |
| Render-Modell | `src/features/templates/render-model.ts` | Formatierter Blattinhalt für HTML-Vorschau **und** PDF |
| PDF | `src/features/templates/pdf-document.tsx` | `@react-pdf/renderer`, DIN 5008, Folgeseiten, eingebettete Fonts |
| XRechnung | `src/lib/xrechnung.ts` | UBL 2.1 Invoice, CIUS XRechnung 3.0 |
| ZUGFeRD | `src/lib/zugferd.ts`, `src/lib/zugferd-pdf.ts` | CII D16B, Profil EN 16931; react-pdf schreibt PDF/A-3b, pdf-lib bettet `factur-x.xml` (AFRelationship Alternative) und die fx-XMP-Angaben ein. XSD-Test mit `CII_XSD=…/FACTUR-X_EN16931.xsd`; `ZF_DUMP=<Ordner>` schreibt Varianten als PDF und XRechnung für den Mustang-Validator (`java -jar Mustang-CLI.jar --action validate --source …`) |
| Prüfung | `src/lib/xrechnung-check.ts` | Live-Check (EN 16931 + BR-DE) vor dem Export |
| Nummernkreis | `src/lib/numbering.ts` | Lückenlos je Art & Jahr, Vergabe erst beim Festschreiben |

**Workflow:** Entwurf (frei änderbar, löschbar, ohne Nummer) → *Festschreiben* (Nummer, Bank-Snapshot, gesperrt) → Status offen / bezahlt / überfällig.
Offene Rechnungen gelten nach Fälligkeit automatisch als überfällig.

### Tests

```bash
npm test                 # Vitest: Rechen-, Steuer-, XML-, Nummern- und Validierungslogik (src/**/*.test.ts)
npm run test:watch       # dasselbe im Beobachtungsmodus
npm run test:e2e         # Playwright: kompletter Durchlauf gegen einen Produktions-Build auf einer Wegwerf-Datenbank
UBL_XSD=/pfad/zu/xsd/maindoc/UBL-Invoice-2.1.xsd npm test   # zusätzlich Schema-Validierung via xmllint
```

- **Eigene Testdatenbanken:** Vitest nutzt `storage/db/test.db`, Playwright `storage/db/test-e2e.db` (`src/test/test-db.ts`). Beide werden vor dem Lauf frisch migriert, die Tests legen ihre Daten selbst an, danach wird alles gelöscht. Eine Sperre bricht ab, falls eine URL je auf `database.db` zeigen sollte; die echte Datenbank wird weder gelesen noch vorausgesetzt.
- **Nummernvergabe** (`numbering.test.ts`) läuft gegen die Testdatenbank, inklusive gleichzeitiger Festschreibungen und abgebrochener Transaktionen.
- **E2E** (`e2e/durchlauf.spec.ts`): Login → Kunde → Angebot → Rechnung → XRechnung (gegen den Validator geprüft) → Storno → EÜR → Backup → Abmelden; schlägt bei Konsolenfehlern oder Serverantworten ≥ 500 fehl. Die Testumgebung legt `e2e/prepare.mts` an (nur Firmendaten, kein Demo-Seed), `e2e/teardown.ts` räumt auf. Lokal nutzt Playwright das installierte Chrome, in CI das eigene Chromium (`npx playwright install chromium`).
- **CI** (`.github/workflows/ci.yml`): bei jedem Push und Pull Request auf `main` Lint, Build und Vitest, die Barrierefreiheitsprüfung und der Docker-Build (nur amd64, ohne Hochladen), damit Fehler im Image schon im PR auffallen. Ausgerollt wird erst, wenn auch das Image baut.

Das UBL-2.1-Schema gibt es bei OASIS: `https://docs.oasis-open.org/ubl/os-UBL-2.1/UBL-2.1.zip`.
Für eine vollständige Schematron-Prüfung empfiehlt sich zusätzlich der [KoSIT-Validator](https://github.com/itplr-kosit/validator) (Java).

## E-Rechnungen

**Eingang (Belege):** `/belege/neu` nimmt neben PDF und Bildern XRechnung-XML (UBL und CII) und ZUGFeRD-/Factur-X-PDFs an.
- `src/lib/einvoice.ts` liest beide Syntaxen in ein gemeinsames Modell (Lieferant mit Anschrift, USt-IdNr. und IBAN, Nummer, Daten, Positionen, Steuergruppen, Summen, Zahlung) und rechnet die Summen nach (BR-CO-10/14/15/16). Nur wenn alles aufgeht, zeigt die App „100 % verifiziert ausgelesen“.
- `src/lib/server/einvoice-extract.ts` holt die eingebettete XML aus dem PDF (pdf.js, `factur-x.xml`, `zugferd-invoice.xml`, `xrechnung.xml`).
- Die XML wird am Beleg gespeichert (`Receipt.einvoiceXml`), die Originaldatei bleibt unverändert im Archiv. Die Lieferanten-IBAN hilft im Bankabgleich bei der Zuordnung.
- Ansicht: lesbare Rechnung, XML-Quelltext und bei ZUGFeRD das PDF, umschaltbar.
- Andere XML-Dateien werden abgelehnt. Beispiele: `docs/beispielbelege/xrechnung-wolkenwerk.xml`, `docs/beispielbelege/zugferd-bueromarkt.pdf`.

**Ausgang (Rechnungen):**
- `src/lib/xrechnung-validator.ts` prüft die fertige XML, die der Kunde bekommt: Pflichtfelder nach EN 16931 und XRechnung 3.0, IBAN-Prüfsumme, Leitweg-ID mit Prüfziffer, UN/ECE-Einheiten, Summen- und Steuerregeln, § 19 UStG. Ergebnis im XRechnung-Check der Rechnungsansicht.
- **Versenden:** Dialog mit Versand-Paket (`/api/dokumente/[id]/versandpaket`, ZIP mit `<Nummer>.pdf` und `<Nummer>.xml` aus dem Archiv) und fertigem E-Mail-Text zum Kopieren (`src/features/documents/email-text.ts`).
- Der Validator ersetzt nicht den offiziellen KoSIT-Validator (Schematron). Für Behörden-Portale im Zweifel zusätzlich dort prüfen.

## Mehrteilige Angebote & YAML-Import

Gliederung (Teile → Abschnitte) als JSON in `Document.structure` (`src/features/documents/structure.ts`), Positionen
verweisen über `DocumentItem.section` auf die Abschnittskennung. `DocumentItem.estimate` markiert unverbindliche
Richtwerte, `quantityMax` die Obergrenze einer Spanne. `lib/calc.ts` rechnet Richtwert-Zeilen, lässt sie aber aus allen
Summen heraus. Vorschau und PDF zeichnen Teile, Abschnitte und Abschnittsabschluss aus dem Render-Modell.
YAML-Import: Parser `src/lib/quote-yaml.ts` (rein, getestet), Server-Actions `src/features/documents/yaml-import.ts`,
Format in [`docs/angebot-yaml.md`](./angebot-yaml.md). Teilrechnung: `convertQuoteToInvoice(id, sections)`.
Angebote mit Gliederung erscheinen als Leistungsangebot: Modell `src/features/templates/proposal-model.ts`, Vorschau
`proposal-blocks.tsx`, PDF `pdf-proposal.tsx`. Pauschal-Abschnitte (`mode: "flat"`) werden in der Teilrechnung zu einer Position.

## Abos, Mahnwesen, Steuer-Paket

**Wiederkehrende Rechnungen** (`/rechnungen/abos`, Modell `RecurringInvoice`): Im Rechnungs-Editor unter `⋯ → Als wiederkehrende Rechnung speichern`. Gespeichert werden Kunde, Vorlage, Positionen und Texte (JSON) plus Rhythmus (monatlich, quartalsweise, jährlich), nächster Stichtag, optionales Ende und „automatisch festschreiben“. Fällige Abos zeigt ein Banner auf Dashboard und Rechnungsliste; „Jetzt erstellen“ erzeugt je verpasstem Stichtag eine Rechnung mit heutigem Rechnungsdatum, Leistungszeitraum = Abrechnungsperiode und frischer Kundenanschrift. Platzhalter `{monat}`, `{quartal}`, `{jahr}`, `{zeitraum}`. Die Nummer vergibt wie immer das Festschreiben. Logik: `src/lib/recurring.ts`, `src/features/recurring/*`.

**Mahnwesen** (Modell `DunningNotice`): Bei überfälligen Rechnungen zeigt die Detailansicht die Karte „Mahnwesen“. Stufe 1 Zahlungserinnerung (kostenlos), Stufe 2 1. Mahnung, Stufe 3 letzte Zahlungsaufforderung; Gebühren und Frist unter *Einstellungen → Dokumente & Nummern → Mahnwesen*. Jede Mahnung wird als PDF im Vorlagen-Design erzeugt (Bezug auf die Rechnung, Teilzahlungen, frühere Gebühren) und unter `storage/archive/` mit SHA-256 abgelegt; Mahntext zum Kopieren für den Versand per E-Mail. Logik: `src/lib/dunning.ts`, `src/features/dunning/*`. Verzugszinsen (§ 288 BGB) und die 40-€-Pauschale werden nicht berechnet.

**Steuer-Paket** (`/api/berichte/steuerpaket?jahr=…&zeitraum=…`, Knopf unter *Berichte*): ZIP im Aufbau der Ablage (`src/features/reports/ablage.ts`, gemeinsam mit dem DATEV-Export mit Belegen): `01_Einnahmen/Rechnungen|Stornos|XRechnung/` (nach Rechnungsdatum, PDF und XML getrennt, aus dem Archiv), `02_Ausgaben/JJJJ-MM/` (verbuchte Belege nach Belegdatum, `JJJJ-MM-TT_Nummer_Lieferant_BruttoEUR.ext`, Originaldateien; die Nummer ist dieselbe wie im DATEV-Belegfeld 1), `Übersicht.csv` (jede Datei mit Pfad), `03_Auswertung/` (EÜR als PDF/CSV, Buchungsjournal mit SKR03-Konten, bei Regelbesteuerung UStVA, `LIESMICH.txt` mit fehlenden Dateien). ZIP ohne Abhängigkeit (`src/lib/zip.ts`, UTF-8-Dateinamen).

## Belege & OCR

| Baustein | Datei | Aufgabe |
|---|---|---|
| Upload | `src/app/api/belege/route.ts` | Magic-Byte-Prüfung, SHA-256, Duplikaterkennung, max. 15 MB |
| Ablage | `src/lib/server/receipt-storage.ts` | `storage/uploads/receipts/JJJJ/MM/<uuid>` – **nicht** in `/public` (vertraulich; Next liefert Laufzeit-Uploads aus `/public` nicht aus) |
| Text | `src/lib/pdf-text-core.ts` | Digitale PDFs: Textebene via pdf.js (exakt, ohne OCR) |
| Fotos | `src/lib/receipt-image.ts` | Im Browser: Zettel im Foto finden, ausschneiden, Tisch daneben weiß, Schatten ausgleichen, auf ~1200 px Breite (Kassenzettel) bzw. 2000 px skalieren |
| OCR | `src/lib/server/ocr.ts` | tesseract.js (Deutsch + Englisch), offline aus `@tesseract.js-data/*` |
| Parser | `src/lib/receipt-parser.ts` | Lieferant, Datum, Belegnummer, Brutto/Netto/USt inkl. mehrerer Steuersätze, SKR03-Vorschlag |
| Viewer | `src/features/receipts/document-viewer.tsx` | pdf.js-Canvas bzw. Bild, Zoom, Einpassen, 90°-Drehung |

Gescannte PDFs werden im Browser zu PNG gerendert, Fotos (JPEG, PNG, WebP) aufbereitet, beides dann serverseitig erkannt. Gespeichert wird immer das unveränderte Original.
Erkennung an Fotos nachmessen: `npx tsx scripts/ocr-fotos.mts` erzeugt künstliche Handyfotos langer Kassenzettel (dunkler, grauer, heller Tisch, Schatten) und vergleicht Foto direkt mit Aufbereitung.
Beispielbelege zum Ausprobieren: `docs/beispielbelege/`.

## DATEV-Export

`/api/export/datev?art=rechnungen|belege&von=JJJJ-MM-TT&bis=JJJJ-MM-TT` erzeugt einen Buchungsstapel (EXTF 700, SKR03, Windows-1252).
Berater- und Mandantennummer sowie Ist-/Soll-Versteuerung werden in den Einstellungen gepflegt.
**Kontierung vor dem ersten Import mit der Steuerkanzlei abstimmen** (Erlös-/Aufwandskonten, Personenkonten, Zahlungsbuchungen).

## Zeiterfassung, Projekte & Leistungen

| Baustein | Datei | Aufgabe |
|---|---|---|
| Stoppuhr | `src/features/time/top-bar-timer.tsx` | Globale Stoppuhr in der Top-Bar, Zustand in `localStorage` (tab-übergreifend), speichert beim Stoppen |
| Dauer | `src/lib/duration.ts` | „2,5h“, „02:30“, „90m“, „1h 30m“ → Minuten |
| Abrechnung | `src/lib/time-billing.ts` | Zeiten → Positionen (nach Leistung / Projekt / einzeln, getrennt nach Stundensatz), Einheit HUR |
| Stundensatz | `src/features/time/rates.ts` | manuell > Projekt > Leistung > Firmen-Standard |
| Projekte | `src/features/projects/*` | Budget in Stunden oder Euro, Fortschritt (≥ 80 % Warnung, ≥ 100 % überschritten) |
| Katalog | `src/features/services/*` | `/einstellungen/leistungen`, Übernahme per Klick in Angebote & Rechnungen |

**Abrechnungsstatus:** Zeiten werden beim Anlegen bzw. Speichern eines Rechnungsentwurfs mit diesem verknüpft (`invoiced = true`).
Wird der Entwurf gelöscht, sind die Zeiten automatisch wieder offen. Ein Storno gibt sie frei und merkt sich die Rechnung
(`cancelledInvoiceId`), die korrigierte Rechnung belegt sie darüber wieder. Abgerechnete Zeiten sind gegen Änderungen gesperrt.

**Nummern:** `[FIRMENKÜRZEL]-R-JJJJMMTT-0001` (Rechnung), `-A-` (Angebot), `-S-` (Stornorechnung), z. B. `ABC-R-20261112-0001`.
Firmenkürzel (2–3 Großbuchstaben, Vorschlag aus dem Firmennamen) und Vorlagen stehen unter *Einstellungen → Dokumente & Nummern*; Logik in
`src/lib/number-format.ts` (Platzhalter `{COMPANY}`, `{CUSTOMER}`, `YYYY`, `YY`, `MM`, `DD`, `{SEQ3}`–`{SEQ6}`) und `src/lib/numbering.ts`.
Jede Dokumentart hat einen globalen, fortlaufenden Zähler (`NUM:INVOICE`, `NUM:QUOTE`, `NUM:CANCELLATION`), der nie zurückgesetzt wird: `EM-R-20261113-0001`, `EM-R-20261114-0002`, … Beim ersten Festschreiben nach dem Update übernimmt er den Stand aus den bereits vergebenen Nummern. Vergeben wird erst beim
Festschreiben, in derselben Transaktion; die Nummer steht sofort fest, ohne Kundenkürzel. Bankabgleich und ⌘K-Suche erkennen
Nummern auch ohne Trennzeichen (`ABC R 20261112 0001`, `abcr202611120001`).

## Zahlungen & Teilzahlungen

| Baustein | Datei | Aufgabe |
|---|---|---|
| Status | `src/lib/payments.ts` | Offen / Teilbezahlt / Bezahlt ausschließlich aus Σ Zahlungen (cent-genau), inkl. Überzahlung |
| Sync | `src/features/payments/sync.ts` | Leitet `status`, `paidAmount`, `paidAt` nach jeder Änderung in derselben Transaktion ab |
| Verbuchung | `src/features/payments/actions.ts` | `recordPayment` / `deletePayment`; `bankTransactionId` ist eindeutig (keine Doppelbuchung) |
| Zuordnung | `src/lib/payment-matching.ts` | Vorschläge für Bankumsätze: Volltilgung, Teilzahlung, Überzahlung (Nummer, Betrag, Name) |

- **Dashboard „Offene Forderungen“** zählt nur noch Restbeträge; teilbezahlte Rechnungen bleiben nach Fälligkeit „Teilbezahlt“, zählen aber als überfällig.
- **Ist-Versteuerung:** USt wird anteilig je Zahlungseingang im Voranmeldungszeitraum angesetzt.
- **DATEV:** jede Zahlung eine Buchung (1200 Bank bzw. 1000 Kasse an Debitor).

## GoBD: Festschreibung & Storno

- **Unveränderbarkeit auf Datenbankebene:** Trigger (Migration `gobd_immutability`) verhindern Änderungen an Inhalt,
  Beträgen, Positionen, Nummer und Steuerstatus festgeschriebener Dokumente sowie deren Löschung. Änderbar bleiben
  Status, Zahlungsfelder und die *einmalige* Archivierung.
- **Revisionssicheres Archiv:** Beim Festschreiben werden PDF (bei gültiger E-Rechnung als ZUGFeRD, `archivedPdfZugferd`) und XRechnung unter `storage/archive/JJJJ/` abgelegt
  (SHA-256 am Dokument). Downloads liefern ausschließlich das Archiv; bei abweichender Prüfsumme → Fehler 500.
- **Steuerstatus-Snapshot:** `Document.smallBusiness` hält fest, ob als Kleinunternehmer ausgestellt wurde.
  Darstellung, XRechnung und DATEV richten sich danach – nicht nach der heutigen Einstellung.
- **Stornorechnung:** `createCancellation` erzeugt `[FIRMENKÜRZEL]-S-JJJJMMTT-0001` mit negierten Mengen,
  Bezug über `sourceDocumentId`, XRechnung Typ 384 mit `BillingReference`. Original → „Storniert“, Zeiten werden freigegeben.
  Umsatz/USt: Original im Monat der Ausstellung, Storno im Monat des Stornos (§ 17 UStG) → Saldo 0.

> ⚠️ **Migrationen an `Document`/`DocumentItem`:** Prisma baut Tabellen unter SQLite für manche Änderungen neu auf
> (DROP + RENAME). Das scheitert an den GoBD-Triggern. Neue Spalten daher per `ALTER TABLE … ADD COLUMN` von Hand
> migrieren oder die Trigger in der Migration vorher entfernen und danach neu anlegen (Vorlage: `gobd_immutability`).
> Bei einem Wechsel auf PostgreSQL die Trigger als PL/pgSQL neu formulieren.

`STORAGE_DIR` setzt den Ablageort für Uploads, Archiv und Cache (Standard `./storage`, siehe „Datenablage“).

## Bankabgleich

`/bankabgleich` importiert Kontoauszüge und ordnet Umsätze offenen Rechnungen (Eingänge) bzw. offenen Belegen (Ausgänge) zu.

- **Formate:** CAMT.053 (XML, alle Versionen, auch mit Namespace-Präfix; Sammelbuchungen werden in Einzelumsätze aufgeteilt, nur gebuchte Einträge `BOOK`) sowie CSV, fest eingebaut für Sparkasse, Volksbank/VR, ING, DKB, Commerzbank, Deutsche Bank, Fyrst, Postbank, comdirect, N26, Kontist, Qonto, Vivid, Holvi, Revolut Business, Wise und PayPal. Die CSV-Erkennung läuft über Spaltennamen und nicht über feste Positionen: `autoMapping()` in `src/lib/bank-import/csv.ts` erzeugt eine Spaltenzuordnung (`CsvMapping`), gelesen wird immer über `parseCsvWithMapping()`. Unbekannte Formate ordnet man in `mapping-dialog.tsx` selbst zu (Vorschau im Browser mit demselben Leser); als `BankProfile` gemerkt, erkannt an der normalisierten Kopfzeile (`headerSignature`). Logik in `src/features/bank/import.ts`, Route `/api/bankabgleich/import` (Felder `layout`, `profileName`, `replaceImportId`). Erkannt werden UTF-8 und Windows-1252, `;`/`,`, deutsche und englische Zahlenformate, Soll/Haben-Kennzeichen und getrennte Soll-/Haben-Spalten. Vorgemerkte Umsätze werden übersprungen. Nur EUR, max. 5 MB.
- **Duplikate:** Jeder Umsatz bekommt einen Hash (Datum, Betrag, IBAN, Name, Zweck, Vorkommen in der Datei). Ein erneuter Import derselben Datei bzw. überlappender Zeiträume legt also nichts doppelt an.
- **Trefferstufen** (`src/lib/payment-matching.ts`): 100 % = Nummer im Verwendungszweck **und** Betrag = offener Betrag · 80 % = Betrag gleich **und** Name ähnlich · 70 % Teilzahlung mit Nummer · 60 % Nummer, Betrag zu hoch · 50 % Teilzahlung über Namen · 40 % nur Betrag. Zahlungen mehr als 3 Tage vor dem Rechnungsdatum werden abgewertet. „sichere Treffer zuordnen“ übernimmt nur eindeutige Treffer.
- **Bestätigen** legt bei Rechnungen eine Zahlung mit dem Buchungsdatum an (Teilzahlung → „teilweise bezahlt“). Bei Belegen wird `paidAt` gesetzt. **Zuordnung aufheben** löscht diese Zahlung wieder.
- **Beispieldateien** passend zu den Demo-Daten liegen unter `docs/beispielumsaetze/`.
- Die CSV-Varianten der Banken sind mit selbst erstellten Beispielen getestet. Spaltenbezeichnungen können je nach Bank und Exportart abweichen. In dem Fall lässt sich ein Alias in `src/lib/bank-import/csv.ts` ergänzen.

## Berichte (`/berichte`)

Rechenkern in `src/lib/reports.ts` (reine Funktionen, Tests in `src/lib/__tests__/reports.test.ts`), Daten aus `src/features/reports/queries.ts`. Zeitraum über die URL: `?bericht=ustva|euer&jahr=2026&zeitraum=J|Q1…Q4|M01…M12`.

- **Steuerprofil** (Einstellungen → Steuern): Kleinunternehmer (§ 19 UStG) oder Regelbesteuerung mit Ist-/Soll-Versteuerung. Festgeschriebene Rechnungen behalten ihren Status (`Document.smallBusiness`). Im Kleinunternehmer-Fall schreibt die XRechnung Kategorie `E` mit „Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG“.
- **Umsatzsteuer, Kleinunternehmer:** Umsatzgrenzen nach § 19 Abs. 1 UStG (ab 2025): 25.000 € Vorjahr, 100.000 € laufendes Jahr, gemessen an vereinnahmten Entgelten (netto). Warnung ab 80 %.
- **Umsatzsteuer, Regelbesteuerung:** Kz 81/86 (volle Euro, abgerundet; Steuer aus der abgerundeten Grundlage wie in ELSTER), Kz 48/41/43/21/60/87/45 für 0-%-Umsätze, Kz 66 Vorsteuer nach Belegdatum (§ 15 UStG), Reverse-Charge-Bezüge Kz 46/47 bzw. 84/85 und 67 aus `Receipt.reverseCharge` (immer 19 %, nach Belegdatum), Kz 83. Ist-Versteuerung nach Zahlungseingang (anteilig bei Teilzahlungen), Soll nach Rechnungsdatum. Datei für den XML-Import in Mein ELSTER in `src/lib/elster/` (nur Nutzdaten `<Anmeldungssteuern>`, ISO-8859-15, Steuernummer ins 13-stellige Bundesschema nach Bundesland, Kz 10 bei Berichtigung).
- **EÜR:** Zufluss-/Abflussprinzip (§ 11 EStG). Einnahmen = Zahlungseingänge, Stornos mit Vorzeichen; Ausgaben = verbuchte Belege nach Zahlungsdatum, gruppiert nach SKR03. Kleinunternehmer: Ausgaben brutto. Regelbesteuerung: Einnahmen netto + vereinnahmte USt (Zeile 17), Ausgaben netto + gezahlte Vorsteuer (Zeile 58, bis 2025 Zeile 57; `euerVatRows`). Bewirtung (4650) zu 70 % abziehbar. Vorjahresvergleich für denselben Zeitraum.
- **Drill-down & Export:** Jede Zeile und Kennzahl öffnet die Einzelbelege. Export als PDF und CSV über `/api/berichte/export?…&format=pdf|csv`.
- **Nicht enthalten:** Abschreibungen (AfA), Privatanteile, Einlagen, Berichtigungen nach § 17 UStG.

## Globale Suche (⌘K / Strg+K)

Die Befehlspalette (`src/components/layout/command-search.tsx`) öffnet sich über die Suchleiste in der Kopfzeile oder mit ⌘K bzw. Strg+K.

- **Leeres Suchfeld:** Schnellaktionen (neue Rechnung, neues Angebot, Beleg hochladen, Timer starten, neuer Kunde) und Navigation.
- **Echtzeitsuche** über `GET /api/search?q=…` (`src/features/search/queries.ts`), entprellt, veraltete Anfragen werden abgebrochen:
  - **Rechnungen, Angebote, Stornos:** Nummer, Kunde, Kürzel, Betreff oder Betrag.
  - **Kunden & Projekte:** Firmen-/Kontaktname, Kürzel, Kundennummer, Projektname.
  - **Belege:** Lieferant, Belegnummer, Dateiname oder Betrag.
- **Beträge** werden in allen gängigen Schreibweisen erkannt (`1.144,49`, `1144.49`, `97,97 €`). Ganze Zahlen wie `5057` finden 5.057,00 bis 5.057,99 € (`src/lib/search.ts`).
- **Enter oder Klick** navigiert zum Treffer und schließt die Palette. Kunden und Projekte führen auf ihre Seiten `/kunden/<id>` und `/projekte/<id>`. Ältere Links (`/kunden?tab=projekte`, `/kunden/projekte/<id>`) leiten weiter.
- **Groß-/Kleinschreibung:** SQLite ignoriert sie nur bei ASCII-Buchstaben. „öko“ findet „Öko“ also nicht. Mit PostgreSQL wäre das über `mode: "insensitive"` lösbar.

## Mit Claude Code arbeiten

`CLAUDE.md` hält die Regeln und eine Landkarte des Projekts kurz fest. Unter `.claude/agents/` liegen schmale Helfer, die viel Ausgabe vom Hauptgespräch fernhalten: `runner` (Prüfläufe, Haiku), `ci-watcher` (auf GitHub-Läufe warten, Haiku), `scout` (Code finden, Haiku), `ui-check` (Bildschirmfotos bei 390 und 1440 px prüfen, Sonnet) und `reviewer` (Diff gegen die Projektregeln, Sonnet). Wiederkehrende Abläufe stehen als Skills unter `.claude/skills/`: `release`, `neue-anleitung`, `migration`. Private Hinweise zur eigenen Instanz gehören in `CLAUDE.local.md` (nicht eingecheckt).
