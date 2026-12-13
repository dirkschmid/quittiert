import type { WorkModule } from "@/config/navigation";

/**
 * Anleitungen „So geht’s“: kurze Wege nach Aufgaben, je Schritt ein Satz und ein Bild. Die Bilder erzeugt
 * `npm run anleitungen` auf den Demo-Daten (e2e/anleitungen/), mit markierter Klickstelle; liegen unter
 * public/anleitungen/<slug>/<n>.jpg. Ändert sich die Oberfläche, scheitert der Lauf, statt still zu veralten.
 * Die Zahl der Schritte hier und der Bilder im Lauf muss übereinstimmen (prüft der Lauf).
 */
export type GuideStep = { title: string; text: string };
export type Guide = {
  slug: string;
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
    title: "Erste Rechnung schreiben",
    summary: "Vom leeren Entwurf bis zur bezahlten Rechnung.",
    keywords: ["Rechnung", "neu", "festschreiben", "Zahlung", "bezahlt"],
    steps: [
      { title: "Rechnung anlegen", text: "Unter Rechnungen auf „Rechnung schreiben“. Das geht auch über „Neu“ oben rechts von jeder Seite aus." },
      { title: "Kunde wählen", text: "Kunden auswählen oder tippen, um zu suchen. Anschrift, Zahlungsziel und Sprache kommen vom Kunden." },
      { title: "Positionen eintragen", text: "Bezeichnung, Menge und Einzelpreis netto. Summe und Steuer rechnet quittiert selbst, gespeichert wird mit ⌘S." },
      { title: "Festschreiben", text: "„Festschreiben“ vergibt die Rechnungsnummer und legt die Rechnung unveränderbar ab. Danach versendest du sie als PDF oder E-Rechnung." },
      { title: "Zahlung erfassen", text: "Ist das Geld da, in der Liste auf „Zahlung erfassen“. Mit dem Bankabgleich geht das auch automatisch." },
    ],
  },
  {
    slug: "projekt-aus-angebot",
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
    slug: "steuer-paket",
    title: "Steuer-Paket für die Steuerberatung",
    summary: "Alle Rechnungen, Belege und Auswertungen eines Zeitraums als ZIP, sortiert zum Aufbewahren.",
    keywords: ["Steuerberater", "Steuerberatung", "Export", "ZIP", "Ablage", "aufbewahren", "DATEV", "EÜR"],
    steps: [
      { title: "Berichte öffnen", text: "Unter Berichte Monat, Quartal oder Jahr wählen." },
      { title: "Steuer-Paket herunterladen", text: "„Steuer-Paket“ lädt ein ZIP: Einnahmen, Ausgaben je Monat, EÜR, Buchungsjournal und eine Übersicht aller Dateien." },
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guideImage = (slug: string, index: number) => `/anleitungen/${slug}/${index + 1}.jpg`;
