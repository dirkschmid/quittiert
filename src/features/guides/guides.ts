import type { WorkModule } from "@/config/navigation";

/**
 * Anleitungen „So geht’s“: kurze Wege nach Aufgaben, je Schritt ein Satz und ein Bild. Die Bilder erzeugt
 * `npm run anleitungen` auf den Demo-Daten (e2e/anleitungen/), mit markierter Klickstelle; liegen unter
 * public/anleitungen/<slug>/<n>.webp. Ändert sich die Oberfläche, scheitert der Lauf, statt still zu veralten.
 * Die Zahl der Schritte hier und der Bilder im Lauf muss übereinstimmen (prüft der Lauf).
 */
export type GuideStep = { title: string; text: string };
/** Bereiche der Übersicht, in dieser Reihenfolge */
export const GUIDE_AREAS = ["Angebote und Rechnungen", "Projekte und Zeiten", "Belege und Bank", "Steuern und Abschluss", "Einrichten und Sichern"] as const;
export type GuideArea = (typeof GUIDE_AREAS)[number];
export type Guide = {
  slug: string;
  area: GuideArea;
  title: string;
  /** Ein Satz: wofür die Anleitung gut ist */
  summary: string;
  /** Zusätzliche Suchwörter für ⌘K */
  keywords: string[];
  /** Nur zeigen, wenn der Bereich eingeblendet ist (Arbeitsweise) */
  module?: WorkModule;
  steps: GuideStep[];
};

export const GUIDES: Guide[] = [
  {
    slug: "erste-rechnung",
    area: "Angebote und Rechnungen",
    title: "Erste Rechnung schreiben",
    summary: "Vom leeren Entwurf bis zur bezahlten Rechnung.",
    keywords: ["Rechnung", "neu", "festschreiben", "Zahlung", "bezahlt"],
    steps: [
      { title: "Rechnung anlegen", text: "Unter Rechnungen auf „Rechnung schreiben“. Das geht auch über „Neu“ oben rechts von jeder Seite aus." },
      { title: "Kunde wählen", text: "Auf „Kunde wählen“ klicken und den Kunden aussuchen oder eintippen. Anschrift, Zahlungsziel und Sprache kommen vom Kunden." },
      { title: "Positionen eintragen", text: "Du schreibst direkt in der Rechnung: auf „Erste Position“ klicken, dann Bezeichnung, Menge und Einzelpreis. Enter öffnet die nächste Position. Summe und Steuer rechnet quittiert selbst." },
      { title: "Festschreiben", text: "„Prüfen“ zeigt die fertige Rechnung und was noch fehlt. „Festschreiben“ vergibt danach die Rechnungsnummer und legt sie unveränderbar ab." },
      { title: "Zahlung erfassen", text: "Ist das Geld da, in der Liste auf „Zahlung erfassen“. Mit dem Bankabgleich geht das auch automatisch." },
    ],
  },
  {
    slug: "projekt-aus-angebot",
    area: "Projekte und Zeiten",
    title: "Projekt aus einem Angebot anlegen",
    summary: "Ein angenommenes Angebot wird zum Projekt mit Budget.",
    keywords: ["Projekt", "Angebot", "angenommen", "Budget", "zuordnen"],
    module: "projects",
    steps: [
      { title: "Angebot öffnen", text: "Unter Angebote das angenommene Angebot öffnen." },
      { title: "Projekt zuordnen", text: "Neben „Projekt“ auf „Zuordnen“." },
      { title: "Neues Projekt aus dem Angebot", text: "Gibt es noch kein passendes Projekt, legt „Neues Projekt aus dem Angebot“ eines an. Name und Kunde kommen aus dem Angebot, umbenennen kannst du es später." },
      { title: "Budget aus dem Angebot", text: "Das Projekt zeigt jetzt das Budget aus dem Angebot und je Abschnitt, was erfasst und abgerechnet ist." },
    ],
  },
  {
    slug: "angebot-in-teilen-abrechnen",
    area: "Projekte und Zeiten",
    title: "Angebot in Teilen abrechnen",
    summary: "Teilrechnungen nach Abschnitten, ohne etwas doppelt zu berechnen.",
    keywords: ["Teilrechnung", "Abschlag", "Abschnitt", "abrechnen", "Teile"],
    module: "projects",
    steps: [
      { title: "Projekt öffnen", text: "Unter Projekte das Projekt mit dem angenommenen Angebot öffnen." },
      { title: "Stand je Abschnitt", text: "Die Karte „Angebot“ zeigt je Abschnitt, was angeboten, erfasst und schon abgerechnet ist." },
      { title: "Abrechnen", text: "Oben rechts auf „Abrechnen“." },
      { title: "Abschnitte wählen", text: "Die Abschnitte anhaken, die jetzt fertig sind. Bei Pauschalen geht auch ein Anteil in Prozent. Schon Abgerechnetes ist markiert." },
      { title: "Rechnungsentwurf erstellen", text: "Der Entwurf übernimmt Positionen und Preise aus dem Angebot. Prüfen, festschreiben, fertig." },
    ],
  },
  {
    slug: "zeiten-erfassen",
    area: "Projekte und Zeiten",
    title: "Zeiten erfassen und abrechnen",
    summary: "Mit Stoppuhr oder von Hand, dann monatlich abrechnen.",
    keywords: ["Zeit", "Stunden", "Stoppuhr", "Timer", "Zeiterfassung", "Stundensatz"],
    module: "time",
    steps: [
      { title: "Stoppuhr", text: "Oben in der Kopfzeile Kunde oder Projekt wählen und die Stoppuhr starten. Beim Stoppen wird daraus ein Eintrag." },
      { title: "Von Hand erfassen", text: "Im Projekt auf „Zeit erfassen“, wenn du die Zeit nachträgst." },
      { title: "Abschnitt wählen", text: "Hat das Projekt ein Angebot, ordnest du die Zeit einem Abschnitt zu. Der Stundensatz kommt dann aus dem Angebot." },
      { title: "Monat abrechnen", text: "Je Monat zeigt das Projekt, was offen ist. „Abrechnen“ macht daraus einen Rechnungsentwurf." },
    ],
  },
  {
    slug: "beleg-verbuchen",
    area: "Belege und Bank",
    title: "Beleg hochladen und verbuchen",
    summary: "Foto oder PDF hochladen, prüfen, verbuchen.",
    keywords: ["Beleg", "Ausgabe", "Quittung", "Kassenbon", "hochladen", "Foto", "verbuchen", "Kategorie"],
    steps: [
      { title: "Beleg hochladen", text: "Unter Belege auf „Beleg hochladen“, dann Foto oder Datei wählen oder hineinziehen. Auf dem Handy öffnet sich die Kamera." },
      { title: "Erkanntes prüfen", text: "quittiert liest Lieferant, Datum, Beträge und Steuer aus. Prüfe die Felder links neben dem Original." },
      { title: "Kategorie", text: "Die Kategorie bestimmt, wo die Ausgabe in der EÜR landet. quittiert schlägt eine vor und merkt sich, was du wählst." },
      { title: "Verbuchen", text: "„Verbuchen“ übernimmt den Beleg in die Buchhaltung. Ist etwas unklar, merkt „Klärungsbedarf“ ihn vor." },
    ],
  },
  {
    slug: "bankabgleich",
    area: "Belege und Bank",
    title: "Kontoauszug abgleichen",
    summary: "Umsätze einlesen und Zahlungen mit einem Klick zuordnen.",
    keywords: ["Bank", "Kontoauszug", "CSV", "CAMT", "Zahlung", "zuordnen", "Abgleich"],
    steps: [
      { title: "Kontoauszug einlesen", text: "Unter Bankabgleich die CSV- oder CAMT-Datei deiner Bank hineinziehen oder auswählen." },
      { title: "Vorschläge prüfen", text: "Zu jedem Umsatz sucht quittiert die passende Rechnung oder den Beleg. „Zuordnen“ erfasst die Zahlung." },
      { title: "Teilzahlung oder von Hand", text: "Passt der Betrag nicht ganz, „Als Teilzahlung zuordnen“. Ohne Vorschlag hilft „Manuell zuordnen“, Privates kommt auf „Ignorieren“." },
    ],
  },

  {
    slug: "angebot-schreiben",
    area: "Angebote und Rechnungen",
    title: "Angebot schreiben und nachfassen",
    summary: "Vom Angebot bis zur Zusage, mit Erinnerung und neuer Fassung.",
    keywords: ["Angebot", "Kostenvoranschlag", "nachfassen", "angenommen", "Fassung", "Version"],
    steps: [
      { title: "Angebot anlegen", text: "Unter Angebote auf „Angebot erstellen“." },
      { title: "Kunde wählen", text: "Auf „Kunde wählen“ klicken und den Kunden aussuchen. Anschrift und Sprache kommen vom Kunden." },
      { title: "Positionen eintragen", text: "Auf „Erste Position“ klicken, dann Bezeichnung, Menge und Einzelpreis. Größere Angebote teilst du mit „In Abschnitte gliedern“ auf, mit Zwischensummen, Optionen und laufenden Kosten." },
      { title: "Festschreiben und senden", text: "„Prüfen“ zeigt das fertige Angebot. „Festschreiben“ vergibt die Angebotsnummer, danach versendest du das PDF." },
      { title: "Status setzen oder nachfassen", text: "Über „Status“ trägst du ein, ob der Kunde angenommen oder abgelehnt hat. „Nachfassen“ merkt dir einen Termin vor, an dem quittiert dich erinnert." },
      { title: "Neue Fassung", text: "Ändert sich etwas, legt „Neue Fassung anlegen“ eine Kopie an. Die alte gilt dann als ersetzt und verschwindet aus den offenen Angeboten." },
    ],
  },
  {
    slug: "abschlagsrechnungen",
    area: "Angebote und Rechnungen",
    title: "Abschläge und Schlussrechnung",
    summary: "Vorab einen Teil berechnen, am Ende den Rest, alles richtig verrechnet.",
    keywords: ["Abschlag", "Abschlagsrechnung", "Anzahlung", "Vorauszahlung", "Schlussrechnung", "Zahlungsplan", "Rate"],
    steps: [
      { title: "Zahlungsplan anlegen", text: "Im Angebot unter der Summe auf „Zahlungsplan“ klicken. Je Abschlag einen Anteil in Prozent oder einen Betrag, den Anlass und auf Wunsch ein Datum, an dem dich das Dashboard erinnert." },
      { title: "Im Angebot", text: "Der Zahlungsplan steht im Angebot unter der Summe, mit den Beträgen und dem Rest für die Schlussrechnung." },
      { title: "Abschlag stellen", text: "Im festgeschriebenen Angebot steht die Karte „Zahlungsplan“. „Abschlag stellen“ legt die Abschlagsrechnung als Entwurf an. Prüfen, festschreiben, versenden." },
      { title: "Schlussrechnung", text: "Am Ende „Schlussrechnung stellen“. Sie enthält alle Leistungen, nach Angebot oder nach erfassten Zeiten, und zieht jede gestellte Abschlagsrechnung mit Nummer, Datum und Umsatzsteuer ab." },
    ],
  },
  {
    slug: "zahlungserinnerung",
    area: "Angebote und Rechnungen",
    title: "Zahlungserinnerung und Mahnung",
    summary: "Überfällige Rechnungen freundlich erinnern, dann mahnen.",
    keywords: ["Mahnung", "Erinnerung", "überfällig", "Zahlungserinnerung", "Mahnwesen"],
    steps: [
      { title: "Überfällige Rechnungen", text: "Unter Rechnungen stehen überfällige oben, mit „Zahlungserinnerung“ direkt in der Zeile." },
      { title: "Erinnerung erstellen", text: "In der Rechnung auf „Zahlungserinnerung erstellen“." },
      { title: "Prüfen und erstellen", text: "quittiert zeigt offenen Betrag, Gebühr und neue Frist. „Erstellen“ legt das PDF an, verschicken kannst du es wie die Rechnung. Die nächste Stufe ist dann die Mahnung." },
    ],
  },
  {
    slug: "rechnung-stornieren",
    area: "Angebote und Rechnungen",
    title: "Rechnung stornieren oder korrigieren",
    summary: "Eine festgeschriebene Rechnung richtig zurücknehmen.",
    keywords: ["Storno", "stornieren", "Korrektur", "Gutschrift", "Fehler", "falsch"],
    steps: [
      { title: "Weitere Aktionen", text: "Eine festgeschriebene Rechnung lässt sich nicht mehr ändern. In der Rechnung auf das Menü „Weitere Aktionen“." },
      { title: "Stornorechnung erstellen", text: "„Stornorechnung erstellen …“ hebt die Rechnung mit einem Gegenbeleg auf, so wie es das Finanzamt verlangt." },
      { title: "Bestätigen", text: "Danach schreibst du bei Bedarf eine neue, richtige Rechnung. Beide Belege bleiben im Archiv." },
    ],
  },
  {
    slug: "rechnung-versenden",
    area: "Angebote und Rechnungen",
    title: "Rechnung als E-Rechnung versenden",
    summary: "PDF und XRechnung herunterladen, Text kopieren, abschicken.",
    keywords: ["E-Rechnung", "XRechnung", "ZUGFeRD", "versenden", "E-Mail", "senden"],
    steps: [
      { title: "Versenden", text: "In der festgeschriebenen Rechnung auf „Versenden“." },
      { title: "Paket und E-Mail-Text", text: "Lade das Versand-Paket mit PDF und XRechnung herunter, kopiere Empfänger, Betreff und Text in dein Mailprogramm und hänge die Dateien an." },
      { title: "E-Rechnung-Check", text: "Der Check zeigt, ob alle Pflichtangaben für die E-Rechnung da sind. Fehlt etwas, steht hier, was." },
    ],
  },
  {
    slug: "abo-anlegen",
    area: "Angebote und Rechnungen",
    title: "Abo für wiederkehrende Rechnungen",
    summary: "Wartung oder Betreuung jeden Monat automatisch abrechnen.",
    keywords: ["Abo", "wiederkehrend", "monatlich", "Wartung", "Betreuung", "Dauerrechnung"],
    module: "recurring",
    steps: [
      { title: "Rechnung als Vorlage", text: "Schreibe eine Rechnung, wie sie jeden Monat aussehen soll, oder öffne eine, die du schon gestellt hast." },
      { title: "Als Abo speichern", text: "Im Menü „Weitere Aktionen“ auf „Als Abo speichern“." },
      { title: "Rhythmus festlegen", text: "Name, Rhythmus und nächster Stichtag. Mit „Automatisch festschreiben“ ist die Rechnung am Stichtag gleich versandfertig, sonst liegt sie als Entwurf bereit. Platzhalter wie {monat} füllen sich selbst." },
    ],
  },
  {
    slug: "stand-fuer-kunden",
    area: "Projekte und Zeiten",
    title: "Stand für den Kunden schicken",
    summary: "Je Abschnitt: angeboten, erfasst, was noch offen ist.",
    keywords: ["Stand", "Projektstand", "Bericht", "Kunde", "Status", "Fortschritt"],
    module: "projects",
    steps: [
      { title: "Stand für den Kunden", text: "Im Projekt mit Angebot auf „Stand für den Kunden“." },
      { title: "Text oder PDF", text: "Kopiere den Text in deine E-Mail oder lade das PDF herunter. Richtwerte sind als solche gekennzeichnet." },
    ],
  },
  {
    slug: "fahrten",
    area: "Belege und Bank",
    title: "Fahrten mit dem eigenen Auto",
    summary: "Dienstfahrten mit Kilometerpauschale erfassen.",
    keywords: ["Fahrt", "Kilometer", "Auto", "Pauschale", "Fahrtkosten", "km"],
    module: "trips",
    steps: [
      { title: "Fahrt erfassen", text: "Unter Belege im Reiter Fahrten auf „Fahrt erfassen“." },
      { title: "Start, Ziel, Zweck, Kilometer", text: "Von wo nach wo, wofür und wie weit. Für Hin- und Rückfahrt verdoppelt „× 2“ die Kilometer, den Betrag rechnet quittiert aus." },
      { title: "Fahrt erfassen", text: "Aus der Fahrt entsteht ein Eigenbeleg. Die Pauschale (0,30 € je km) zählt in der EÜR als Ausgabe." },
    ],
  },
  {
    slug: "anlagen",
    area: "Belege und Bank",
    title: "Anlagen und Abschreibung",
    summary: "Geräte über 800 € über die Nutzungsdauer verteilen.",
    keywords: ["Anlage", "Abschreibung", "AfA", "Gerät", "Laptop", "Computer", "GWG", "Einlage"],
    steps: [
      { title: "Anlagen", text: "Unter Belege im Reiter Anlagen. Kaufst du ein Gerät über 800 € netto, erfasst du es am Beleg mit „Als Anlage erfassen“. Ein Gerät, das du schon privat hattest und jetzt beruflich nutzt, legst du hier ein." },
      { title: "Gerät einlegen", text: "Bezeichnung, Kaufdatum und -preis und seit wann du es beruflich nutzt. Die Art bestimmt die Nutzungsdauer, bei Computern und Software ist es ein Jahr. Den heutigen Zeitwert brauchst du nur bei älteren Geräten." },
    ],
  },
  {
    slug: "voranmeldung",
    area: "Steuern und Abschluss",
    title: "Umsatzsteuer-Voranmeldung abgeben",
    summary: "Werte für ELSTER ablesen oder als Datei übernehmen.",
    keywords: ["Umsatzsteuer", "Voranmeldung", "UStVA", "ELSTER", "Vorsteuer", "Finanzamt"],
    steps: [
      { title: "Zeitraum wählen", text: "Unter Berichte, Reiter Umsatzsteuer, den Monat oder das Quartal wählen." },
      { title: "Kennziffern", text: "Jede Zeile nennt die Kennziffer in ELSTER und lässt sich kopieren." },
      { title: "Datei für Mein ELSTER", text: "Statt abzutippen lädst du die Datei herunter und importierst sie in Mein ELSTER. „So geht’s“ daneben erklärt den Import." },
      { title: "Als abgegeben markieren", text: "Danach hier abhaken. quittiert merkt sich die Werte und warnt, wenn sich im Zeitraum später noch etwas ändert." },
    ],
  },
  {
    slug: "jahresabschluss",
    area: "Steuern und Abschluss",
    title: "Jahresabschluss und EÜR",
    summary: "Mit der Checkliste das Jahr sauber abschließen.",
    keywords: ["Jahresabschluss", "EÜR", "Gewinn", "Steuererklärung", "Jahresende", "Abschluss"],
    steps: [
      { title: "Checkliste", text: "Unter Berichte, Reiter Jahresabschluss. Jeder Punkt führt dorthin, wo noch etwas zu tun ist." },
      { title: "Jahr abschließen", text: "Ist alles erledigt, schließt du das Jahr ab. Öffnen lässt es sich später wieder." },
      { title: "EÜR und Steuer-Paket", text: "Die EÜR als PDF für die Steuererklärung und das Steuer-Paket für die Steuerberatung liegen hier gesammelt." },
    ],
  },
  {
    slug: "steuer-paket",
    area: "Steuern und Abschluss",
    title: "Steuer-Paket für die Steuerberatung",
    summary: "Alle Rechnungen, Belege und Auswertungen eines Zeitraums als ZIP, sortiert zum Aufbewahren.",
    keywords: ["Steuerberater", "Steuerberatung", "Export", "ZIP", "Ablage", "aufbewahren", "DATEV", "EÜR"],
    steps: [
      { title: "Berichte öffnen", text: "Unter Berichte Monat, Quartal oder Jahr wählen." },
      { title: "Steuer-Paket herunterladen", text: "„Steuer-Paket“ lädt ein ZIP: Einnahmen, Ausgaben je Monat, EÜR, Buchungsjournal und eine Übersicht aller Dateien." },
    ],
  },  {
    slug: "kunde-anlegen",
    area: "Einrichten und Sichern",
    title: "Kunden anlegen",
    summary: "Firma, Privatperson oder Behörde, mit allem für die E-Rechnung.",
    keywords: ["Kunde", "anlegen", "Kontakt", "Leitweg-ID", "Behörde", "Adresse"],
    steps: [
      { title: "Kunde anlegen", text: "Unter Kunden auf „Kunde anlegen“." },
      { title: "Firma oder Privatperson", text: "Name und Anschrift reichen für den Anfang. Die Kundennummer vergibt quittiert selbst." },
      { title: "Steuer und E-Rechnung", text: "Für Kunden im Ausland, Behörden (Leitweg-ID) oder eine andere Sprache klappst du „Steuer & E-Rechnung“ auf." },
    ],
  },
  {
    slug: "arbeitsweise",
    area: "Einrichten und Sichern",
    title: "Nur zeigen, was du brauchst",
    summary: "Zeiterfassung, Projekte, Fahrten und Abos ein- oder ausblenden.",
    keywords: ["Arbeitsweise", "ausblenden", "einblenden", "Menü", "einfacher", "Bereiche"],
    steps: [
      { title: "Wie du arbeitest", text: "Unter Einstellungen, Wie du arbeitest. Jeder Schalter sagt, was er einblendet." },
      { title: "Weniger im Menü", text: "Ausgeschaltete Bereiche verschwinden aus Menü, Suche und „Neu“. Deine Daten bleiben erhalten, einschalten geht jederzeit." },
    ],
  },
  {
    slug: "layout-anpassen",
    area: "Einrichten und Sichern",
    title: "Layout und Texte anpassen",
    summary: "Logo, Farben und Standardtexte für Rechnungen und Angebote.",
    keywords: ["Layout", "Vorlage", "Logo", "Design", "Farbe", "Textbaustein", "Briefpapier"],
    steps: [
      { title: "Layouts", text: "Unter Einstellungen, Layouts, das Layout öffnen." },
      { title: "Design und Logo", text: "Aufbau, Schrift und Farben wählst du mit einem Klick, das Logo ziehst du hinein. Die Vorschau rechts zeigt sofort das Ergebnis." },
      { title: "Textbausteine", text: "Unter Textbausteine liegen Einleitungen, Schlusstexte und Bedingungen, die du in Dokumente übernimmst." },
    ],
  },
  {
    slug: "sicherung",
    area: "Einrichten und Sichern",
    title: "Sicherung einrichten",
    summary: "Deine Daten regelmäßig an einem zweiten Ort.",
    keywords: ["Sicherung", "Backup", "Datensicherung", "WebDAV", "iCloud", "Dropbox", "Wiederherstellen", "Zurückspielen"],
    steps: [
      { title: "Backup herunterladen", text: "Unter Einstellungen, Datensicherung & System lädt „Backup herunterladen“ alles als ZIP: Datenbank, Belege und Archiv." },
      { title: "Sicherung nach Zeitplan", text: "Besser automatisch: Einschalten und ein Ziel wählen, einen Ordner, SFTP, WebDAV oder S3-Speicher. Für iCloud gibt es eine Anleitung mit Kurzbefehl im Handbuch." },
      { title: "Kopie außerhalb des Servers", text: "Hier siehst du, wann zuletzt gesichert wurde. Bleibt es aus, warnt das Dashboard nach drei Tagen." },
      { title: "Sicherung zurückspielen", text: "Brauchst du eine Sicherung, klickst du an derselben Stelle auf „Sicherung zurückspielen“ und wählst die Datei. quittiert zeigt dir vorher, was sich ändert, und hebt deinen bisherigen Stand auf." },
    ],
  },
  {
    slug: "ki-assistent",
    area: "Einrichten und Sichern",
    title: "Mit einem KI-Assistenten arbeiten",
    summary: "Claude oder ein anderer Assistent legt Angebote und Rechnungen als Entwurf an.",
    keywords: ["KI", "Claude", "Assistent", "MCP", "automatisch", "YAML"],
    steps: [
      { title: "Zugang anlegen", text: "Unter Einstellungen, KI-Assistenten auf „Zugang anlegen“ und den Schritten folgen." },
      { title: "Was der Assistent darf", text: "Er liest Kunden, Leistungen und Angebote und legt Entwürfe an. Festschreiben und Versenden bleiben bei dir." },
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guideImage = (slug: string, index: number) => `/anleitungen/${slug}/${index + 1}.webp`;
