/**
 * Alle Hilfetexte der App an einer Stelle: einheitlich formuliert und prüfbar (ein Test sichert die Form).
 * Jeder Eintrag hat einen Satz für den Tooltip und drei Abschnitte für das Seitenpanel:
 * Was ist das? Wann trifft es zu? Was macht die App?
 *
 * Ton: per Du, kurz, ohne Paragrafen im Fließtext (die stehen höchstens in `law`). Keine Steuerberatung:
 * Wo es auf den Einzelfall ankommt, steht das dabei.
 */
import { ALL_ADDRESSES, PER_ADDRESS } from "@/lib/auth/brake";

const MINUTE_MS = 60_000;
/** Zeitfenster der Bremse als Text: „je Minute“, „in 10 Minuten“ */
const per = (windowMs: number) => (windowMs === MINUTE_MS ? "je Minute" : `in ${windowMs / MINUTE_MS} Minuten`);

export type HelpEntry = {
  title: string;
  /** Ein Satz für den Tooltip */
  short: string;
  what: string;
  when: string;
  app: string;
  /** Rechtsgrundlage zum Nachschlagen, klein am Ende */
  law?: string;
  /** Weiterführend innerhalb der App */
  link?: { label: string; href: string };
};

export const HELP = {
  festschreiben: {
    title: "Festschreiben",
    short: "Macht die Rechnung amtlich: Sie bekommt ihre Nummer und bleibt danach unverändert.",
    what: "Mit dem Festschreiben wird aus dem Entwurf eine echte Rechnung. Sie bekommt eine fortlaufende Nummer, und Inhalt, PDF und Beträge sind ab dann gesperrt.",
    when: "Sobald die Rechnung fertig ist und du sie verschicken willst. Vorher kannst du den Entwurf beliebig ändern oder löschen.",
    app: "Die App vergibt die Nummer lückenlos und archiviert PDF und XML unverändert. Vertippt? Kein Problem: Du stornierst die Rechnung und legst mit einem Klick eine korrigierte Kopie an. So ist es vorgesehen.",
    law: "Grundsätze ordnungsmäßiger Buchführung (GoBD): Buchungen dürfen nicht nachträglich verändert werden. § 14 UStG: fortlaufende Rechnungsnummer.",
  },
  storno: {
    title: "Storno und korrigierte Rechnung",
    short: "Hebt eine festgeschriebene Rechnung auf, indem eine Gegenrechnung sie auf 0,00 € ausgleicht.",
    what: "Eine Stornorechnung ist das Spiegelbild der ursprünglichen Rechnung mit negativem Betrag. Zusammen ergeben beide null, beide bleiben im Archiv.",
    when: "Wenn eine festgeschriebene Rechnung falsch ist: falscher Betrag, falscher Kunde, Tippfehler. Ganz normal und kein Fehler im Sinne des Finanzamts.",
    app: "Die App erstellt die Stornorechnung, markiert das Original als storniert und bietet dir an, sofort eine korrigierte Rechnung als Entwurf anzulegen, mit allen Positionen.",
    law: "§ 14c und § 17 UStG (Berichtigung), GoBD (keine Änderung, sondern Gegenbuchung).",
  },
  kleinunternehmer: {
    title: "Kleinunternehmer",
    short: "Bei kleinen Umsätzen stellst du Rechnungen ohne Umsatzsteuer und gibst keine Voranmeldungen ab.",
    what: "Eine Vereinfachung für kleine Unternehmen: keine Umsatzsteuer auf deinen Rechnungen, dafür kannst du die Umsatzsteuer aus deinen Ausgaben auch nicht zurückholen.",
    when: "Wenn dein Umsatz im Vorjahr höchstens 25.000 € und im laufenden Jahr höchstens 100.000 € (netto) beträgt und du dich dafür entschieden hast. Woher weißt du das? Du hast es im Fragebogen zur steuerlichen Erfassung angekreuzt.",
    app: "Rechnungen bekommen den Pflichthinweis, Ausgaben zählen brutto, Voranmeldung und Vorsteuer-Felder verschwinden. Ein Monitor zeigt dir, wie nah du an den Grenzen bist.",
    law: "§ 19 UStG (Fassung ab 2025).",
    link: { label: "Grenzen ansehen", href: "/berichte" },
  },
  "kleinunternehmer-grenzen": {
    title: "Grenzen für Kleinunternehmer",
    short: "Vorjahr höchstens 25.000 €, laufendes Jahr höchstens 100.000 € Umsatz netto.",
    what: "Zwei Grenzen entscheiden, ob du Kleinunternehmer bleiben darfst. Gezählt wird, was tatsächlich bei dir eingegangen ist, ohne Umsatzsteuer.",
    when: "Liegst du im Vorjahr über 25.000 €, bist du im neuen Jahr nicht mehr Kleinunternehmer. Überschreitest du im laufenden Jahr 100.000 €, gilt die Regelbesteuerung schon ab diesem Umsatz.",
    app: "Die App zählt deine Zahlungseingänge und warnt ab 80 % der Grenze. Wird es knapp, sprich früh mit deiner Steuerberatung.",
    law: "§ 19 Abs. 1 UStG.",
  },
  "ist-soll": {
    title: "Ist- oder Soll-Versteuerung",
    short: "Legt fest, ob die Umsatzsteuer beim Geldeingang (Ist) oder schon mit dem Rechnungsdatum (Soll) fällig wird.",
    what: "Legt fest, wann die Umsatzsteuer aus deinen Rechnungen ans Finanzamt geht: erst bei Zahlung (Ist) oder schon mit der Rechnung (Soll).",
    when: "Fast alle Freelancer haben die Ist-Versteuerung, weil sie kein Geld vorstrecken müssen. Woher weißt du das? Sie wird im Fragebogen zur steuerlichen Erfassung beantragt und steht im Bescheid des Finanzamts.",
    app: "Die App ordnet Umsätze in der Voranmeldung entsprechend zu: bei Ist nach Zahlungseingang, bei Soll nach Rechnungsdatum.",
    law: "§ 13 und § 20 UStG.",
  },
  "voranmeldung-zeitraum": {
    title: "Monatlich oder vierteljährlich",
    short: "Wie oft du die Umsatzsteuer-Voranmeldung abgibst, legt das Finanzamt fest.",
    what: "Der Zeitraum, für den du jeweils eine Voranmeldung abgibst.",
    when: "Das bestimmt das Finanzamt, meist nach der Höhe deiner Umsatzsteuer. Woher weißt du das? Es steht in dem Schreiben, mit dem du deine Steuernummer bekommen hast, oder im letzten Bescheid.",
    app: "Die App öffnet die Voranmeldung im passenden Zeitraum und erinnert dich an die Frist (10. des Folgemonats, mit Dauerfristverlängerung einen Monat später).",
    law: "§ 18 UStG.",
  },
  dauerfristverlaengerung: {
    title: "Dauerfristverlängerung",
    short: "Voranmeldung und Zahlung sind jeweils einen Monat später fällig.",
    what: "Auf Antrag verschiebt das Finanzamt die Frist für jede Voranmeldung um einen Monat: Januar ist dann erst am 10. März fällig statt am 10. Februar.",
    when: "Nur wenn du sie beantragt hast und das Finanzamt sie nicht abgelehnt hat. Woher weißt du das? Du hast den Antrag in ELSTER gestellt (Formular „Antrag auf Dauerfristverlängerung“); wer monatlich abgibt, zahlt dafür jedes Jahr bis zum 10. Februar eine Sondervorauszahlung von einem Elftel der Vorjahres-Zahllast.",
    app: "Die App rechnet Fristen im Kalender, im Dashboard und in den Berichten einen Monat später. Für die 10-Tage-Regel heißt das: Die Zahlung für Dezember ist erst im Februar fällig und zählt deshalb im neuen Jahr. Die Sondervorauszahlung erfasst du in den Berichten unter EÜR bei „Zahlungen ans Finanzamt“.",
    law: "§§ 46 bis 48 UStDV.",
  },
  "steuer-ruecklage": {
    title: "Steuer-Rücklage",
    short: "Ein Puffer, den du von jedem bezahlten Netto-Euro für spätere Steuern beiseitelegst.",
    what: "Ein grober Prozentsatz deiner Netto-Einnahmen für Einkommensteuer und Vorauszahlungen. Keine Steuerberechnung, sondern ein Sicherheitspolster.",
    when: "Immer, wenn eine Rechnung bezahlt wird. 35 % ist ein vorsichtiger Standard für die ersten Jahre; mit weniger Gewinn reichen oft 25 %. Gewerbesteuer und dein persönlicher Steuersatz sind darin nicht genau abgebildet.",
    app: "Die App rechnet bei jeder Zahlung vor, was du zurücklegen solltest, und vergleicht es mit dem, was du schon beiseitegelegt hast. Für den richtigen Satz frag deine Steuerberatung.",
  },
  "reverse-charge": {
    title: "Reverse Charge (Rechnung ins EU-Ausland)",
    short: "Rechnung ohne deutsche Umsatzsteuer an eine Firma in einem anderen EU-Land.",
    what: "Bei Leistungen an Unternehmen in anderen EU-Ländern zahlt dein Kunde die Umsatzsteuer in seinem Land. Deine Rechnung enthält keine deutsche Umsatzsteuer, dafür einen Pflichthinweis.",
    when: "Dein Kunde ist ein Unternehmen mit Sitz in einem anderen EU-Land und hat eine gültige USt-IdNr. Für Privatkunden im EU-Ausland gilt das nicht.",
    app: "Die App setzt alle Positionen auf 0 %, druckt den Hinweis auf die Rechnung und meldet den Umsatz in der Voranmeldung. Die zusätzliche Zusammenfassende Meldung an das Bundeszentralamt für Steuern erstellt sie nicht.",
    law: "§ 3a Abs. 2 und § 13b UStG, Zusammenfassende Meldung nach § 18a UStG.",
  },
  "reverse-charge-eingang": {
    title: "Reverse Charge auf einem Beleg",
    short: "Der Anbieter aus dem Ausland berechnet keine deutsche Umsatzsteuer, du meldest sie selbst an.",
    what: "Häufig bei Adobe, Google, Meta, Figma oder Canva mit Sitz in Irland: Auf der Rechnung steht „Reverse Charge“ und keine deutsche Umsatzsteuer. Die Steuer schuldest dann du.",
    when: "Wenn der Anbieter im Ausland sitzt und dich als Unternehmen abrechnet (oft, weil du deine USt-IdNr. angegeben hast).",
    app: "Stell am Beleg den Steuersatz auf 0 % und wähl, ob der Anbieter in der EU sitzt. Die App trägt 19 % Steuer in die Voranmeldung ein und zieht denselben Betrag als Vorsteuer wieder ab, du zahlst dafür also nichts. Das gilt für Dienstleistungen wie Software und Werbung, nicht für Waren aus dem Ausland und nicht für deutsche Rechnungen mit diesem Vermerk (z. B. Bauleistungen); markier solche Belege als Klärungsbedarf. Als Kleinunternehmer musst du die Steuer zahlen und dafür eine Voranmeldung abgeben. Das rechnet die App nicht, bitte mit deinem Finanzamt oder einer Steuerberatung klären.",
    law: "§ 13b UStG, Voranmeldung Kz 46/47 (EU) oder 84/85 (außerhalb der EU) und 67.",
  },
  xrechnung: {
    title: "XRechnung",
    short: "Eine Rechnung als Datei, die Computer lesen können; Pflicht vor allem bei Behörden.",
    what: "Eine elektronische Rechnung im XML-Format, zusätzlich zum PDF. Behörden und öffentliche Auftraggeber verlangen sie.",
    when: "Bei Kunden mit Leitweg-ID (Behörden) immer. Unter Firmen wird sie ab 2027 bzw. 2028 schrittweise Pflicht; Kleinunternehmer sind davon ausgenommen. Für Privatkunden brauchst du sie nicht.",
    app: "Die App prüft, ob alle Angaben für eine gültige XRechnung da sind, und erzeugt sie beim Festschreiben. Fehlt etwas, bleibt das PDF trotzdem gültig.",
    law: "§ 14 UStG (Fassung ab 2025), E-Rechnungsverordnungen von Bund und Ländern.",
  },
  vorsteuer: {
    title: "Vorsteuer",
    short: "Die Umsatzsteuer auf deinen Ausgaben, die du dir vom Finanzamt zurückholst.",
    what: "Auf fast jeder Rechnung, die du bezahlst, steckt Umsatzsteuer. Als regelbesteuertes Unternehmen ziehst du sie von der Umsatzsteuer ab, die du selbst einnimmst.",
    when: "Bei Regelbesteuerung und einer ordentlichen Rechnung auf dein Unternehmen. Als Kleinunternehmer gibt es keinen Vorsteuerabzug.",
    app: "Die App teilt Beträge in netto und Umsatzsteuer auf und rechnet die Vorsteuer in die Voranmeldung ein (nach Belegdatum).",
    law: "§ 15 UStG.",
  },
  kategorie: {
    title: "Kategorie",
    short: "Wofür das Geld ausgegeben wurde; daraus entsteht deine Gewinnermittlung.",
    what: "Jede Ausgabe gehört in eine Kategorie, etwa Software, Miete oder Fahrtkosten. Im Hintergrund steht ein Buchhaltungskonto (SKR03), das deine Steuerberatung kennt.",
    when: "Bei jedem Beleg. Unsicher? Markier den Beleg als „Klärungsbedarf“ und kläre ihn später.",
    app: "Die App schlägt eine Kategorie vor und sagt dir, warum, zum Beispiel wegen des Lieferanten. Du kannst sie jederzeit ändern. Typische Stolpersteine zeigt sie direkt darunter.",
  },
  vorschlag: {
    title: "Automatischer Vorschlag",
    short: "Die App erkennt typische Lieferanten und Wörter und schlägt daraus eine Kategorie vor.",
    what: "Ein Vorschlag auf Basis von Lieferant und Belegtext, kein Urteil. Er kann danebenliegen.",
    when: "Wenn im Lieferanten oder im erkannten Text ein bekanntes Wort steht, etwa „Adobe“ oder „Hotel“.",
    app: "Die App nennt das auslösende Wort. Passt es nicht, wählst du einfach eine andere Kategorie.",
  },
  gwg: {
    title: "Geräte bis 800 €",
    short: "Arbeitsgeräte bis 800 € netto setzt du sofort komplett ab; teurere über mehrere Jahre.",
    what: "Geringwertige Wirtschaftsgüter: Dinge, die du länger nutzt (Monitor, Tablet, Drucker) und die höchstens 800 € netto kosten.",
    when: "Bis 800 € netto (als Kleinunternehmer brutto) zählt der volle Betrag im Kaufjahr. Darüber musst du abschreiben, also auf die Nutzungsjahre verteilen.",
    app: "Die App schlägt diese Kategorie nur bis 800 € vor. Darüber erfasst du das Gerät am Beleg mit „Als Anlage erfassen“: Die App verteilt den Preis monatsgenau auf die Nutzungsdauer (Computer und Software laut BMF in einem Jahr) und zeigt die Abschreibung (AfA) in der EÜR. Geräte aus Privatbesitz legst du unter Anlagen ein.",
    law: "§ 6 Abs. 2 EStG (bis 800 €), § 7 Abs. 1 EStG (AfA), § 6 Abs. 1 Nr. 5 EStG (Einlage).",
  },
  kilometerpauschale: {
    title: "Kilometerpauschale",
    short: "0,30 € je gefahrenem Kilometer für betriebliche Fahrten mit dem privaten Auto.",
    what: "Statt Tank- und Werkstattbelege anteilig abzurechnen, setzt du für betriebliche Fahrten einen festen Satz je Kilometer an.",
    when: "Bei Fahrten mit deinem privaten Auto zu Kunden, Terminen oder Einkäufen für den Betrieb. Nicht für den täglichen Weg zur eigenen Betriebsstätte. Tankbelege für dasselbe Auto zählen dann nicht zusätzlich.",
    app: "Unter Fahrten erfasst du Strecke und Kilometer; die App erstellt einen Eigenbeleg und verbucht ihn als Fahrtkosten.",
    law: "§ 9 Abs. 1 Satz 3 Nr. 4a EStG, für Betriebsausgaben entsprechend.",
    link: { label: "Zu den Fahrten", href: "/fahrten" },
  },
  ausfuellhilfe: {
    title: "Ausfüllhilfe für die Steuererklärung",
    short: "Zeigt zu jeder Zahl die Zeile im amtlichen Formular, damit du sie nur noch überträgst.",
    what: "Mein ELSTER nimmt für die Jahreserklärungen keine Datei an. Deshalb stehen hier deine Zahlen in der Reihenfolge der Formulare. Ein Tipp auf den Betrag kopiert ihn.",
    when: "Nach dem Jahreswechsel, wenn alle Belege verbucht und die Voranmeldungen abgegeben sind. Ohne Steuerberatung ist die Abgabe bis Ende Juli des Folgejahres fällig.",
    app: "Jede Zeile lässt sich öffnen und zeigt die Buchungen dahinter. Welche Kategorie in welche Zeile gehört, hat quittiert nach dem amtlichen Vordruck zugeordnet. Im Zweifel frag deine Steuerberatung.",
    law: "§ 4 Abs. 3 EStG, § 60 Abs. 4 EStDV, § 18 Abs. 3 UStG.",
  },
  homeoffice: {
    title: "Homeoffice-Tage",
    short: "Für jeden Arbeitstag zu Hause zählen 6 € als Ausgabe, höchstens 1.260 € im Jahr.",
    what: "Eine Pauschale für die Arbeit in der eigenen Wohnung. Du brauchst kein eigenes Arbeitszimmer und keine Quittungen, nur eine Liste der Tage.",
    when: "Hast du für deine Selbständigkeit dauerhaft keinen anderen Arbeitsplatz, zählt jeder Tag, an dem du dafür zu Hause gearbeitet hast, auch wenn du am selben Tag im Büro deines Hauptjobs oder bei Kunden warst. Hast du dafür ein eigenes Büro, zählen nur Tage, an denen du überwiegend zu Hause gearbeitet hast und nicht dort warst. Je Tag gibt es die 6 € nur einmal, für alle Jobs zusammen. Setzt du ein Arbeitszimmer ab oder eine Zweitwohnung wegen des Jobs, gilt die Pauschale dafür nicht zusätzlich.",
    app: "Die App schlägt Tage mit erfasster Zeit vor, du bestätigst sie. In der EÜR stehen sie in der Zeile für die Tagespauschale, die Liste der Tage liegt im Steuer-Paket.",
    law: "§ 4 Abs. 5 Satz 1 Nr. 6c EStG, BMF-Schreiben vom 15.08.2023.",
    link: { label: "Zu den Homeoffice-Tagen", href: "/homeoffice" },
  },
  versicherungen: {
    title: "Versicherungen",
    short: "Nur betriebliche Versicherungen sind Betriebsausgaben, private nicht.",
    what: "Betrieblich sind etwa Berufshaftpflicht oder die Inhaltsversicherung fürs Büro. Kranken-, Renten-, Lebens-, Berufsunfähigkeits- und Hausratversicherung sind privat.",
    when: "Bei jedem Versicherungsbeleg. Private Policen setzt du teils in der Einkommensteuererklärung als Vorsorge an, nicht hier.",
    app: "Die App schlägt bei privaten Policen keine Kategorie vor und warnt, wenn der Beleg danach aussieht.",
  },
  privatanteil: {
    title: "Privat mitgenutzt",
    short: "Wird etwas auch privat genutzt, zählt nur der betriebliche Anteil.",
    what: "Handyvertrag, Internetanschluss oder manche Abos nutzt du oft auch privat. Absetzbar ist nur der Teil, der auf den Betrieb entfällt.",
    when: "Bei allem, was du nicht ausschließlich beruflich nutzt. Den Anteil schätzt du nachvollziehbar, zum Beispiel anhand einer typischen Woche.",
    app: "Trag als Betrag nur den betrieblichen Anteil ein und notier den Prozentsatz in der Notiz. Der Originalbeleg bleibt unverändert archiviert.",
  },
  bewirtung: {
    title: "Geschäftsessen",
    short: "Essen mit Geschäftspartnern: 70 % absetzbar, Anlass und Gäste sind Pflicht.",
    what: "Bewirtung von Kunden oder Geschäftspartnern aus geschäftlichem Anlass. Dein eigenes Essen allein ist keine Bewirtung.",
    when: "Wenn du jemanden aus geschäftlichem Grund einlädst. Auf den Beleg gehören Ort, Datum, Anlass, Teilnehmer und Betrag.",
    app: "Die App fragt Anlass und Gäste ab und rechnet in der EÜR 70 % als Ausgabe; die Umsatzsteuer ziehst du bei Regelbesteuerung voll ab.",
    law: "§ 4 Abs. 5 Nr. 2 EStG.",
  },
  geschenke: {
    title: "Geschenke an Kunden",
    short: "Geschenke an Kunden und Geschäftspartner: absetzbar bis 50 € je Person und Jahr.",
    what: "Präsente an Menschen außerhalb deines Betriebs, etwa Wein oder ein Buch zu Weihnachten. Bewirtung beim Geschäftsessen zählt nicht dazu.",
    when: "Zählen alle Geschenke an dieselbe Person im Jahr zusammen höchstens 50 € (netto, als Kleinunternehmer brutto), sind sie Ausgabe. Darüber zählt das ganze Geschenk nicht, und bei Regelbesteuerung entfällt auch die Vorsteuer.",
    app: "Die App weist am Beleg auf die Grenze hin. Notier in der Notiz, wer das Geschenk bekommen hat; bei mehreren Empfängern auch den Betrag je Person. Geschenke über der Grenze verbuchst du nicht als Ausgabe.",
    law: "§ 4 Abs. 5 Satz 1 Nr. 1 und Abs. 7 EStG, § 15 Abs. 1a UStG.",
  },
  einlage: {
    title: "Geräte aus Privatbesitz",
    short: "Was du vor der Selbstständigkeit gekauft hast und jetzt beruflich nutzt, kannst du einlegen und abschreiben.",
    what: "Eine Einlage bringt ein privates Gerät in den Betrieb, etwa Laptop, Handy, Monitor oder Schreibtisch. Abgesetzt wird der Restwert, nicht der damalige Kaufpreis.",
    when: "Vor allem im ersten Jahr, wenn du mit Geräten startest, die du schon hattest. Sie sollten überwiegend beruflich genutzt werden; bei gemischter Nutzung frag im Zweifel deine Steuerberatung.",
    app: "Unter Anlagen gibst du Kaufdatum und Kaufpreis an. Die App rechnet den Restwert zum Tag der Einlage aus und verteilt ihn auf die verbleibende Nutzungsdauer. Computer und Software setzt sie wie beim Kauf im Jahr der Einlage ganz ab.",
    law: "§ 6 Abs. 1 Nr. 5 EStG, § 7 Abs. 1 Satz 5 EStG.",
    link: { label: "Zu den Anlagen", href: "/anlagen?einlage" },
  },
  klaerungsbedarf: {
    title: "Klärungsbedarf",
    short: "Für Belege, bei denen du noch unsicher bist: Notiz dran, später klären.",
    what: "Ein Zwischenstand zwischen „Zu prüfen“ und „Verbucht“. Der Beleg ist gesichert, aber noch nicht in deinen Zahlen.",
    when: "Wenn du nicht weißt, wohin ein Beleg gehört, oder etwas nachfragen willst, etwa den Privatanteil oder ob ein Gerät abgeschrieben werden muss.",
    app: "Eine Kategorie ist dafür nicht nötig. Die App sammelt diese Belege unter „Klärungsbedarf“ und erinnert dich daran. In EÜR und Voranmeldung zählen sie erst nach dem Verbuchen.",
  },
  verbuchen: {
    title: "Verbuchen",
    short: "Übernimmt den Beleg in deine Zahlen; danach lässt er sich nicht mehr löschen.",
    what: "Mit dem Verbuchen wird der Beleg Teil deiner Buchhaltung: Er zählt in EÜR und Voranmeldung.",
    when: "Wenn Lieferant, Datum, Betrag und Kategorie stimmen. Unsicher? Lieber „Klärungsbedarf“.",
    app: "Verbuchte Belege bleiben aufbewahrt (mindestens acht Jahre) und lassen sich nicht löschen; Angaben wie die Kategorie kannst du noch korrigieren.",
    law: "§ 147 AO (Aufbewahrung).",
  },
  ustva: {
    title: "Umsatzsteuer-Voranmeldung",
    short: "Die regelmäßige Meldung an das Finanzamt, wie viel Umsatzsteuer du einnimmst und abziehst.",
    what: "Du meldest die Umsatzsteuer aus deinen Rechnungen und ziehst die Umsatzsteuer aus deinen Ausgaben ab. Den Rest zahlst du, ein Minus bekommst du zurück.",
    when: "Bei Regelbesteuerung monatlich oder vierteljährlich, bis zum 10. des Folgemonats, online über ELSTER.",
    app: "Die App rechnet die Werte aus und zeigt sie mit den Kennziffern des ELSTER-Formulars. Als Datei liest Mein ELSTER alle Werte auf einmal ein, mit dem Kopier-Knopf überträgst du einzelne Werte im richtigen Format. Nicht enthalten sind Reverse-Charge-Einkäufe und Barverkäufe ohne Rechnung.",
    law: "§ 18 UStG.",
  },
  "mein-elster-datei": {
    title: "Datei für Mein ELSTER",
    short: "Mein ELSTER liest die Voranmeldung aus dieser Datei ein, statt dass du jede Kennziffer abtippst.",
    what: "Eine XML-Datei mit Zeitraum, Steuernummer und allen Kennziffern der Voranmeldung, im Format, das Mein ELSTER beim Formular „Umsatzsteuer-Voranmeldung“ unter Datenübernahme als XML-Import annimmt.",
    when: "Wenn die Voranmeldung fertig ist: Datei laden, in Mein ELSTER einlesen, dort prüfen und absenden.",
    app: "quittiert schreibt nur die Datei und sendet selbst nichts. Anmelden, Prüfen und Absenden machst du in Mein ELSTER mit deinem eigenen Zugang. Gibt es für den Zeitraum schon eine Abgabe, ist die Datei als Berichtigung gekennzeichnet. Für die Steuernummer im ELSTER-Format braucht quittiert das Bundesland deines Finanzamts.",
    law: "§ 18 UStG; Kz 10 kennzeichnet eine berichtigte Anmeldung.",
  },
  "voranmeldung-abgegeben": {
    title: "Abgegebene Voranmeldung",
    short: "Hält fest, was du ans Finanzamt gemeldet hast, damit spätere Änderungen auffallen.",
    what: "Ein Abdruck der Werte, die du in ELSTER übertragen hast, samt der Belege und Zahlungen dahinter. Jede Berichtigung wird als neue Version gespeichert.",
    when: "Direkt nachdem du die Voranmeldung in ELSTER abgeschickt hast.",
    app: "Ändert sich danach etwas, das den Zeitraum betrifft, fragt die App vorher nach, protokolliert die Änderung und zeigt, welche Werte abweichen. Dann gibst du eine berichtigte Voranmeldung ab und markierst sie hier erneut.",
    law: "§ 18 UStG, berichtigte Voranmeldung; GoBD (Nachvollziehbarkeit).",
  },
  "ust-zahlung": {
    title: "Umsatzsteuer ans Finanzamt",
    short: "Hält fest, wann du die Umsatzsteuer gezahlt oder erstattet bekommen hast.",
    what: "Die EÜR zählt nach Geldfluss. Neben den Rechnungen und Belegen gehört deshalb auch das Geld dazu, das du ans Finanzamt überweist oder von dort zurückbekommst.",
    when: "Sobald du eine Voranmeldung bezahlt oder eine Erstattung erhalten hast. Kleinunternehmer brauchen das nicht.",
    app: "Du erfasst Betrag und Zahlungsdatum an der abgegebenen Voranmeldung, oder buchst die Überweisung im Bankabgleich. Nachzahlungen und Erstattungen aus der Jahreserklärung und die Sondervorauszahlung erfasst du in den Berichten unter EÜR bei „Zahlungen ans Finanzamt“. Eine Zahlung oder Erstattung bis zum 10. Januar für Dezember (oder das 4. Quartal) zählt noch zum Vorjahr, wenn sie auch bis dahin fällig war. Mit Dauerfristverlängerung (Einstellung unter Besteuerung) ist Dezember erst am 10. Februar fällig, dann zählt sie im neuen Jahr. Das Jahr lässt sich von Hand ändern, etwa wenn der 10. Januar auf ein Wochenende fällt.",
    law: "§ 11 Abs. 2 EStG (Abfluss, 10-Tage-Regel); Anlage EÜR 2026 Zeilen 18 und 59 (2025: 18 und 58).",
    link: { label: "Berichte", href: "/berichte" },
  },
  aenderungsprotokoll: {
    title: "Änderungsprotokoll",
    short: "Zeigt, was an einem verbuchten Beleg oder einer Zahlung wann geändert wurde.",
    what: "Jede Änderung an Verbuchtem wird mit Zeitpunkt, Ort (z. B. Beleg-Formular, Bankabgleich), altem und neuem Wert festgehalten. Einträge lassen sich nicht löschen.",
    when: "Immer, wenn du einen verbuchten Beleg änderst, eine Zahlung erfasst oder entfernst.",
    app: "Die App schreibt das Protokoll automatisch. Betrifft eine Änderung eine schon gemeldete Voranmeldung, steht das dabei.",
    law: "GoBD, Unveränderbarkeit und Nachvollziehbarkeit (§ 146 Abs. 4 AO).",
  },
  kennziffer: {
    title: "Kennziffern (Kz)",
    short: "Die Feldnummern im ELSTER-Formular, damit du jeden Wert an die richtige Stelle tippst.",
    what: "ELSTER nummeriert seine Felder, zum Beispiel Kz 81 für Umsätze zu 19 %. Sie helfen nur beim Übertragen.",
    when: "Beim Ausfüllen der Voranmeldung in ELSTER.",
    app: "Die App zeigt den Klartext groß und die Kennziffer klein daneben.",
  },
  euer: {
    title: "Einnahmenüberschussrechnung (EÜR)",
    short: "Deine Gewinnermittlung: Einnahmen minus Ausgaben, gezählt nach Geldeingang und -ausgang.",
    what: "Die einfache Gewinnermittlung für Freelancer und kleine Unternehmen. Sie gehört jedes Jahr zur Steuererklärung (Anlage EÜR).",
    when: "Immer, solange du nicht bilanzieren musst, was für Freiberufler nie und für kleine Gewerbe selten der Fall ist.",
    app: "Die App zählt Zahlungseingänge und bezahlte Belege im Zeitraum. Die Zeilennummern der Anlage EÜR stehen im Export für deine Steuerberatung.",
    law: "§ 4 Abs. 3 EStG.",
  },
  "verfuegbares-netto": {
    title: "Verfügbares Netto",
    short: "Was dir vom Geldeingang dieses Jahres nach Steuern ungefähr bleibt.",
    what: "Dein Überschuss im laufenden Jahr, abzüglich der Steuer-Rücklage und der Umsatzsteuer, die nur durch dich hindurchläuft.",
    when: "Als Orientierung, nicht als Kontostand: Zahlungen ans Finanzamt und Privatentnahmen kennt die App nicht.",
    app: "Die App nimmt den EÜR-Überschuss, zieht die Rücklage und die enthaltene Umsatzsteuer ab und zeigt die Rechnung darunter.",
  },
  anmeldungen: {
    title: "Anmeldungen",
    short: "Zeigt jeden Versuch, mit Passwort oder Einrichtungs-Code hereinzukommen, und Fehlversuche anderer Zugänge.",
    what: "Ein Protokoll mit Zeitpunkt, Ergebnis, Adresse und Programm. Dazu kommen Fehlversuche mit KI-Schlüssel oder Kalender-Link; deren erfolgreiche Abrufe stehen nicht darin, sonst wäre die Liste voll davon.",
    when: "Wenn du wissen willst, ob jemand versucht hat, in deine Buchhaltung zu kommen. Gab es seit deiner letzten Anmeldung Fehlversuche, weist dich ein Hinweis oben nach dem Anmelden darauf hin.",
    app: `Bei vielen Fehlversuchen bremst die App: höchstens ${PER_ADDRESS.max} ${per(PER_ADDRESS.windowMs)} von einer Adresse und ${ALL_ADDRESSES.max} ${per(ALL_ADDRESSES.windowMs)} insgesamt. „Gebremst“ heißt abgewiesen, ohne das Passwort zu prüfen. Fehlversuche stehen auch im Protokoll des Servers (bei Fly.io mit „fly logs“), dort zusätzlich die mit falschem Sicherungs-Schlüssel.`,
  },
  "erweiterte-funktionen": {
    title: "Erweiterte Funktionen",
    short: "Blendet Spezialfunktionen ein, die die meisten nicht brauchen.",
    what: "Angebote aus YAML importieren, Altbelege übernehmen und ein Wochenlimit für abgerechnete Stunden.",
    when: "Wenn du Angebote automatisiert erstellst, alte Rechnungen nachträgst oder neben einer Anstellung arbeitest.",
    app: "Ausgeschaltet bleiben die Funktionen unsichtbar; deine Daten bleiben erhalten.",
  },
} satisfies Record<string, HelpEntry>;

export type HelpId = keyof typeof HELP;

export const helpEntry = (id: HelpId): HelpEntry => HELP[id];
