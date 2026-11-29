/**
 * Beispiel für den YAML-Angebotsimport im Format aus dem Claude-Chat (absender, kunde, angebot, teile mit
 * abschnitte, art, satz, positionen, hinweise, ergebnis, kosten_hinweise, konditionen, nicht_enthalten).
 * Wird im Import-Dialog zum Kopieren angeboten, im Layoutdesigner als Ansicht „Mehrteilig“ gezeigt, in
 * docs/angebot-yaml.md erklärt und in den Tests verwendet.
 */
export const QUOTE_YAML_EXAMPLE = `absender:
  name: Erika Muster
  strasse: Beispielweg 1
  ort: 10115 Berlin
kunde:
  kuerzel: VMU
  name: Verein Muster e. V.
  ansprechpartner: Anna Berger
  adresse:
  - Marktplatz 3
  - 79098 Freiburg
angebot:
  datum: 2026-11-13
  betreff: Jahrestagung 2027, Online-Antrag und Systemauswahl
anrede: Liebe Anna,
einleitung: vielen Dank für das gute Gespräch. Das Angebot besteht aus drei Teilen, die unabhängig voneinander beauftragt und abgerechnet werden können.
saetze:
  stundensatz_event: 80
  stundensatz_beratung: 100
  tagessatz: 800
teile:
- kennung: A
  titel: Jahrestagung 2027
  kurz: Technische Vorbereitung und Eventsupport vor Ort
  zeitraum: Nov. 2026 bis Jan. 2027
  abschnitte:
  - kennung: A1
    titel: Vorbereitung
    art: stunden
    satz: stundensatz_event
    zeitraum: Nov. 2026 bis Jan. 2027
    beschreibung: Kontingent, abgerechnet nach tatsächlichem Aufwand. Die Arbeit erfolgt remote und zeitlich flexibel.
    rechnung: Dez. 2026 und Feb. 2027
    positionen:
    - - Einrichtung der Veranstaltung
      - Teilnehmertypen
      - Registrierungsformular
      - 6
    - - Unterstützung beim Datenimport
      - 4
    - - Tests des Tagesprogramms
      - 3
    hinweise:
    - Ohne digitalen Grundriss fallen nach Absprache bis zu 8 Stunden zusätzlich an (max. 640 €).
  - kennung: A2
    titel: Einsatz vor Ort
    art: tage
    satz: tagessatz
    beschreibung: Technischer Ansprechpartner und Eventsupport inkl. Auf- und Abbau.
    rechnung: Feb. 2027
    positionen:
    - tag: Mi, 27.01.2027
      leistung: Anreise und Vorbereitung vor Ort (halber Tag)
      menge: 0.5
    - tag: Do, 28.01.2027
      leistung: Einsatztag
      menge: 1
    hinweise:
    - Der Tagessatz gilt für bis zu 10 Stunden. Weitere Stunden werden mit 80 € berechnet.
    - '**Reisekosten:** Anreise, Unterkunft und Verpflegung trägt der Kunde.'
- kennung: B
  titel: Online-Antrag für die Mitgliedschaft
  kurz: Antragsstrecke für drei Mitgliedschaftsarten
  zeitraum: B1 bis Dez. 2026, B2 nach Freigabe
  beschreibung: Antrag mit Pflichtangaben, Upload der Unterlagen, Eingangsbestätigung und Übermittlung an die Geschäftsstelle.
  abschnitte:
  - kennung: B1
    titel: Klärung und Konzept
    art: pauschale
    satz: stundensatz_beratung
    rechnung: Dez. 2026
    zeitraum: bis 18.12.2026
    positionen:
    - - 'Feldkonzept: Pflichtangaben, Unterlagen, Bedingungen'
      - 3
    - - Zwei Abstimmungsrunden mit der Geschäftsstelle
      - 2
    ergebnis: Ein abgestimmtes Feldkonzept und die Entscheidung für ein Werkzeug.
  - kennung: B2
    titel: Umsetzung
    art: richtwert
    satz: stundensatz_beratung
    rechnung: gesondertes Angebot nach B1
    zeitraum: nach Freigabe von B1
    positionen:
    - - Formular mit bedingter Logik
      - 5-7
    - - Tests und eine Korrekturrunde
      - 2-3
    hinweise:
    - Das verbindliche Angebot folgt nach B1.
- kennung: C
  titel: Systemauswahl
  kurz: Anforderungsprofil, danach Recherche und Empfehlung
  zeitraum: C1 bis Dez. 2026
  abschnitte:
  - kennung: C1
    titel: Anforderungsprofil
    art: pauschale
    satz: stundensatz_beratung
    rechnung: Dez. 2026
    zeitraum: bis 18.12.2026
    positionen:
    - - Workshop zu Zielen
      - Prozessen und Prioritäten
      - 3
    - - Anforderungsprofil ausarbeiten
      - 5
    ergebnis: Ein freigegebenes Anforderungsprofil mit Prioritäten.
kosten_hinweise:
- Reisekosten kommen nach Beleg hinzu.
konditionen:
  individuell:
  - '**Abrechnung:** B1 und C1 als Pauschale nach Abschluss im Dezember 2026. A1 nach Aufwand mit Stundennachweis, A2 nach der Veranstaltung.'
  standard:
  - zahlung
  - ust_kleinunternehmer
  - vertrag
  - datenschutz
nicht_enthalten:
- Leistungen und Kosten Dritter
- Laufende Kosten für Software, die der Kunde direkt trägt
`;
