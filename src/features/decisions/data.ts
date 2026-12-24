/**
 * Regeln und Entscheidungen, die für quittiert festgelegt wurden.
 * Die Seite /regeln rendert diese Liste. Neue Entscheidung = neuer Eintrag hier,
 * `since` verweist auf die Version im CHANGELOG.md (ein Test prüft das).
 */

export type DecisionStatus = "gilt" | "offen";

export type Decision = {
  id: string;
  /** Kurzer Titel der Regel */
  title: string;
  /** Was gilt (bei offenen Punkten: die Frage) */
  rule: string;
  /** Warum so entschieden wurde (bei offenen Punkten: der Stand) */
  why: string;
  /** Version aus dem CHANGELOG, in der die Regel eingeführt wurde */
  since?: string;
  /** Wo man die Regel in der App sieht oder einstellt */
  where?: { label: string; href: string };
  status: DecisionStatus;
};

export type DecisionSection = {
  id: string;
  title: string;
  intro: string;
  items: Decision[];
};

const gilt = (d: Omit<Decision, "status">): Decision => ({ ...d, status: "gilt" });
const offen = (d: Omit<Decision, "status" | "since">): Decision => ({ ...d, status: "offen" });

export const decisionSections: DecisionSection[] = [
  {
    id: "rechnungen",
    title: "Rechnungen und Steuern",
    intro: "Was beim Schreiben, Festschreiben und Verbuchen von Rechnungen gilt.",
    items: [
      gilt({
        id: "festschreiben",
        title: "Festschreiben sperrt das Dokument",
        rule: "Nach dem Festschreiben lässt sich eine Rechnung nicht mehr ändern. Korrigiert wird nur mit einer Stornorechnung.",
        why: "Die GoBD verlangen unveränderbare Belege. PDF und XRechnung werden mit SHA-256 archiviert, Datenbank-Trigger sperren das Dokument.",
        since: "0.5.0",
        where: { label: "Rechnungen", href: "/rechnungen" },
      }),
      gilt({
        id: "nummer-beim-festschreiben",
        title: "Die Nummer kommt erst beim Festschreiben",
        rule: "Entwürfe haben keine Nummer. Sie wird beim Festschreiben vergeben und danach nie mehr geändert.",
        why: "So entstehen keine Lücken im Nummernkreis, wenn ein Entwurf verworfen wird.",
        where: { label: "Rechnungen", href: "/rechnungen" },
      }),
      gilt({
        id: "nummernformat",
        title: "Nummernformat mit Firmenkürzel",
        rule: "Rechnung ABC-R-20261112-0001, Angebot ABC-A-…, Storno ABC-S-…. Der Zähler läuft je Art fortlaufend über alle Tage, Jahre und Kunden und wird nie zurückgesetzt (…-0001, …-0002, …). Das Datum in der Nummer ist nur Information. Das Kürzel hat 2 bis 3 Großbuchstaben.",
        why: "Das Format ist ohne Kundenkürzel sofort eindeutig. Bereits vergebene Nummern bleiben unverändert (GoBD).",
        since: "0.21.0",
        where: { label: "Einstellungen, Dokumente & Nummern", href: "/einstellungen/dokumente" },
      }),
      gilt({
        id: "altbelege",
        title: "Von Hand erstellte Belege behalten ihre Nummer",
        rule: "Rechnungen und Angebote aus der Zeit vor der App werden als „Altbeleg“ importiert: mit Originalnummer, Original-PDF (unverändert archiviert, SHA-256) und festgeschrieben. Der App-Zähler bleibt unberührt, neue Belege folgen dem Nummernformat. Eine verschickte, ersetzte Rechnung wird nicht gelöscht, sondern importiert und per Stornorechnung storniert.",
        why: "Eine Rechnungsnummer muss eindeutig sein, ein bestimmtes Format schreibt § 14 UStG nicht vor. Umnummerieren würde Belege ändern, die der Kunde schon hat (GoBD).",
        since: "0.41.0",
        where: { label: "Altbeleg importieren", href: "/altbeleg" },
      }),
      gilt({
        id: "angebotsformat",
        title: "Angebote folgen einem festen Format",
        rule: "Jeder Abschnitt trägt genau einen Preis mit drei Angaben: preis (aufwand, pauschale), verbindlichkeit (fest, richtwert, option) und takt (einmalig, monatlich, jährlich). Die Angebotssumme enthält nur feste, einmalige Beträge. Richtwerte, Optionen und laufende Kosten stehen getrennt.",
        why: "Angebote entstehen mit KI aus YAML. Ein festes Raster vermeidet Sonderlösungen pro Angebot und falsche Summen. Leistungen ohne Preis gibt es nicht, sie gehören in den Abschnitt, der den Preis trägt.",
        since: "0.43.0",
        where: { label: "Format", href: "/angebote" },
      }),
      gilt({
        id: "steuer-ruecklage",
        title: "Steuer-Rücklage: 35 % vom Netto, erst bei Zahlungseingang",
        rule: "Aus dem Netto bezahlter Rechnungen legst du den eingestellten Anteil (Standard 35 %) für Steuern beiseite. Offene Rechnungen zählen erst, wenn das Geld da ist, und stehen bis dahin als „kommt noch“ auf dem Dashboard. Was du schon zurückgelegt hast, trägst du pro Jahr von Hand ein, daraus ergibt sich „noch zurückzulegen“.",
        why: "Du kannst nur beiseitelegen, was du hast. Netto, weil Umsatzsteuer nicht dir gehört. Es ist ein Richtwert aus den Einnahmen, keine Steuerberechnung: Ausgaben und Freibeträge senken die tatsächliche Steuer.",
        since: "0.42.0",
        where: { label: "Einstellungen, Steuern", href: "/einstellungen/steuern" },
      }),
      gilt({
        id: "pflichtangaben",
        title: "Pflichtangaben werden vor dem Festschreiben geprüft",
        rule: "Geprüft werden § 14 Abs. 4 und § 14a UStG. Bis 250 € brutto gelten die Erleichterungen der Kleinbetragsrechnung (§ 33 UStDV).",
        why: "Fehlt eine Pflichtangabe, ist die Rechnung steuerlich angreifbar. Der Hinweis steht am Feld und nennt die Rechtsgrundlage.",
        since: "0.11.0",
        where: { label: "Rechnung schreiben", href: "/rechnungen/neu" },
      }),
      gilt({
        id: "zahlungsstatus",
        title: "Der Status ergibt sich aus den Zahlungen",
        rule: "Offen, teilbezahlt und bezahlt folgen allein den gebuchten Zahlungen. Überfällig ist, was nach Fälligkeit noch offen ist.",
        why: "Ein Status, der von Hand gesetzt wird, kann der Summe der Zahlungen widersprechen.",
        since: "0.5.0",
        where: { label: "Rechnungen", href: "/rechnungen" },
      }),
      gilt({
        id: "storno",
        title: "Storno mit eigener Rechnung",
        rule: "Eine Stornorechnung (XRechnung Typ 384) bezieht sich auf das Original und behält dessen Sprache. Rückerstattungen werden nicht gebucht.",
        why: "Festgeschriebene Rechnungen bleiben unverändert, der Storno macht die Korrektur nachvollziehbar.",
        since: "0.5.0",
      }),
      gilt({
        id: "steuerprofil",
        title: "Steuerprofil: Kleinunternehmer ist voreingestellt",
        rule: "Bei neuer Installation gilt § 19 UStG. Jedes Dokument merkt sich den Steuerstatus zum Zeitpunkt der Ausstellung, alte Rechnungen behalten ihn.",
        why: "Ein späterer Wechsel zur Regelbesteuerung darf bereits ausgestellte Rechnungen nicht verändern.",
        since: "0.13.0",
        where: { label: "Einstellungen, Steuern", href: "/einstellungen/steuern" },
      }),
      gilt({
        id: "umsatzgrenzen",
        title: "Umsatzgrenzen für Kleinunternehmer",
        rule: "25.000 € im Vorjahr und 100.000 € im laufenden Jahr. Ab 80 % der Grenze warnt die App.",
        why: "Wer die Grenze reißt, wird umsatzsteuerpflichtig. Die Frühwarnung gibt Zeit zu reagieren.",
        since: "0.13.0",
        where: { label: "Berichte", href: "/berichte" },
      }),
      gilt({
        id: "eur",
        title: "EÜR nach Zufluss und Abfluss",
        rule: "Einnahmen zählen nach Zahlungseingang, Ausgaben nach Zahlungsdatum (§ 11 EStG). Bewirtung ist zu 70 % abziehbar. Die Vorsteuer (Kz 66) rechnet nach Belegdatum, Einkäufe mit Reverse Charge (Kz 46/47, 84/85 und 67) ebenso.",
        why: "So verlangt es das Steuerrecht. Belege ohne Zahlungsdatum zählen erst, wenn sie als bezahlt markiert sind.",
        since: "0.13.0",
        where: { label: "Berichte", href: "/berichte" },
      }),
      gilt({
        id: "ust-zahlungen",
        title: "Umsatzsteuer-Zahlungen in der EÜR",
        rule: "Zahlungen ans Finanzamt zählen als Ausgabe, Erstattungen als Einnahme, nur für Regelbesteuerte. Eine Zahlung oder Erstattung vom 1. bis 10. Januar für Dezember zählt zum Vorjahr, wenn sie auch bis dahin fällig war; mit Dauerfristverlängerung (Einstellung unter Besteuerung; Dezember fällig am 10. Februar) zählt sie im neuen Jahr. Das Jahr lässt sich von Hand ändern. Nachzahlungen aus der Jahreserklärung und die Sondervorauszahlung zählen im Jahr der Zahlung.",
        why: "So verlangt es die 10-Tage-Regel im Steuerrecht (§ 11 Abs. 2 EStG). Weil sich Auslegung und Wochenenden auswirken, ist die Zuordnung sichtbar und änderbar.",
        since: "0.75.0",
        where: { label: "Berichte", href: "/berichte" },
      }),
      gilt({
        id: "reverse-charge",
        title: "EU Reverse Charge",
        rule: "Alle Positionen bekommen 0 % und die Kategorie AE, der Pflichthinweis steht in der Dokumentsprache. Beide USt-IdNrn. sind Pflicht, auch für Kleinunternehmer.",
        why: "Ohne beide Nummern ist die Rechnung bei grenzüberschreitenden Leistungen nicht gültig (§ 14a UStG).",
        since: "0.29.0",
      }),
      gilt({
        id: "beleg-aus-bank",
        title: "Beleg aus dem Bankabgleich: der Umsatz liefert das Zahldatum",
        rule: "Beim Hochladen an einer Abbuchung kommt „bezahlt am“ immer aus dem Umsatz; Betrag, Lieferant und Belegdatum nur, wenn der Beleg selbst nichts hergibt. Der Beleg ist sofort zugeordnet und wartet aufs Verbuchen. Ohne eigenen Beleg genügt der Kontoauszug als Nachweis.",
        why: "Der Bankumsatz ist der sichere Beleg für die Zahlung, der Beleg selbst für Inhalt und Steuer. So entfällt das Abtippen, und nichts wird ungeprüft verbucht.",
        since: "0.51.0",
        where: { label: "Bankabgleich", href: "/bankabgleich" },
      }),
      gilt({
        id: "voranmeldung-abgegeben",
        title: "Gemeldetes bleibt sichtbar, Änderungen werden protokolliert",
        rule: "Eine als abgegeben markierte Voranmeldung wird mit allen Posten gespeichert, jede Berichtigung als neue Version. Änderungen in gemeldeten Zeiträumen fragen vorher nach, blockieren aber nicht. Jede Änderung an Verbuchtem steht im Änderungsprotokoll; Abgaben und Protokoll sind unveränderbar.",
        why: "Sonst verschieben sich gemeldete Werte unbemerkt. Die GoBD verlangen, dass Änderungen an Gebuchtem nachvollziehbar bleiben.",
        since: "0.49.0",
        where: { label: "Berichte", href: "/berichte" },
      }),
      gilt({
        id: "ku-grenze-festschreiben",
        title: "Kleinunternehmer-Grenze vorsichtig prüfen, nicht sperren",
        rule: "Beim Festschreiben zählt die App eingegangene Entgelte, offene festgeschriebene Rechnungen des Jahres und die neue Rechnung. Ab 80 % ein Hinweis, über 100.000 € oder bei einem Vorjahr über 25.000 € eine Warnung mit Schnellweg zur Regelbesteuerung. Festschreiben bleibt möglich.",
        why: "Wird die Grenze überschritten, braucht schon diese Rechnung Umsatzsteuer. Nur Eingänge zu zählen hieße, eine große unbezahlte Rechnung zu spät zu bemerken.",
        since: "0.47.0",
      }),
      gilt({
        id: "lieferanten-gedaechtnis",
        title: "Deine frühere Zuordnung geht vor",
        rule: "Hat ein Lieferant schon verbuchte Belege, schlägt die App deren häufigste Kategorie der letzten 10 vor (bei Gleichstand die jüngste), vor jedem Schlagwort. Steuersatz nur, wenn der Beleg keinen hat; den Anlass eines Geschäftsessens nur per Klick.",
        why: "Was du einmal entschieden hast, ist für diesen Lieferanten meist wieder richtig. Anlässe sind je Essen verschieden und werden deshalb nicht still übernommen.",
        since: "0.48.0",
        where: { label: "Belege", href: "/belege" },
      }),
      gilt({
        id: "belege-vorschlag",
        title: "Vorschläge erklären, Stolpersteine zeigen, nichts entscheiden",
        rule: "Die App schlägt eine Kategorie vor und nennt den Grund (Lieferant oder Wort im Belegtext). Über 800 € netto gibt es keinen Vorschlag für Geräte, für private Versicherungen gar keinen. Hinweise zu Reverse Charge, Tanken neben der Kilometerpauschale, Privatanteil und Geschäftsessen stehen direkt am Beleg.",
        why: "Ein falscher Vorschlag, dem man vertraut, schadet mehr als keiner. Wer den Grund sieht, kann ihn prüfen. Steuerliche Einzelfälle bleiben Sache der Steuerberatung.",
        since: "0.46.0",
        where: { label: "Belege", href: "/belege" },
      }),
      gilt({
        id: "klaerungsbedarf",
        title: "Unsichere Belege parken statt raten",
        rule: "Ein Beleg kann mit Notiz als „Klärungsbedarf“ markiert werden, ohne Kategorie. Er ist gesichert, zählt aber erst nach dem Verbuchen in EÜR und Voranmeldung. Verbuchte Belege lassen sich nicht zurück in die Klärung schieben.",
        why: "Wer unsicher ist, soll nicht raten müssen. Die Berichte sagen, wie viele Belege noch fehlen, damit nichts vergessen wird.",
        since: "0.46.0",
        where: { label: "Belege", href: "/belege" },
      }),
      gilt({
        id: "storno-korrektur",
        title: "Nach dem Storno die korrigierte Rechnung",
        rule: "Nach einem Storno bietet die App an, eine korrigierte Rechnung als Entwurf anzulegen: mit Kunde, Texten und allen Positionen, Datum heute, Steuer nach dem heutigen Profil. Gibt es schon einen solchen Entwurf, öffnet sie diesen.",
        why: "Storno und neue Rechnung ist der vorgesehene Weg (GoBD). Ohne Kopie müsste man alles neu tippen und hätte Angst vor dem Storno.",
        since: "0.46.0",
      }),
      gilt({
        id: "dokumentsprache",
        title: "Dokumentsprache Deutsch oder Englisch",
        rule: "Die Sprache gilt je Dokument, der Kunde liefert den Standard, auch bei Rechnungen aus der Zeiterfassung. Umwandlung und Storno behalten die Sprache des Ausgangsdokuments. Mahnungen bleiben deutsch. Textbausteine, Leistungen und Vorlagen-Texte haben eine englische Fassung; fehlt sie, gilt die deutsche (bei Einleitung und Schlusstext ein eingebauter englischer Text, passend zur Rechtsform). Beim Sprachwechsel tauschen unveränderte Bausteine und Katalog-Positionen mit. Die englischen Felder erscheinen erst mit „Dokumente auch auf Englisch“, das sich bei Nutzung selbst einschaltet.",
        why: "Die Sprache gehört zum festgeschriebenen Inhalt und ist deshalb gesperrt.",
        since: "0.29.0",
      }),
    ],
  },
  {
    id: "wochenlimit",
    title: "Wochenlimit für abgerechnete Stunden",
    intro: "Du machst das nebenberuflich neben einem 40-Stunden-Job und darfst höchstens 8 Stunden pro Woche abrechnen.",
    items: [
      gilt({
        id: "limit-warnung",
        title: "Nur warnen, nie blockieren",
        rule: "Die App weist auf das Limit hin. Speichern und Festschreiben bleiben immer möglich.",
        why: "Du entscheidest, ob eine Überschreitung vertretbar ist. Die App sorgt nur dafür, dass du sie siehst.",
        since: "0.38.0",
        where: { label: "Einstellungen, Wie du arbeitest", href: "/einstellungen/arbeitsweise" },
      }),
      gilt({
        id: "limit-zaehlt-rechnungen",
        title: "Es zählt nur, was auf Rechnungen steht",
        rule: "Erfasste Zeit zählt nicht. Gezählt werden Stundenpositionen auf Rechnungen. Ein Tagessatz zählt 8 Stunden, Stornos mindern.",
        why: "Du kannst Stunden über einen längeren Leistungszeitraum strecken. Erst die Rechnung legt fest, wann sie anfallen.",
        since: "0.38.0",
      }),
      gilt({
        id: "limit-verteilung",
        title: "Stunden verteilen sich über den Leistungszeitraum",
        rule: "Jede Rechnung verteilt ihre Stunden gleichmäßig nach Kalendertagen auf die Wochen ihres Leistungszeitraums. Ohne Zeitraum zählt das Rechnungsdatum. Eine Woche läuft von Montag bis Sonntag.",
        why: "Wer eine Rechnung über vier Wochen streckt, belastet jede Woche nur anteilig.",
        since: "0.38.0",
      }),
      gilt({
        id: "limit-entwuerfe",
        title: "Entwürfe zählen mit",
        rule: "Auch ungeschriebene Rechnungsentwürfe laufen in die Wochensumme ein.",
        why: "Die Warnung soll schon beim Schreiben greifen, nicht erst nach dem Festschreiben.",
        since: "0.38.0",
        where: { label: "Rechnungen", href: "/rechnungen" },
      }),
      gilt({
        id: "limit-schwellen",
        title: "Ampel: ab 75 % gelb, über dem Limit rot",
        rule: "Bis 75 % ist alles grün, ab 75 % gelb, über dem Limit rot. Das Dashboard meldet „Wochenlimit fast erreicht“ bzw. „überschritten“.",
        why: "Die Vorwarnung lässt Luft, bevor das Limit erreicht ist.",
        since: "0.38.0",
        where: { label: "Zeiterfassung", href: "/zeiterfassung" },
      }),
      gilt({
        id: "limit-abrechenbar",
        title: "Nur abrechenbare Zeit steht im Ausblick",
        rule: "Die Karte in der Zeiterfassung nennt als „noch nicht abgerechnet“ nur Zeit aus abrechenbaren Projekten und sagt, über wie viele Wochen du sie abrechnen müsstest. Ohne hinterlegtes Limit gibt es keine Hinweise.",
        why: "Nicht abrechenbare Zeit wird nie zur Rechnung und darf deshalb nicht in die Planung einfließen.",
        since: "0.38.0",
        where: { label: "Zeiterfassung", href: "/zeiterfassung" },
      }),
    ],
  },
  {
    id: "menue",
    title: "Menü und Handy",
    intro: "Wie die Navigation aufgebaut ist und was die Zähler bedeuten.",
    items: [
      gilt({
        id: "menue-gruppen",
        title: "Menü nach Arbeitsablauf",
        rule: "Tagesgeschäft, Geld, Stammdaten, Konfiguration. Neue Seiten kommen in die Konfiguration der Navigation, nicht in die Sidebar-Komponente.",
        why: "Das Menü folgt dem Weg einer Rechnung statt der Technik dahinter.",
        since: "0.36.0",
      }),
      gilt({
        id: "menue-zaehler",
        title: "Zähler nur für Aufgaben",
        rule: "Ein Zähler steht nur, wenn etwas zu tun ist, und nie für Gesamtmengen. Überfällig ist rot, zu prüfen gelb, offene Umsätze grau. Ab 100 steht „99+“.",
        why: "Eine Zahl, die immer da ist, wird überlesen.",
        since: "0.36.0",
      }),
      gilt({
        id: "menue-eingeklappt",
        title: "Eingeklappt nur die dringenden Zähler",
        rule: "Die eingeklappte Sidebar zeigt nur rote und gelbe Zähler als kleine Zahl am Icon. Der Tooltip nennt immer den Klartext.",
        why: "Mehr Zähler machen die schmale Leiste unruhig.",
        since: "0.36.0",
      }),
      gilt({
        id: "handy-tabs",
        title: "Handy: untere Tab-Leiste",
        rule: "Heute, Rechnungen, „+“, Belege und Mehr. Alles andere liegt unter „Mehr“. Es gibt keinen Hamburger und keinen Drawer.",
        why: "Die wichtigsten Wege sind mit dem Daumen erreichbar.",
        since: "0.36.0",
      }),
      gilt({
        id: "pwa",
        title: "Als App installierbar, ohne Offline-Modus",
        rule: "Auf dem iPhone über Teilen und „Zum Home-Bildschirm“. Die App lädt ihre Daten vom Server, Updates kommen mit jedem Deploy.",
        why: "Buchhaltungsdaten sollen nie veraltet auf dem Gerät liegen. Das Icon mit den Initialen „EM“ ist ein Platzhalter bis zum Logo.",
        since: "0.37.0",
      }),
    ],
  },
  {
    id: "design",
    title: "Design",
    intro: "Die Prinzipien stehen ausführlich in DESIGN_PRINCIPLES.md. Hier die Kurzfassung.",
    items: [
      gilt({
        id: "design-hauptaktion",
        title: "Eine Hauptaktion pro Ansicht",
        rule: "Höchstens ein gefüllter Primär-Button. Alles andere ist Outline oder Ghost, Seltenes und Folgenreiches liegt im „…“-Menü. Löschen und Stornieren sind nie Primär.",
        why: "Wer nur eine Wahl hat, entscheidet schneller.",
      }),
      gilt({
        id: "design-disclosure",
        title: "Seltenes bleibt eingeklappt",
        rule: "Felder, die selten gebraucht werden, liegen hinter einem Aufklapper. Dessen Kopfzeile verrät, was drin steht. Bei einem Fehler öffnet er sich selbst.",
        why: "Sichtbar ist, was in 80 % der Fälle reicht.",
      }),
      gilt({
        id: "design-listen",
        title: "Listen nach Dringlichkeit",
        rule: "Rechnungen und Belege stehen in Gruppen mit Anzahl und Summe, Erledigtes startet eingeklappt. Die Fälligkeit steht als Satz („46 Tage überfällig“), je Zeile gibt es eine passende Aktion.",
        why: "Du siehst zuerst, was auf dich wartet.",
        since: "0.33.0",
      }),
      gilt({
        id: "design-feedback",
        title: "Skeleton statt Spinner, Toast nach jeder Aktion",
        rule: "Beim Laden stehen Platzhalter in der Form des Inhalts. Aktionen antworten in unter 400 ms sichtbar, Spinner gibt es nur im auslösenden Button.",
        why: "Die App fühlt sich so schnell an, wie sie ist.",
      }),
      gilt({
        id: "design-farben",
        title: "Farbe trägt Bedeutung",
        rule: "Grün heißt Geld eingegangen oder erledigt, Gelb offen, Rot überfällig oder Fehler, Grau Entwurf. Ein Status steht nie nur als Farbe, immer mit Icon und Text.",
        why: "Farbe allein ist für manche Menschen nicht lesbar.",
      }),
      gilt({
        id: "design-schrift",
        title: "Space Grotesk für Titel und Zahlen, Inter für den Rest",
        rule: "Seitentitel und große Zahlen in Space Grotesk, Fließtext, Tabellen und Beträge in Listen in Inter. Beträge immer mit zwei Nachkommastellen und „€“. Die Schrift wird mit der App ausgeliefert.",
        why: "Titel bekommen Haltung, kleine Ziffern bleiben ruhig, und es gibt keine Anfrage an Google.",
        since: "0.32.0",
      }),
      gilt({
        id: "design-geraete",
        title: "Hell und Dunkel gleichwertig, ab 390 px",
        rule: "Beide Modi sind gleich gepflegt, jede Seite funktioniert ab 390 px ohne horizontales Scrollen. Text erreicht mindestens 4,5 : 1 Kontrast, jedes Element hat einen sichtbaren Fokus.",
        why: "Die App ist auch ein Handy-Werkzeug und soll per Tastatur bedienbar sein.",
      }),
    ],
  },
  {
    id: "ton",
    title: "Texte und Ton",
    intro: "Wie die App spricht und wie deine Schreiben an Kundinnen und Kunden klingen.",
    items: [
      gilt({
        id: "ton-app",
        title: "Die App spricht per Du, kurz und konkret",
        rule: "Nie „wir“. Entweder aktiv an dich („Du bekommst Vorschläge …“) oder neutral („Die Kundennummer wird automatisch vergeben.“). Fehlermeldungen sagen, was zu tun ist.",
        why: "Die App ist ein Werkzeug von einer Person für eine Person.",
        since: "0.28.0",
      }),
      gilt({
        id: "ton-kunden",
        title: "Kundentexte per Sie, in der Ich- oder Wir-Form",
        rule: "Vorlagen, Konditionen, E-Mail-Texte, Mahnungen, Nachfass-Text und Storno schreiben „anbei sende ich Ihnen meine Rechnung“, solange du allein arbeitest (Einzelunternehmen, Freiberufler, e. K. oder keine Rechtsform). Mit einer Rechtsform wie GmbH, UG oder GbR heißt es „anbei senden wir Ihnen unsere Rechnung“. Unveränderte Standardtexte wechseln mit, wenn du die Rechtsform änderst; eigene Texte bleiben. Ein Test prüft beide Formen.",
        why: "Wer allein arbeitet, schreibt als eine Person. Eine Firma spricht als mehrere.",
        since: "0.28.0",
        where: { label: "Layouts", href: "/vorlagen" },
      }),
      gilt({
        id: "ton-leer",
        title: "Leere Zustände: ein Satz, eine Aktion",
        rule: "Statt „Keine Datensätze vorhanden“ steht ein freundlicher Satz mit genau einer Aktion, zum Beispiel „Keine offenen Rechnungen. Zeit für eine Pause.“",
        why: "Ein leerer Bildschirm soll nie wie ein Fehler wirken.",
      }),
      gilt({
        id: "ton-fachbegriffe",
        title: "Gesetzliche Fachbegriffe bleiben",
        rule: "Festschreiben, Stornorechnung und Leitweg-ID behalten ihren Namen und bekommen beim ersten Auftreten einen erklärenden Halbsatz.",
        why: "Wer googelt, soll den Begriff wiederfinden.",
      }),
    ],
  },
  {
    id: "betrieb",
    title: "Betrieb und Zusammenarbeit",
    intro: "Wie Änderungen ins Live-System kommen und wie deine Daten geschützt sind.",
    items: [
      gilt({
        id: "betrieb-merge",
        title: "Gemergt wird nur nach deinem ausdrücklichen „Ja merge“",
        rule: "Änderungen laufen über einen Pull Request. Ein Merge nach main löst den Deploy aus und wird erst nach deiner Freigabe gemacht.",
        why: "Jeder Merge verändert das Live-System und manchmal die Datenbank. Die Entscheidung bleibt bei dir.",
      }),
      gilt({
        id: "betrieb-ci",
        title: "Ohne grüne CI kein Merge",
        rule: "Build und Tests laufen bei jedem Pull Request. Der Deploy läuft nur nach einem Push auf main.",
        why: "Ein roter Build gelangt so nie ins Live-System.",
        since: "0.17.0",
      }),
      gilt({
        id: "betrieb-backup",
        title: "Vor jeder Migration wird die Datenbank gesichert",
        rule: "Beim Start im Live-Betrieb entsteht ein geprüftes Backup (die letzten 10 bleiben), erst danach laufen die Migrationen. Neue Spalten werden nur hinzugefügt, bestehende Daten bleiben unberührt.",
        why: "Schlägt eine Migration fehl, gibt es immer einen Stand, auf den du zurückgehen kannst.",
        since: "0.18.0",
        where: { label: "Datensicherung", href: "/einstellungen/system" },
      }),
      gilt({
        id: "betrieb-github-backup",
        title: "Nächtliche, verschlüsselte Kopie über GitHub",
        rule: "Jede Nacht holt ein GitHub-Job die komplette Sicherung ab, prüft sie, verschlüsselt sie mit deinem Passwort und legt sie 30 Tage als Artefakt ab. Fehlt ein Secret oder schlägt der Abruf fehl, wird der Job rot.",
        why: "Ohne Kopie außerhalb von Fly gehen Datenbank und Auto-Backups gemeinsam verloren, wenn das Volume ausfällt. Ein NAS ist keine Voraussetzung mehr.",
        since: "0.40.0",
        where: { label: "Datensicherung", href: "/einstellungen/system" },
      }),
      gilt({
        id: "betrieb-backup-streaming",
        title: "Sicherung wird gestreamt, nicht im Speicher gebaut",
        rule: "Die Sicherung wird Datei für Datei gelesen und sofort ausgeliefert. Im Arbeitsspeicher liegt immer nur ein kleiner Block, egal wie groß Belege und Archiv werden. Ab 4 GiB bricht sie mit Fehler ab, statt ein kaputtes ZIP zu liefern.",
        why: "Der Fly-Rechner hat 512 MB RAM. Eine Sicherung, die komplett im Speicher entsteht, würde mit wachsendem Archiv irgendwann den Server abstürzen lassen.",
        since: "0.41.0",
        where: { label: "Datensicherung", href: "/einstellungen/system" },
      }),
      gilt({
        id: "betrieb-backup-alarm",
        title: "Alarm nach 3 Tagen ohne externe Sicherung",
        rule: "Als externe Sicherung zählt der nächtliche Abruf oder ein Download von Hand. Ist die letzte länger als 3 Tage her oder gab es noch nie eine, steht auf dem Dashboard ein roter Hinweis.",
        why: "Ein Backup, das still ausfällt, merkt man erst im Ernstfall.",
        since: "0.40.0",
        where: { label: "Datensicherung", href: "/einstellungen/system" },
      }),
      gilt({
        id: "betrieb-nas",
        title: "NAS als optionale zweite Kopie",
        rule: "Das Skript scripts/nas-backup-pull.sh holt die Sicherung auf ein NAS und behält 30 Stände. Es ist vorbereitet, aber nicht eingerichtet und nicht nötig.",
        why: "Die Kopie über GitHub deckt den Ausfall des Servers ab. Ein NAS wäre eine zusätzliche, unbegrenzt aufbewahrte Ablage.",
        since: "0.20.0",
      }),
      gilt({
        id: "betrieb-daten",
        title: "Daten bleiben außerhalb von Git",
        rule: "Datenbank, Uploads und Archiv liegen in storage/ und landen nie im Repository, auch nicht im Deploy-Paket.",
        why: "Buchhaltungsdaten gehören nicht in ein Code-Repository.",
        since: "0.10.0",
      }),
      gilt({
        id: "betrieb-tests",
        title: "Tests laufen auf eigener Datenbank",
        rule: "Unit-Tests und End-to-End-Tests nutzen eigene Testdatenbanken. Die echte Datenbank wird nie berührt, dafür gibt es eine Sperre im Code. Ein Restore-Test spielt bei jedem Lauf eine Sicherung zurück und prüft Datenbank, Dateien und Prüfsummen.",
        why: "Ein Test darf nie deine Buchhaltung verändern.",
        since: "0.19.0",
      }),
      gilt({
        id: "betrieb-login",
        title: "Ein Benutzer, alles hinter dem Login",
        rule: "Alle Seiten und Schnittstellen sind passwortgeschützt. Öffentlich sind nur Login und statische Dateien wie Manifest und Icons, die Installation als App braucht sie.",
        why: "Die App enthält Finanzdaten und ist öffentlich im Netz erreichbar.",
        since: "0.17.0",
      }),
      gilt({
        id: "betrieb-changelog",
        title: "Jede Änderung bekommt Version und Changelog-Eintrag",
        rule: "Der Eintrag nennt, was neu ist, was sich geändert hat, was behoben wurde und was du wissen solltest. FEATURES.md wird mitgepflegt.",
        why: "So lässt sich später nachvollziehen, wann etwas und warum sich geändert hat.",
      }),
    ],
  },
  {
    id: "offen",
    title: "Noch offen",
    intro: "Fragen, die noch nicht entschieden sind, und bekannte Lücken.",
    items: [
      offen({
        id: "offen-primaerfarbe",
        title: "Primärfarbe der App",
        rule: "Welche Farbe soll die App tragen?",
        why: "Bisher gilt das neutrale Dunkelblau. Die Entscheidung hängt am Logo.",
      }),
      offen({
        id: "offen-logo",
        title: "Logo statt „EM“-Icon",
        rule: "Sobald es ein Logo gibt, ersetzt es die Initialen.",
        why: "Dafür genügen vier Dateien in public/ (apple-touch-icon, icon-192, icon-512, icon-maskable-512).",
      }),
      offen({
        id: "offen-sonnenuntergang",
        title: "Hell und Dunkel nach Sonnenuntergang",
        rule: "Soll die App abends automatisch auf Dunkel wechseln?",
        why: "Heute startet sie hell, du schaltest von Hand um.",
      }),
      offen({
        id: "offen-karten",
        title: "Eine Karte oder je Gruppe eine Karte",
        rule: "Sollen die Gruppen einer Liste in einer gemeinsamen Karte stehen oder jede in einer eigenen?",
        why: "Heute hat jede Gruppe ihren Kopf, die Karte ist gemeinsam.",
      }),
      offen({
        id: "offen-mahnen",
        title: "Sammelaktion Mahnen",
        rule: "Mehrere überfällige Rechnungen auf einmal mahnen.",
        why: "„Mahnen“ öffnet heute die einzelne Rechnung.",
      }),
      offen({
        id: "offen-eur",
        title: "EÜR ist vorläufig",
        rule: "Privatanteile und Geldeinlagen fehlen noch.",
        why: "Bitte die Zahlen vor der Abgabe mit der Steuerberatung gegenprüfen.",
      }),
      offen({
        id: "offen-erstattung",
        title: "Rückerstattung nach Storno",
        rule: "Eine Rückerstattung nach einem Storno wird nicht gebucht.",
        why: "Sie muss bisher manuell berücksichtigt werden.",
      }),
      offen({
        id: "offen-versand",
        title: "Direkter E-Mail-Versand",
        rule: "Rechnungen werden heute als Paket und Text zum Kopieren vorbereitet, nicht aus der App verschickt.",
        why: "Das Versenden läuft über dein eigenes Postfach.",
      }),
    ],
  },
];

export const allDecisions: Decision[] = decisionSections.flatMap((s) => s.items);
