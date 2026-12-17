/**
 * Formatbeschreibung für YAML-Angebote und -Rechnungen (Format 3, Format 2 läuft weiter). Einzige Quelle für:
 *  – den Button „Format für KI-Assistenten kopieren“ im Import-Dialog (QUOTE_YAML_SPEC),
 *  – docs/angebot-yaml.md (quoteYamlDocs, ein Test hält die Datei aktuell),
 *  – das Beispiel, das ohne Hinweise importiert werden muss (QUOTE_YAML_EXAMPLE_V2, getestet).
 * Der Parser steht in quote-yaml.ts; ändert sich dort etwas am Format, hier mitändern.
 */

export const QUOTE_YAML_EXAMPLE_V2 = `format: 3
art: angebot
kunde:
  kuerzel: VMU
  name: Verein Muster e. V.
  ansprechpartner: Anna Berger
  adresse: ["Marktplatz 3", "79098 Freiburg"]
datum: 2026-11-15
betreff: Jahrestagung 2027 und digitaler Mitgliedsantrag
anrede: Liebe Anna,
einleitung: >-
  vielen Dank für das gute Gespräch. Das Angebot besteht aus drei Teilen, die unabhängig
  voneinander beauftragt und abgerechnet werden können.
saetze:
  stundensatz_event: 80
  tagessatz: 800
  stundensatz_beratung: 100
teile:
  - titel: Jahrestagung 2027
    kurz: Technische Vorbereitung und Einsatz vor Ort
    zeitraum: Nov. 2026 bis Jan. 2027
    abschnitte:
      - titel: Vorbereitung
        preis: aufwand
        satz: stundensatz_event
        meta: Kontingent, Abrechnung nach Aufwand
        rechnung: Dez. 2026 und Feb. 2027
        leistungen:
          - ["Einrichtung der Veranstaltung", "Teilnehmertypen", "Registrierungsformular", 6]
          - ["Unterstützung beim Datenimport", 4]
          - ["Tests des Tagesprogramms", 3]
        hinweise:
          - Ohne digitalen Grundriss fallen nach Absprache bis zu 8 Stunden zusätzlich an.
      - titel: Einsatz vor Ort
        preis: aufwand
        einheit: tag
        satz: tagessatz
        rechnung: nach der Veranstaltung
        leistungen:
          - { tag: "Mi, 27.01.2027", leistung: "Anreise und Vorbereitung (halber Tag)", menge: 0.5 }
          - { tag: "Do, 28.01.2027", leistung: "Einsatztag", menge: 1 }
          - { tag: "Fr, 29.01.2027", leistung: "Einsatztag", menge: 1 }
        hinweise:
          - "**Reisekosten:** Anreise, Unterkunft und Verpflegung trägt der Kunde."
  - titel: Digitaler Mitgliedsantrag
    kurz: Konzept und Umsetzung
    zeitraum: Dez. 2026 bis Jul. 2027
    abschnitte:
      - titel: Konzept
        preis: pauschale
        betrag: 900
        meta: bis 18.12.2026
        rechnung: Dez. 2026
        leistungen:
          - block: Fachlich
            punkte:
              - Feldkonzept für drei Mitgliedschaftsarten
              - Abstimmung mit der Geschäftsstelle
          - block: Technisch
            punkte:
              - Machbarkeit in der bestehenden Website
              - Toolvergleich mit Datenschutzprüfung
        ergebnis: Ein abgestimmtes Feldkonzept und die Entscheidung für ein Werkzeug.
      - titel: Umsetzung
        preis: pauschale
        verbindlichkeit: richtwert
        betrag: [1100, 1700]
        festlegung: Verbindlich nach Abschluss des Konzepts
        meta: nach Freigabe des Konzepts
        rechnung: nach Umsetzung
        leistungen:
          - Formular mit bedingter Logik
          - Uploads und Vollständigkeitsprüfung
          - Tests, Einbindung und Übergabe
  - titel: Betreuung
    kurz: Laufende Betreuung nach der Inbetriebnahme
    abschnitte:
      - titel: Betreuung und Wartung
        preis: pauschale
        verbindlichkeit: option
        takt: monatlich
        intervall: quartal
        im_voraus: true
        betrag: 200
        summe_label: Pauschale pro Monat
        rechnung: quartalsweise im Voraus
        leistungen:
          - Überwachung und Behebung kleiner Störungen
          - Support per E-Mail, bis zu 2 Stunden pro Monat
        hinweise:
          - Größere Anpassungen nach Absprache zu 100 €/h.
kosten_hinweise:
  - Reisekosten kommen nach Beleg hinzu.
konditionen:
  individuell:
    - "**Voraussetzungen:** Die Geschäftsführung stellt die Zugänge rechtzeitig bereit."
  bausteine: [zahlung, mitwirkung, aenderungen, ust_kleinunternehmer, datenschutz]
nicht_enthalten:
  - Relaunch der Website
  - Lizenzkosten für Tools
`;

/** Vollständige Formatbeschreibung zum Mitgeben an Claude (oder eine andere KI) */
/** Kurze Beispiele für die einfachen Fälle (Format 3) */
export const YAML_EXAMPLE_SIMPLE = `format: 3
art: angebot
kunde: { kuerzel: VMU }
datum: 2026-11-21
betreff: Relaunch der Vereinswebsite
einleitung: Vielen Dank für das Gespräch.
positionen:
  - { leistung: Konzept und Abstimmung, pauschale: 900 }
  - { leistung: Umsetzung, stunden: 24, satz: stundensatz }
  - { leistung: Schulung, stunden: 2-3, richtwert: true }
konditionen:
  bausteine: [zahlung, mitwirkung, aenderungen]
`;

export const YAML_EXAMPLE_INVOICE = `format: 3
art: rechnung
kunde: { kuerzel: VMU }
bezug: { angebot: MD-A-20261115-0001 }
leistungszeitraum: 2026-11
positionen:
  - { abschnitt: A1, leistung: Einrichtung der Veranstaltung, stunden: 6.5 }
  - { abschnitt: B1, leistung: Konzept, pauschale: 900 }
`;

export const QUOTE_YAML_SPEC = `# Angebote und Rechnungen als YAML erstellen (Format 3)

Du erstellst Angebote und Rechnungen für die Buchhaltungs-App quittiert als YAML. Die App importiert es, prüft es und legt einen Entwurf an. Halte dich genau an dieses Format. Erfinde keine Schlüssel.

## Dokumentart und Umfang
- \`art: angebot\` (Standard) oder \`art: rechnung\`.
- **Einfach:** \`positionen\` als Liste, ohne Teile. Für die meisten Angebote und alle Rechnungen.
- **Gegliedert** (nur Angebote): \`abschnitte\` (eine Ebene) oder \`teile\` mit \`abschnitte\` (mehrteilig). Nie positionen und abschnitte zusammen.

## Positionen (einfach)
Jede Position ist ein Objekt: \`leistung\` (Text) und genau eine Menge mit Preis:
- \`pauschale: 900\` (fester Betrag),
- \`stunden: 24\` oder \`tage: 2\`, dazu \`satz\` (Zahl oder Name aus saetze; ohne: Stunden- bzw. Tagessatz aus den Einstellungen) oder \`preis\`,
- \`menge\` mit \`einheit\` (stk, monat) und \`preis\`.
Optional: \`beschreibung\` (Text oder Liste), \`richtwert: true\` (nur Angebot, nicht in der Summe), Spanne \`stunden: 2-3\` (nur Angebot).

## Rechnungen
\`leistungszeitraum\` (\`2026-11\` für einen Monat oder \`{ von: 2026-11-03, bis: 2026-11-07 }\`), optional \`zahlungsziel\` (Tage). Mit \`bezug: { angebot: Nummer }\` gehört die Rechnung zu einem Angebot: Positionen nennen dann \`abschnitt\` (z. B. A1), Satz und Titel kommen aus dem Angebot, \`kunde\` darf fehlen. Ohne bezug ist die Rechnung frei stehend. Rechnungen enthalten keine Spannen und keine Richtwerte.

## Aufbau gegliederter Angebote
Angebot > Teile > Abschnitte > Leistungen.
- Ein Teil ist ein inhaltlicher Block (z. B. „Jahrestagung 2027“).
- Ein Abschnitt ist die kleinste Einheit mit einem Preis.
- **Ein Preis gehört immer zu genau einem Abschnitt. Leistungen ohne Preis gibt es nicht.** Gehören mehrere Leistungsblöcke zu einem Preis, sind sie ein Abschnitt mit mehreren Blöcken (siehe Leistungen).
- Jeder Abschnitt hat drei unabhängige Eigenschaften: Preisart, Verbindlichkeit, Takt.
- Alle Summen rechnet die App. Schreibe keine Summen in Texte.
- Die Leistungen eines Abschnitts (alle Blöcke und Punkte zusammen) haben höchstens 5.000 Zeichen. Wird es mehr, teile den Abschnitt in zwei.

## Kopf
\`format: 3\`, \`art\`, \`kunde\` (kuerzel, name, ansprechpartner, adresse als Liste), \`datum\`, \`betreff\`, beim Angebot optional \`gueltig_bis\`, \`anrede\`, \`einleitung\`, \`schluss\`, optional \`saetze\` (Stunden- und Tagessätze, sonst gelten die Einstellungen). Die Nummer vergibt die App.

## Abschnitt
| Feld | Pflicht | Werte | Bedeutung |
|---|---|---|---|
| titel | ja | Text | Überschrift |
| preis | ja | aufwand, pauschale | Wie gerechnet wird |
| verbindlichkeit | nein (Standard fest) | fest, richtwert, option | Zählt der Betrag zur Angebotssumme? |
| takt | nein (Standard einmalig) | einmalig, monatlich, jaehrlich | Wiederholt sich der Betrag? |
| betrag | bei pauschale | Zahl, bei richtwert auch [von, bis] | Euro netto |
| satz | bei aufwand | Zahl oder Name aus saetze | Euro je Stunde bzw. Tag |
| einheit | nein (Standard h) | h, tag | Nur bei aufwand |
| leistungen | ja | Liste | Was enthalten ist |
| meta | nein | Text | Kurzangabe neben dem Titel (Zeitraum, Umfang) |
| rechnung | nein | Text | Wann abgerechnet wird |
| festlegung | nein | Text | Nur bei richtwert oder option: wovon der Betrag abhängt |
| summe_label | nein | Text | Beschriftung der Summenzeile statt „Pauschale“ |
| kosten_titel | nein | Text | Bezeichnung in der Kostenübersicht |
| hinweise | nein | Liste | Zeilen unter dem Abschnitt, **fett** erlaubt |
| ergebnis | nein | Text | „Ergebnis: …“ unter dem Abschnitt |
| intervall | nein | monat, quartal, jahr | Nur bei takt: wie oft eine Rechnung entsteht |
| im_voraus | nein | true, false | Nur bei takt: Abrechnung im Voraus |

\`kennung\` (A, B, A1, A2 …) ist optional, die App vergibt sie fortlaufend.

## Leistungen
- Bei pauschale: Texte. Blöcke mit Zwischenüberschrift: \`- block: Titel\` mit \`punkte: [...]\`.
- Bei aufwand: Text mit Menge als Liste \`["Text", "Fortsetzung", 6]\` (letzte Zahl = Menge) oder für Tage \`{ tag: "Do, 28.01.2027", leistung: "Einsatztag", menge: 1 }\`. Eine Spanne wie \`5-7\` ist nur bei richtwert erlaubt.

## Die drei Eigenschaften
- **Preisart.** aufwand: Menge mal Satz („35 h à 80 €“). pauschale: ein fester Betrag, unabhängig vom Aufwand.
- **Verbindlichkeit.** fest: zählt zur Angebotssumme. richtwert: unverbindliche Schätzung, als Spanne gezeigt, nicht in der Summe; bei pauschale \`betrag: [von, bis]\`; \`festlegung\` nennt die Bedingung (z. B. „Verbindlich nach Abschluss des Konzepts 2026“). option: nur auf Wunsch, nicht in der Summe.
- **Takt.** einmalig: ein Betrag. monatlich oder jaehrlich: wiederkehrender Betrag, steht unter „Laufende Kosten“, nicht in der Angebotssumme. Bei Annahme legt die App daraus eine wiederkehrende Rechnung an (\`intervall\`, \`im_voraus\`). Takt gibt es nur bei pauschale.

## Summenregeln (die App rechnet)
Angebotssumme = Abschnitte mit fest und einmalig. Richtwerte separat als Spanne mit Summe. Optionen und laufende Kosten getrennt.

## Texte am Ende
\`kosten_hinweise\` (Liste, ohne Summen), \`konditionen\` mit \`individuell\` (Liste, „**Titel:** Text“, nur was es nicht als Baustein gibt) und \`bausteine\` (Kürzel der Textbausteine aus meinen Einstellungen, z. B. zahlung, mitwirkung, aenderungen, abnahme, haftung; \`ust\` ergänzt den passenden Umsatzsteuer-Hinweis), \`nicht_enthalten\` (Liste). Schreibe den Text eines Bausteins nicht aus, nenne nur sein Kürzel.

Optional \`zahlungsplan\` (nur Angebote): \`abschlaege\` als Liste mit \`anteil\` (Prozent vom Angebot, z. B. 30) oder \`betrag\` (netto), dazu \`anlass\` (z. B. „bei Auftrag“) und optional \`datum\` (Erinnerung), außerdem \`schluss\` (Anlass der Schlussrechnung, z. B. „nach Abnahme“). Die Abschläge müssen einen Rest für die Schlussrechnung lassen. Beispiel: \`zahlungsplan: { abschlaege: [ { anteil: 30, anlass: bei Auftrag } ], schluss: nach Abnahme }\`.

## Vor dem Schreiben kläre
1. Fester Preis oder Abrechnung nach Aufwand?
2. Verbindlich, Richtwert (wovon hängt er ab?) oder Option?
3. Einmalig oder wiederkehrend? Intervall, im Voraus?
4. Wann wird abgerechnet?
5. Gehören mehrere Leistungen zu einem Preis? Dann ein Abschnitt.

## Prüfung beim Import
Fehler (kein Import): fehlender Preis, pauschale ohne betrag, Spanne bei fest, festlegung ohne richtwert oder option, takt ohne pauschale, unbekannter Wert bei preis, verbindlichkeit oder takt. Hinweis: unbekannte Schlüssel (werden ignoriert), Summe im Kostenhinweis, die nicht zur berechneten Summe passt.

## Beispiele
Gegliedertes Angebot:
\`\`\`yaml
${QUOTE_YAML_EXAMPLE_V2}\`\`\`

Einfaches Angebot:
\`\`\`yaml
${YAML_EXAMPLE_SIMPLE}\`\`\`

Rechnung zu einem Angebot:
\`\`\`yaml
${YAML_EXAMPLE_INVOICE}\`\`\`
`;

const DOCS_INTRO = `# Angebote und Rechnungen aus YAML

Angebote und Rechnungen lassen sich im Chat (z. B. mit Claude) als YAML ausarbeiten und dann unter
**Neues Angebot bzw. Neue Rechnung, „Aus YAML importieren“** einfügen oder als \`.yaml\`-Datei hochladen.
Der Rückweg: **„Als YAML kopieren“** im Menü eines Entwurfs erzeugt dasselbe Format, z. B. zum Weiterbearbeiten im Chat.
Der Import prüft zuerst und zeigt, was entsteht: ob der Kunde gefunden oder neu angelegt wird, welche Teile und
Abschnitte übernommen werden, die Summen und eventuelle Hinweise. Erst danach legst du den Entwurf an.

**So arbeitest du:** Im Import-Dialog kopiert **„Format für KI-Assistenten kopieren“** die Formatbeschreibung samt Beispiel.
Füge sie am Anfang des Chats ein („Erstelle das Angebot in genau diesem Format“). Wer das nicht jedes Mal tun will,
legt dafür einen Claude-Skill an (Vorschlag in der Doku zum Changelog 0.43.0).

Code: Parser \`src/lib/quote-yaml.ts\`, Beschreibung und Beispiel \`src/lib/quote-yaml-spec.ts\` (einzige Quelle, diese Datei wird daraus erzeugt:
\`UPDATE_DOCS=1 npx vitest run src/lib/__tests__/quote-yaml-spec.test.ts\`), Import \`src/features/documents/yaml-import.ts\`.

Der folgende Teil ist die Formatbeschreibung, die Claude bekommt.

---

`;

const DOCS_OUTRO = `
---

## Was die App daraus macht

| Im YAML | In der App |
|---|---|
| Abschnitt pauschale, fest | Eine Position „Titel“ mit den Leistungen als Aufzählung, Betrag als Pauschale. |
| Abschnitt aufwand | Je Leistung eine Position (Stunden oder Tage) mit Satz. |
| richtwert | Unverbindlich: mit Spanne im PDF, nicht in der Angebotssumme, unter „Zusätzlich“ mit Summe der Richtwerte. Bei pauschale trägt die Position die Untergrenze, der Abschnitt die Obergrenze. |
| option | Nicht in der Summe, in der Kostenübersicht unter „Optionen“. |
| takt monatlich oder jaehrlich | Nicht in der Summe, unter „Laufende Kosten“ mit „pro Monat“ oder „pro Jahr“. |
| festlegung | Kursiv unter dem Abschnitt. |

## Rechnung aus dem Angebot

- **Abrechnen** wählt Abschnitte. Optionen sind vorab abgewählt, du wählst sie bei Beauftragung. Abgerechnete sind markiert.
- **Monat** im selben Dialog: erfasste Zeiten eines Monats je Projekt einem Aufwand-Abschnitt zuordnen, Pauschalen ganz oder anteilig; der Abrechnungsstand steht an jedem Abschnitt.
- pauschale wird eine Rechnungsposition, die Leistungen erscheinen als Aufzählung. aufwand bleibt einzelne Stunden oder Tage, die Menge trägst du im Rechnungsentwurf ein.
- Richtwerte werden mit der unteren Menge bzw. dem unteren Betrag übernommen, im Entwurf trägst du den tatsächlichen Wert ein. Rechnungen enthalten nie Richtwerte als Spanne.
- **Wiederkehrende Abschnitte** stehen im selben Dialog mit „Als Abo anlegen“. Daraus entsteht eine wiederkehrende Rechnung: Rhythmus, Stichtag und Ende wählst du, die Menge folgt dem Rhythmus (200 € pro Monat, quartalsweise = 3 mal 200 €), der Zeitraum steht per Platzhalter in der Bezeichnung (z. B. „4. Quartal 2026“). Der Stichtag ist der Beginn des abgerechneten Zeitraums, also im Voraus.

## Ältere Formate

Format 2 (\`angebot:\` mit datum und betreff, \`konditionen.standard\`) läuft unverändert weiter. Dateien im Format 1 (\`art: stunden|tage|pauschale|richtwert\`, \`positionen\`, \`option: true\`) laufen weiter, mit Hinweis. Ausnahmen: \`nur_leistung\` (Leistungen ohne Preis) und \`pauschale\` ohne Betrag und ohne Stunden sind Fehler, die Meldung nennt die Lösung.
`;

/** Inhalt von docs/angebot-yaml.md */
export const quoteYamlDocs = () => `${DOCS_INTRO}${QUOTE_YAML_SPEC}${DOCS_OUTRO}`;
