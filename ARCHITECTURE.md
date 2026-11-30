# Architektur

Zuletzt überarbeitet mit Version 0.80.1 (30.11.2026). Dieses Dokument beschreibt, wie quittiert technisch aufgebaut ist und warum: Datenmodell, GoBD-Schutz, E-Rechnung, Betrieb. Wo welcher Code liegt und wie man daran arbeitet, steht in [`docs/entwicklung.md`](./docs/entwicklung.md). Was die App kann, steht in [`FEATURES.md`](./FEATURES.md), was sich wann geändert hat in [`CHANGELOG.md`](./CHANGELOG.md), die Datensicherung in [`docs/backup.md`](./docs/backup.md), das Angebotsformat in [`docs/angebot-yaml.md`](./docs/angebot-yaml.md).

## 1. Überblick

Eine Ein-Personen-Buchhaltung für Freelancer und Kleinstunternehmen: Angebote, Rechnungen, Belege mit OCR, Zeiterfassung, Bankabgleich, Steuerberichte. Es gibt genau einen Nutzer und genau eine Firma. Die App ist ein einziger Next.js-Prozess mit SQLite-Datei und Dateiablage auf einem Volume. Es gibt keinen separaten API-Server und keine Queue; einziger Hintergrundauftrag ist ein Timer für die Sicherung nach Zeitplan (`src/instrumentation.ts`).

```
Browser ── Next.js (App Router, Server Actions, Route Handlers)
              ├─ src/features/*   Fachmodule (Actions, Queries, UI)
              ├─ src/lib/*        reine Logik (Berechnung, XML, Parser), ohne Datenbank
              ├─ Prisma 7 + better-sqlite3 ── storage/db/database.db
              └─ storage/         uploads, archive (GoBD), cache, Auto-Backups
```

Leitlinie im Code: Fachlogik steht in `src/lib` als reine, getestete Funktionen. Alles mit Datenbank oder Dateizugriff liegt in `src/features/*` oder `src/lib/server` und ist mit `server-only` geschützt.

## 2. Tech-Stack

| Bereich | Technik |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui (Radix), lucide-react, sonner, recharts, cmdk |
| Datenbank | SQLite über Prisma 7 mit `@prisma/adapter-better-sqlite3`, Client in `src/generated/prisma` |
| Beträge | `decimal.js` in `lib/calc.ts` und `lib/payments.ts`, `Decimal` in der Datenbank |
| PDF | `@react-pdf/renderer` (Dokumente, Mahnungen, Berichte), Schriften über `@fontsource/*` |
| E-Rechnung | `xmlbuilder2` (Erzeugen und Lesen), eigener Validator |
| OCR und PDF lesen | `tesseract.js` (Sprachpakete deu/eng), `pdfjs-dist` (Textebene, eingebettete XML) |
| Angebots-Import | `js-yaml`, Validierung mit `zod` |
| Anmeldung | `jose` (verschlüsselte Sitzung als JWE), scrypt aus dem Node-Kern |
| Tests | Vitest (Unit und `*.db.test.ts` gegen eigene Test-Datenbank), Playwright (E2E, mobil) |
| Betrieb | Docker-Image `ghcr.io/dirkschmid/quittiert`, Fly.io (Frankfurt, App-Name in `.env.fly` bzw. Variable `FLY_APP`, Volume `buchhaltung_daten`, der Name stammt aus der Zeit vor quittiert), alternativ NAS-Skripte |
| CI | GitHub Actions: `ci.yml` (Lint, Prüfung auf persönliche Daten, Build, Tests, Barrierefreiheit; Deploy nur in privaten Repositories), `backup.yml` (nächtliche Sicherung, nur privat), `release.yml` (Docker-Image und Release je Tag), `pages.yml` (Landingpage) |

Hinweis aus `AGENTS.md`: Die Next.js-Version weicht von älteren Versionen ab. Vor Änderungen am Framework-Code die Doku in `node_modules/next/dist/docs/` lesen.

## 3. Verzeichnisstruktur

| Pfad | Inhalt |
|---|---|
| `src/app/(app)/(main)/` | Seiten: Dashboard, Rechnungen, Angebote, Altbelege, Kunden, Belege, Bankabgleich, Zeiterfassung, Berichte, Vorlagen, Einstellungen, Regeln |
| `src/app/api/` | Route Handlers: `dokumente/[id]/{pdf,xrechnung,versandpaket,mahnungen}`, `belege`, `bankabgleich/import`, `berichte/{export,steuerpaket}`, `export/datev`, `files/[...path]`, `system/backup`, `search` |
| `src/features/` | Fachmodule: `documents`, `templates`, `conditions`, `customers`, `projects`, `services`, `payments`, `bank`, `receipts`, `assets`, `mileage`, `recurring`, `dunning`, `time`, `reports`, `tax-reserve`, `limits`, `export`, `calendar`, `ai-access`, `settings`, `setup`, `system`, `decisions`, `dashboard`, `search`, `navigation` |
| `src/lib/` | Reine Logik: `calc`, `numbering`, `number-format`, `xrechnung`, `xrechnung-check`, `xrechnung-validator`, `einvoice`, `payments`, `payment-matching`, `dunning`, `recurring`, `reports`, `tax-reserve`, `datev`, `skr03`, `receipt-parser`, `quote-yaml`, `legacy-import`, `bank-import/` |
| `src/lib/server/` | Dateisystem und Server-Helfer: `storage-root`, `document-archive`, `receipt-storage`, `logo-storage`, `einvoice-extract`, `ocr` |
| `src/lib/auth/` | `session`, `password`, `local-auth` (Zugang aus dem Einrichtungs-Assistenten), `backup-token` |
| `src/proxy.ts` | Zugangsschutz für alle Seiten und `/api/*` |
| `prisma/` | `schema.prisma`, Migrationen (von Hand geschrieben, angewendete werden nie geändert), Seeds |
| `scripts/` | `safe-migrate.js`, Deploy- und NAS-Skripte, Backup-Verschlüsselung |
| `storage/` | Laufzeitdaten (nicht im Repository): `db/`, `uploads/receipts`, `uploads/logos`, `archive/`, `cache/`, `config/` (Zugang, Kalender-Schlüssel, Sicherung nach Zeitplan; nicht Teil der Sicherung) |
| `e2e/` | Playwright-Tests mit eigener Datenbank und eigenem Speicher |

### Bewegung

Zeiten und Kurven stehen als Variablen in `src/app/globals.css` (`--dur-fast`, `--dur-base`, `--dur-slow`, `--ease-out`). Seitenwechsel: `src/app/(app)/template.tsx` (startet je Navigation neu, Klasse `.page-enter`). Skeleton zu Inhalt: `src/components/reveal.tsx` (Suspense mit React `ViewTransition`). Zahlen: `src/components/animated-currency.tsx`. Am Ende von `globals.css` schaltet `prefers-reduced-motion` alles ab, JavaScript-Animationen fragen `src/lib/use-reduced-motion.ts`. Regel: nur Transparenz und Verschiebung animieren, nichts über 300 ms bei Aktionen.

## 4. Datenbankschema (Prisma)

Datei: `prisma/schema.prisma`. Provider SQLite. Das Schema ist bewusst portabel gehalten (keine SQLite-Sonderfunktionen), die GoBD-Trigger sind es nicht (siehe Abschnitt 5).

### 4.1 Beziehungen

```mermaid
erDiagram
  CompanySettings ||--o| NumberSequence : "Zähler je Dokumentart"
  Customer ||--o{ Document : hat
  Customer ||--o{ Project : hat
  Customer ||--o{ TimeEntry : hat
  Customer ||--o{ RecurringInvoice : hat
  DocumentTemplate ||--o{ Document : "Layout"
  DocumentTemplate ||--o{ RecurringInvoice : "Layout"
  Document ||--|{ DocumentItem : Positionen
  Document ||--o{ Payment : Zahlungen
  Document ||--o{ DunningNotice : Mahnungen
  Document ||--o{ BankTransaction : "zugeordnet"
  Document ||--o{ TimeEntry : "abgerechnet"
  Document }o--o| Document : "source: Angebot, Rechnung, Storno"
  RecurringInvoice ||--o{ Document : erzeugt
  Project ||--o{ TimeEntry : enthält
  ServiceItem ||--o{ TimeEntry : "Leistung"
  BankImport ||--o{ BankTransaction : enthält
  Receipt ||--o{ BankTransaction : "zugeordnet"
```

Löschverhalten: Beziehungen auf Kunden, Zahlungen, Mahnungen und Bankumsätze sind `onDelete: Restrict`. Es lässt sich also nichts löschen, woran Belege hängen. Kunden werden deshalb archiviert (`archivedAt`). `DocumentItem` hängt per `Cascade` am Dokument, ein Entwurf nimmt seine Positionen beim Löschen mit.

### 4.2 Modelle

| Modell | Zweck |
|---|---|
| `CompanySettings` | Singleton (`id = 1`): Firmen- und Steuerdaten, Bank, Standardwerte, Nummernvorlagen, Mahngebühren, Stundensätze, Steuer-Rücklage, Wochenlimit |
| `NumberSequence` | Zähler je Dokumentart (Schlüssel `NUM:INVOICE`, `NUM:QUOTE`, `NUM:CANCELLATION`) |
| `Customer` | Kunde mit Kundennummer, Kürzel, Sprache, Reverse-Charge-Flag, Leitweg-ID, Käuferreferenz |
| `DocumentTemplate` | Design und Layout, Texte, Fußzeile, Logo |
| `Document` | Angebot, Rechnung, Gutschrift oder Storno (`DocumentType`), Status (`DocumentStatus`), Summen, Käufer-Snapshot, E-Rechnungsfelder, Archivverweise |
| `DocumentItem` | Position mit Menge, Einheit (UN/ECE), Preis, Steuersatz und -kategorie, Abschnitt, Richtwert-Flag |
| `Payment` | Voll- und Teilzahlungen, optional mit eindeutigem Verweis auf einen Bankumsatz |
| `DunningNotice` | Zahlungserinnerung und Mahnungen (Stufe 1 bis 3) mit archiviertem PDF |
| `RecurringInvoice` | Abo: Rhythmus, nächster Stichtag, Rechnungsinhalt als JSON |
| `Receipt` | Eingangsbeleg: Datei mit SHA-256, OCR-Ergebnis, bei E-Rechnungen die Original-XML, SKR03-Konto |
| `BankImport`, `BankTransaction` | Kontoauszug-Import, Umsätze mit Fingerabdruck (`hash`, eindeutig) gegen Doppelimport |
| `Project`, `ServiceItem`, `TimeEntry` | Zeiterfassung mit Sätzen, Budget und Abrechnung in Rechnungen |
| `VatPayment` | Zahlung ans Finanzamt oder Erstattung (EÜR Zeile 58 bzw. 18), optional mit eindeutigem Verweis auf einen Bankumsatz, Fälligkeit und änderbarem Zuordnungsjahr (10-Tage-Regel) |
| `VatFiling` | Abgegebene Voranmeldung: gemeldete Werte je Zeitraum, jede Abgabe als neue Version (Erstmeldung, Berichtigungen). Unveränderbar (Trigger) |
| `TaxReserveYear` | Von Hand gepflegter Betrag, den du pro Jahr für Steuern zurückgelegt hast |
| `Asset` | Anlagenverzeichnis: gekauft oder aus dem Privatvermögen eingelegt, mit Nutzungsdauer; die AfA rechnet `lib/depreciation.ts` monatsgenau aus den Eingaben |
| `MileageTrip` | Betriebliche Fahrt mit Kilometerpauschale; mit Eigenbeleg festgeschrieben (Trigger) |
| `ConditionBlock` | Textbaustein für Konditionen in Angeboten und Rechnungen, mit englischer Fassung |
| `ChangeLog` | Änderungsprotokoll (GoBD) für verbuchte Belege, Zahlungen und Umsatzsteuer-Zahlungen. Unveränderbar (Trigger) |
| `AiAccess` | KI-Zugang per MCP: je Assistent ein Schlüssel, gespeichert nur als SHA-256-Hash |

Aufzählungen: `DocumentType`, `DocumentStatus` (`DRAFT`, `OPEN`, `ACCEPTED`, `REJECTED`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `CANCELLED`), `CustomerType`, `TaxationMethod` (`IST`, `SOLL`), `VatPeriod`, `PaymentMethod`, `BankTransactionStatus`, `ReceiptStatus`, `RecurringInterval`, `ProjectStatus`, `BudgetType`, Layout-Aufzählungen.

### 4.3 Entwurfsentscheidungen im Schema

- **Snapshots statt Verweise.** Ein Dokument speichert Käuferanschrift (`buyer*`), Verkäufer-Bankdaten (`sellerIban`, `sellerBic`, `sellerAccountName`) und `smallBusiness` zum Zeitpunkt des Festschreibens. Spätere Änderungen an Kunde oder Einstellungen verändern alte Rechnungen nicht.
- **Summen redundant gespeichert** (`netTotal`, `taxTotal`, `grossTotal`), damit festgeschriebene Beträge nie neu berechnet werden müssen. `paidAmount` und `paidAt` sind aus den Zahlungen abgeleitet.
- **Nummer erst beim Festschreiben.** `Document.number` ist `@unique` und für Entwürfe `null`.
- **JSON in Textspalten:** `Document.structure` (Teile, Abschnitte, Konditionen mehrteiliger Angebote, siehe `features/documents/structure.ts`), `RecurringInvoice.draft` (Rechnungsinhalt des Abos), `Receipt.taxLines` und `ocrDetected`. Das Schema dieser JSON-Felder steht im Code (zod), nicht in Prisma.
- **Richtwerte, Optionen, laufende Kosten** sind keine eigenen Tabellen. Position und Abschnitt tragen sie über `DocumentItem.estimate`, `quantityMax` und die Abschnittsfelder `option`, `cycle`, `amountMax` im `structure`-JSON. Der Grund steht in Abschnitt 7.5.
- **Altbelege** (`legacy = true`): vor der App erstellte Belege mit frei vergebener Nummer und archiviertem Original-PDF.
- **Beträge als `Decimal`.** SQLite speichert sie intern als Zahl. Für PostgreSQL wäre `@db.Decimal(14, 2)` zu ergänzen.

## 5. GoBD: Unveränderbarkeit

Der Schutz hat vier Schichten, damit er nicht von einer vergessenen Prüfung in der Oberfläche abhängt.

### 5.1 Datenbank-Trigger (Kern)

Migration `20261111224304_gobd_immutability`, später dreimal um neue Spalten erweitert (`smallBusiness`, `structure`, `language`). In SQLite sind sie als `BEFORE UPDATE/DELETE/INSERT`-Trigger angelegt:

| Trigger | Wirkung |
|---|---|
| `gobd_document_no_update` | Sobald `finalizedAt` gesetzt ist, bricht jeder `UPDATE` ab, der eines der gesperrten Felder ändert: Typ, Nummer, `finalizedAt`, alle Daten (Rechnung, Leistung, Fälligkeit, Gültigkeit), Betreff, Texte, Währung, Kunde, alle `buyer*`-Felder, Vorlage, Summen, Steuerbefreiungstext, alle E-Rechnungsfelder, Verkäufer-Bankdaten, `smallBusiness`, `structure`, `language` |
| `gobd_document_no_delete` | Festgeschriebene Dokumente lassen sich nicht löschen |
| `gobd_item_no_insert`, `_update`, `_delete` | Positionen eines festgeschriebenen Dokuments lassen sich weder anlegen noch ändern noch löschen |

Fehlermeldung bei Verstoß: "GoBD: Festgeschriebenes Dokument ist unveränderbar, Korrektur nur per Stornorechnung".

Bewusst weiter änderbar bleiben nur: `status`, `paidAmount`, `paidAt`, `sentAt`, `acceptedAt`, `updatedAt` sowie die Archivfelder, und diese nur einmalig. Ist `archivedPdfSha256` oder `archivedXmlSha256` einmal gesetzt, sind Pfad und Hash gesperrt.

Weitere Trigger mit derselben Wirkung schützen `VatFiling` (abgegebene Voranmeldungen), `ChangeLog` (Änderungsprotokoll) und festgeschriebene `MileageTrip` (Fahrten mit Eigenbeleg).

Nicht von den Triggern erfasst (Stand heute): `legacy`, `sourceDocumentId`, `recurringInvoiceId`, `Payment`, `DunningNotice`, `Receipt`, `TimeEntry`. Für Belege gilt der Schutz über Hash und Dateiablage (5.3), nicht über Trigger. Die Trigger sind SQLite-Syntax. Bei einem Wechsel auf PostgreSQL müssen sie als PL/pgSQL neu geschrieben werden.

### 5.2 Festschreiben als Transaktion

`finalizeDocument` in `features/documents/actions.ts`:

1. Pflichtangaben prüfen (`requirements.ts`), bei Lücken Fehler mit markierten Feldern.
2. In einer Transaktion: Nummer vergeben, `status = OPEN`, `finalizedAt`, `sentAt` setzen, `smallBusiness` und Bankdaten des Verkäufers als Snapshot speichern, `paymentReference` auf die Nummer setzen.
3. Danach `archiveDocument` (siehe 5.3). Schlägt die Archivierung fehl, bleibt das Festschreiben gültig, das Archiv wird beim ersten Abruf nachgeholt.

Nummernvergabe (`lib/numbering.ts`): Ein globaler Zähler je Dokumentart in `NumberSequence`, hochgezählt innerhalb der Festschreibe-Transaktion. Scheitert sie, verfällt keine Nummer. Entwürfe haben keine Nummer, gelöschte Entwürfe erzeugen daher keine Lücke. Die Nummer entsteht aus einer Vorlage mit Platzhaltern (`lib/number-format.ts`, z. B. `{COMPANY}-R-YYYYMMDD-{SEQ4}`), der Zähler läuft über Tage, Jahre und Kunden weiter. Fehlt der Zähler, wird er aus den vorhandenen Nummern abgeleitet (größerer Wert aus Anzahl und höchstem Zähler).

### 5.3 Revisionssicheres Archiv

`features/documents/archive.tsx` und `lib/server/document-archive.ts`:

- Beim Festschreiben wird die versendete Fassung als PDF erzeugt und unter `storage/archive/<Jahr>/<Nummer>.pdf` abgelegt. Bei Rechnungen und Stornos kommt die XRechnung als `<Nummer>_xrechnung.xml` dazu.
- Geschrieben wird mit `flag: "wx"`, existierende Dateien werden nie überschrieben. Gleicher Inhalt wird wiederverwendet, abweichender Inhalt landet in einer eigenen Datei mit Hash im Namen.
- Der SHA-256-Hash steht in `archivedPdfSha256` und `archivedXmlSha256`. Beim Abruf wird er geprüft. Passt er nicht, kommt ein Fehler (`IntegrityError`, HTTP 500) und nicht die veränderte Datei.
- Die XML wird nur archiviert, wenn der Vorab-Check keine blockierenden Fehler meldet. Sonst bleibt der Export gesperrt, bis der Fehler behoben ist.
- Eingangsbelege liegen unverändert in `storage/uploads/receipts`, mit `fileSha256` in der Datenbank. Bei E-Rechnungen ist die gespeicherte XML (`einvoiceXml`) maßgeblich.

### 5.4 Korrektur nur per Storno

`createCancellation`: legt ein Dokument vom Typ `CANCELLATION` mit negierten Mengen an (Preise bleiben positiv, EN 16931 BR-27), sodass der Saldo exakt 0 ist. Es hat eigene Nummer aus dem Storno-Nummernkreis, verweist über `sourceDocumentId` auf das Original, setzt das Original auf `CANCELLED` und gibt abgerechnete Zeiteinträge wieder frei. Die Stornosumme wird vor dem Speichern gegen das Original geprüft. Entwürfe werden gelöscht (`deleteDraft`), nicht storniert.

Statuswechsel (`setDocumentStatus`): "bezahlt" ist an Zahlungen gebunden. Der Status einer Rechnung wird aus den Zahlungen abgeleitet (`lib/payments.ts`, `features/payments/sync.ts`) und nach jeder Zahlungsänderung in derselben Transaktion synchronisiert.

## 6. E-Rechnung: Export und Import

### 6.1 Export (XRechnung 3.0, UBL 2.1)

| Baustein | Datei | Aufgabe |
|---|---|---|
| Erzeugen | `lib/xrechnung.ts` | `generateXRechnung`: UBL-Invoice nach EN 16931 mit CIUS XRechnung 3.0, Typ 380 (Rechnung) oder 384 (Storno, mit `BillingReference` auf die Originalrechnung). Elementreihenfolge folgt dem UBL-Schema. Beträge kommen ausschließlich aus `lib/calc.ts`. |
| Vorab-Check | `lib/xrechnung-check.ts` | `checkXRechnung` prüft die Eingaben vor dem Erzeugen (EN-16931-Kernregeln, `BR-DE-*`, IBAN, USt-IdNr., Leitweg-ID mit Prüfziffer, Einheiten). Fehler blockieren den Export, Warnungen nicht. |
| Nach-Check | `lib/xrechnung-validator.ts` | `validateXRechnungXml` liest die fertige XML wieder ein (über `lib/einvoice.ts`) und prüft, was tatsächlich in der Datei steht. Kein Ersatz für den KoSIT-Validator, fängt aber die üblichen Ablehnungsgründe ab. |
| Auslieferung | `features/documents/files.ts`, `api/dokumente/[id]/xrechnung` | Liefert die archivierte XML mit Hashprüfung. Fehlt sie, wird sie nach bestandenem Check einmalig erzeugt und archiviert. |
| Versandpaket | `api/dokumente/[id]/versandpaket` | ZIP aus PDF und XML, beides aus dem Archiv, für den manuellen E-Mail-Versand |

Käuferreferenz (BT-10): die Leitweg-ID hat Vorrang vor der freien Käuferreferenz (`resolveBuyerReference`). Die Leitweg-ID ist optional und nur für Behörden nötig. Kleinunternehmer erhalten Kategorie E mit dem Hinweistext nach § 19 UStG, Reverse Charge Kategorie AE mit 0 %. Das PDF ist kein ZUGFeRD-Hybrid: PDF und XML sind zwei getrennte Dateien.

### 6.2 Import (Eingangsrechnungen)

Ablauf in `features/receipts/analyse.ts` beim Analysieren eines hochgeladenen Belegs:

1. `lib/server/einvoice-extract.ts` prüft die Datei. Eine XML-Datei wird direkt gelesen. Bei PDF sucht `pdfjs-dist` eingebettete Anhänge (`factur-x.xml`, `zugferd-invoice.xml`, `xrechnung.xml` bevorzugt) und nimmt die erste, die eine E-Rechnung ist.
2. `lib/einvoice.ts` parst sie syntaxunabhängig: UBL (Invoice, CreditNote) und CII (CrossIndustryInvoice, damit auch ZUGFeRD und Factur-X). Es gibt keine Heuristik, was in der XML steht, wird übernommen, fehlende Felder bleiben leer.
3. `checkEInvoiceTotals` prüft die Rechnung auf innere Widersprüche (Positionssumme, Steuersumme, Netto plus Steuer gleich Brutto, Zahlbetrag, Nummer, Datum).
4. Das Ergebnis füllt den Beleg exakt (Lieferant, USt-IdNr., IBAN für den Bankabgleich, Fälligkeit, Beträge, Steuerzeilen). Die Original-XML wird in `Receipt.einvoiceXml` gespeichert und `einvoiceFormat` gesetzt. Vom Nutzer bereits gesetzte Felder werden nie überschrieben.
5. Ist die XML in einem PDF kaputt, fällt die Analyse auf die Textebene bzw. OCR zurück. Eine reine XML-Datei ohne lesbare E-Rechnung ergibt einen Fehler.

Ohne E-Rechnung: digitale PDFs über die Textebene, gescannte Dokumente über Tesseract, Auswertung mit dem regelbasierten Parser `lib/receipt-parser.ts` (liefert nur sicher erkannte Felder, Kontovorschlag über `lib/skr03.ts`).

## 7. Kritische Geschäftslogik

### 7.1 Berechnung (`lib/calc.ts`)
Einzige Quelle für alle Beträge in Editor, Vorschau, PDF und XRechnung. Kaufmännische Rundung auf 2 Stellen (`ROUND_HALF_UP`), Reihenfolge nach EN 16931: Positionsbetrag, Rabatt, Positionsnetto, USt je Kategorie und Satz auf die Bemessungsgrundlage, dann Summen. Damit sind die Schematron-Regeln BR-CO-10, -13, -14, -15 und BR-S-08 per Konstruktion erfüllt. Positionen mit `estimate = true` werden angezeigt, zählen aber nicht in die Summen.

### 7.2 Zahlungen und Bankabgleich
- `lib/payments.ts`: Status aus der Summe der Zahlungen, cent-genau. Teilzahlung, Überzahlung, "bezahlt am" ist das Datum der Zahlung, die die Summe erreicht.
- `lib/bank-import/`: CAMT.053 (alle Versionen, Sammelbuchungen werden aufgeteilt) und Bank-CSV mit Formaterkennung (Sparkasse, Volksbank, N26, Kontist, Qonto, DKB, Vivid). Doppelte Umsätze verhindert der eindeutige `hash`.
- `lib/payment-matching.ts`: Trefferstufen von 100 (Nummer im Verwendungszweck und Betrag gleich offenem Betrag) bis 40 (nur Betrag). Reine Funktion ohne Datenbank. Eine Zahlung verweist eindeutig auf einen Bankumsatz, damit er nie doppelt verbucht wird.

### 7.3 Mahnwesen (`lib/dunning.ts`)
Drei Stufen: Zahlungserinnerung (immer kostenlos), 1. Mahnung, letzte Mahnung. Gebühren und neue Frist kommen aus den Einstellungen. Verzugszinsen und die 40-Euro-Pauschale werden bewusst nicht automatisch berechnet. Jede Mahnung wird als PDF archiviert (`DunningNotice`).

### 7.4 Wiederkehrende Rechnungen (`lib/recurring.ts`, `features/recurring`)
Rhythmus monatlich, quartalsweise, jährlich. Der Stichtag ist der Beginn des abgerechneten Zeitraums, also Abrechnung im Voraus. Der Tag bleibt erhalten, hat der Zielmonat ihn nicht, gilt der Monatsletzte. Platzhalter `{monat}`, `{quartal}`, `{jahr}` im Titel. Es läuft kein Hintergrundjob: Fällige Abos zeigt ein Hinweis, ein Klick (`runDueRecurring`) erzeugt die Rechnungen, wahlweise gleich festgeschrieben (`autoFinalize`).

### 7.5 Angebote: Format 2, Richtwerte, Optionen
Details in `docs/angebot-yaml.md`, Parser in `lib/quote-yaml.ts`, Quelle der Spezifikation in `lib/quote-yaml-spec.ts`. Jeder Abschnitt hat Preisart, Verbindlichkeit und Takt. Regeln:
- Angebotssumme = nur feste, einmalige Beträge.
- Richtwerte als Spanne mit eigener Summe, Optionen und laufende Kosten getrennt.
- Technisch tragen Optionen und laufende Posten `estimate = true`, damit `calculate()` sie nicht summiert. Die Unterscheidung steht in den Abschnittsflags (`sectionKind`: fest, richtwert, option, recurring). Die Obergrenze einer Richtwert-Pauschale liegt in `amountMax` des Abschnitts, die Untergrenze im Positionspreis.
- Umwandlung in Rechnung (`convertQuoteToInvoice`): Teilrechnung über Abschnittsauswahl, Optionen nur auf Auswahl, laufende Abschnitte nie (nur als Abo über `createRecurringFromQuote`), Richtwerte mit Untergrenze.
- Die Ausgabe teilen sich `proposal-model.ts`, `proposal-blocks.tsx` (Vorschau) und `pdf-proposal.tsx` (PDF).

### 7.6 Zeiterfassung (`lib/time-billing.ts`, `features/time`, `features/limits`)
Zeiteinträge werden zu Positionen (Einheit HUR), gruppiert nach Leistung oder Projekt und innerhalb der Gruppe nach Satz getrennt, damit Menge mal Preis exakt der Erfassung entspricht. Das Wochenlimit (`weeklyHourLimit`) zählt abgerechnete Stunden aus Rechnungen inklusive Entwürfen und mit Stornos als Abzug. Es warnt nur, es sperrt nicht.

### 7.7 Steuern und Berichte (`lib/reports.ts`, `lib/datev.ts`, `lib/tax-reserve.ts`)
- Umsatzsteuer-Voranmeldung: Ist-Versteuerung nach Zahlungseingang, Soll-Versteuerung nach Rechnungsdatum, Vorsteuer nach Belegdatum.
- EÜR nach Zufluss und Abfluss (§ 11 EStG), Stornos mit negativem Vorzeichen.
- Kleinunternehmer-Monitor nach § 19 UStG (25.000 Euro Vorjahr, 100.000 Euro laufendes Jahr, jeweils netto vereinnahmt).
- DATEV-Buchungsstapel (EXTF 700, SKR03): Debitor an Erlöskonto, Bank an Debitor, Aufwand an Verbindlichkeiten.
- Steuer-Rücklage: Prozentsatz vom Netto bezahlter, nicht stornierter Rechnungen. Ein Hinweis, keine Buchung.

### 7.8 Altbelege (`lib/legacy-import.ts`, `features/documents/legacy-*`)
Bereits versendete Belege werden mit freier Nummer und Original-PDF erfasst und festgeschrieben, ohne den Nummernkreis zu berühren. Das PDF wird mit Hash archiviert.

## 8. Anmeldung, Betrieb, Datensicherung

- **Zugang:** `src/proxy.ts` schützt alle Seiten und `/api/*`. Das Passwort legt man beim ersten Aufruf im Einrichtungs-Assistenten fest, abgesichert mit einem Einrichtungs-Code aus dem Server-Protokoll; Hash und Sitzungsschlüssel liegen dann in `storage/config/zugang.json` (nur für die App lesbar). Alternativ `ADMIN_PASSWORD` (scrypt-Hash, `npm run passwort`) und `SESSION_SECRET` aus der Umgebung, sie haben Vorrang. Die Sitzung ist ein verschlüsseltes JWT (JWE) im HTTP-only-Cookie, 7 Tage gültig.
- **Backup-Zugang:** `GET /api/system/backup` akzeptiert alternativ `Authorization: Bearer <BACKUP_TOKEN>` (mindestens 32 Zeichen, Vergleich in konstanter Zeit). Nur dieser Endpunkt, nur lesend.
- **Datensicherung** (Details `docs/backup.md`): Auto-Backup vor jeder Migration (die letzten 10, mit `PRAGMA quick_check`), Sicherung nach Zeitplan in einen Ordner (`features/system/scheduled-backup`, verschlüsselt im openssl-Format von `scripts/backup-crypt.sh`), nächtliche verschlüsselte Kopie über GitHub Actions (nur aus einem privaten Repository, weil Artefakte öffentlicher Repositorys für jeden ladbar sind), Download von Hand. Das Dashboard warnt, wenn die letzte Sicherung länger als 3 Tage zurückliegt.
- **Migration:** `npm start` führt zuerst `scripts/safe-migrate.js` aus (Sicherung, dann `prisma migrate deploy`). Scheitert die Sicherung, wird weder migriert noch gestartet.
- **Releases:** Ein Tag `vX.Y.Z` baut das Docker-Image für amd64 und arm64 (`ghcr.io/dirkschmid/quittiert`) und das GitHub-Release mit dem Abschnitt aus dem CHANGELOG. Ausrollen auf einen eigenen Server ist Sache des Betreibers: Docker (`docker compose pull`), Fly.io (`npm run deploy:fly` oder ein privates Repository mit `ci.yml`), NAS (`npm run deploy:nas`).
- **Zeitzone:** Alle Datums- und Fälligkeitsrechnungen laufen in `Europe/Berlin`, in ganzen Kalendertagen.

## 9. Keine echten Daten im Repository

Firma, Bank, Steuernummer und Kunden kommen zur Laufzeit aus `CompanySettings` und `Customer` in der Datenbank, nie aus dem Code. Tests, Beispiele, Seeds und Doku verwenden nur erfundene Daten. `npm run check:private` (auch in der CI) bricht ab, wenn eine IBAN außer den bekannten Beispiel-IBANs oder eine deutsche Handynummer auftaucht.

| Bereich | Platzhalter |
|---|---|
| Person und Firma | "Erika Muster", "Max Mustermann", "Muster Digital GmbH", Kürzel `EM` bzw. `MD`, Friedrichstraße 123, 10117 Berlin |
| Kontakt | Adressen unter `example.com` bzw. `*.example`, Telefon `030 123456` |
| Steuer | Finanzamt "Musterstadt", Steuernummer `30/123/45678`, USt-IdNr. `DE123456789` |
| Bank | "Musterbank", BIC `COBADEFFXXX`, IBAN `DE89 3704 0044 0532 0130 00` bzw. `DE02 1203 0000 0000 2020 51` |
| Kunden und Lieferanten | "Nordlicht Medien GmbH", "Verein Pro Region e. V.", "Serverwerk Online GmbH", "Büromarkt Hansen GmbH" |

`playwright.config.ts` enthält nur ein reines Test-Passwort, kein Produktivgeheimnis.

## 10. Bekannte Grenzen

- Die GoBD-Trigger schützen `Document` und `DocumentItem`, nicht `Payment`, `DunningNotice` und `Receipt` (siehe 5.1).
- Keine Verfahrensdokumentation und kein Zeitstempel durch Dritte. Der Hash prüft die Integrität der Datei, nicht ihren Erstellzeitpunkt.
- Der XRechnung-Validator ist ein eigener Strukturcheck, kein KoSIT-Schematron.
- Abos laufen nur nach Klick, es gibt keinen automatischen Lauf.
- SQLite und die Trigger binden die Datenbank an eine Datei auf einem Volume. Ein Wechsel auf PostgreSQL ist im Schema vorbereitet, die Trigger und der Adapter müssten aber ersetzt werden.
