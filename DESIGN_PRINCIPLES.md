# Design-Prinzipien

Verbindlich für jede Seite, jedes Modal und jede neue Komponente. Wer etwas baut, prüft es gegen die Checkliste am Ende.

Das Ziel: Buchhaltung, die sich ruhig anfühlt. Wenig auf dem Bildschirm, eine klare nächste Handlung, Zahlen, die sich ohne Mühe lesen lassen.

## 1. Eine Hauptaktion pro Ansicht (Hick's Law)

- Jede Seite und jedes Modal hat **höchstens einen** Primär-Button (`<Button>` ohne `variant`, gefüllt in `--primary`).
- Alles andere ist sichtbar leiser:
  - `variant="outline"` für die zweitwichtigste Aktion (z. B. PDF, Speichern neben Festschreiben),
  - `variant="ghost"` für Abbrechen, Zurück, Filter zurücksetzen,
  - das `…`-Menü für alles Seltene oder Folgenreiche (Storno, Duplizieren, XRechnung, Export, Löschen).
- Wiederholte Zeilenaktionen (z. B. „Zuordnung bestätigen“ je Bankumsatz) sind `outline`. Die gefüllte Fläche bleibt der Sammelaktion der Seite vorbehalten.
- Die Kopfzeile ist Werkzeug, nicht Aufruf: „Neu“ und die Stoppuhr sind dort bewusst zurückhaltend, damit sie nicht mit der Hauptaktion der Seite konkurrieren.
- Löschen und Stornieren sind nie Primär-Buttons. Sie liegen im Menü und fragen nach.
- **Aktionen stehen nie als bloßer Text im Inhalt.** Neben oder unter Texten des Dokuments ist jede Aktion ein `outline`-Knopf mit Symbol („+ Rabatt“) und kleiner gesetzt als der Inhalt. `ghost` bleibt Abbrechen, Zurück und Werkzeugleisten vorbehalten.
- **Was das ganze Element betrifft** (verschieben, entfernen, fertig), steht in einer abgesetzten Fußzeile, nicht zwischen seinen Feldern.
- **Anlegen, Ändern und Verschieben sind sichtbar**, nicht nur erklärt: Plus an der Stelle, an der etwas entsteht (auch im leeren Zustand), Stift an Änderbarem, Griff an Ziehbarem. Ziehen hat immer eine Alternative mit Klick und mit Tastatur. Am Handy ersetzt „Sortieren“ mit großen Pfeilen den Griff.

## 1a. Gleiches verhält sich gleich

- **Klick auf eine Zeile oder Karte öffnet, was es zu ihr gibt.** Hat der Eintrag eine eigene Seite (Rechnung, Angebot, Beleg, Kunde, Projekt), öffnet der Klick die Seite. Hat er keine (Zeiteintrag, Fahrt, Leistung, Wiederkehrend, Textbaustein), öffnet der Klick auf die ganze Zeile das Bearbeiten-Fenster. Gesperrte Einträge führen dorthin, wo sie gebunden sind (abgerechnete Zeit → Rechnung, festgeschriebene Fahrt → Eigenbeleg). Nie ist nur der Titel klickbar, nie passiert gar nichts.
- **Bearbeiten ist ein Dialog in der Mitte**, auch beim Kunden; Kopf und Fuß stehen, der Inhalt scrollt. Seitenfenster rechts zeigen nur Einblicke (die Buchungen hinter einer Berichtszeile, Rücklage, Hilfe), nie Formulare. Ausnahme sind Rechnung und Angebot am großen Bildschirm: Dort stehen die Felder zu einer Stelle des Dokuments in einer Spalte daneben, weil man beim Schreiben das Dokument sehen muss. Die Spalte sperrt nichts und schließt mit `Esc`.
- **Navigation und Filter sehen verschieden aus.** Navigation wechselt die Seite: unterstrichene Bereichsreiter unter dem Titel (`sections` am `<PageHeader>` bzw. `<SectionTabs>`) oder ein Seitenmenü. Filter schränken nur die Liste ein: Pillen direkt über der Liste, neben Suche und Zeitraum. Zwei Reihen gleich aussehender Reiter übereinander gibt es nicht. (Ein grauer Umschalter im Titel wurde im Nutzertest übersehen und als Deko gelesen.)
- **Auswahlfelder sehen aus wie Felder.** Eine Auswahl mit Suche (Kunde, Projekt, Kategorie) bekommt `variant="field"`, nie `outline`: Pillen sind Knöpfe.
- **Dialogfuß überall gleich:** „Abbrechen“ (`ghost`) links, daneben die Hauptaktion, am Handy breit. Beim Anlegen heißt sie nach der Handlung („Projekt anlegen“), beim Bearbeiten „Speichern“.
- **Was nicht klickbar ist, sieht nicht so aus.** Kennzahlen und Hinweise stehen als Text, nicht in umrandeten Pillen. Eine Pille mit Rahmen ist ein Filter oder Knopf.
- **Zähler gehören zu dem, was darunter steht.** Filterzähler rechnen die Suche mit ein, und Kategorien überschneiden sich nicht.
- **Ausgeblendetes wird genannt.** Blendet ein voreingestellter Filter etwas aus (abgeschlossene Projekte), sagt ein Satz unter der Liste, wie viel, mit „Alle anzeigen“.
- **Geldbeträge sagen, was sie sind.** Netto oder brutto, gestellt oder bezahlt, Wert der Zeiten oder berechnet. Weichen zwei Zahlen zum selben Ding voneinander ab, erklärt ein Satz den Unterschied.
- **Seitlich scrollende Reihen zeigen es an.** Filter- und Reiterreihen, die auf dem Handy über den Rand laufen, bekommen `useScrollFade`: Der Rand blendet aus, solange dahinter noch etwas liegt.
- **Eine Handlung, ein Ablauf.** Derselbe Knopf tut überall dasselbe. „Zahlung erfassen“ öffnet in der Liste und in der Rechnung denselben Dialog und bucht nie sofort.
- **Jede Angabe einmal.** Detailseiten beginnen mit dem, was noch zu tun ist (offener Betrag, Frist). Was im Dokument daneben steht, wiederholt die Spalte nicht.
- **Aktionen erscheinen nicht erst mit der Maus.** Was nur bei Hover sichtbar ist, gibt es am Handy nicht.
- **Rückfrage nur vor Unwiderruflichem** (Löschen, Festschreiben), über `<ConfirmDialog>`: Titel und Knopf nennen die Handlung, der Text die Folge. Umkehrbares (Archivieren) geschieht sofort und bietet in der Meldung „Rückgängig“ an.
- **Nichts geht still verloren.** Formulare mit eigenem Speichern melden offene Änderungen mit `useUnsavedChanges` an. Beim Verlassen, egal auf welchem Weg, fragt eine gemeinsame Rückfrage: Speichern, Nicht speichern, Weiter bearbeiten. Wechsel per Code laufen über `leavePage`.
- **Fehlerhinweise verschwinden mit der Korrektur.** Formulare nutzen `useFieldErrors` (oder `clearFieldError` am `<form>`), geprüft wird wieder beim Speichern.
- **Nichts raten, was teuer wird.** Kunde und Projekt sind nur vorausgewählt, wenn der Weg dorthin sie vorgibt oder es keine Wahl gibt.
- **Kein gesperrter Hauptknopf ohne Erklärung.** Fehlt noch etwas, bleibt der Knopf bedienbar, nennt das Fehlende und führt zum ersten offenen Punkt.
- **Fester Ablauf, nummerierte Schritte.** Gehören Handlungen in eine Reihenfolge (abgeben, festhalten, zahlen), stehen sie als `<Step>` in einer Karte, Erledigtes mit Häkchen.
- **Vom Gegenstand aus weiterarbeiten.** Wer auf einem Kunden oder Projekt steht, legt von dort Neues an, und die Angaben sind schon eingetragen.
- **Ein Vorgang, eine Karte.** Was zusammen entschieden wird (Bankumsatz und Vorschlag), steht in einer Karte. Die Bestätigung steht beim Vorschlag, alle anderen Wege im abgesetzten Fuß, in fester Reihenfolge.
- **Eine Handlung, ein Name.** Der Knopf in der Liste heißt wie die Handlung auf der Seite dahinter (überfällig → „Zahlungserinnerung“, „1. Mahnung“ wie im Mahnwesen).

## 2. Komplexität erst zeigen, wenn sie gebraucht wird (Progressive Disclosure)

- Sichtbar sind die Felder, die in 80 % der Fälle reichen. Der Rest liegt hinter `<Disclosure>` (`src/components/disclosure.tsx`) oder einem Tab.
- Immer eingeklappt, solange leer und fehlerfrei:
  - E-Rechnung: Leitweg-ID, Käuferreferenz, Bestellnummer, ISO-Einheitencodes, BT-Nummern
  - abweichende Empfängeranschrift am Dokument
  - SKR03-Kontonummern, Netto/Vorsteuer-Aufteilung, OCR-Rohtext
  - DATEV-Berater-/Mandantennummer, Handelsregister, Nummernkreise
  - Stundensatz, Uhrzeiten und Leistung bei der Zeiterfassung
- Ein eingeklappter Bereich zeigt in seiner Kopfzeile, **was drin steht** („Leitweg-ID 1471…-84“, „3 von 15 Punkten offen“). Niemand soll aufklappen müssen, um zu erfahren, ob es etwas zu tun gibt.
- Enthält ein Bereich einen Fehler, öffnet er sich von selbst.
- Lange Formulare werden Seiten nach Thema, nicht nach Datenbank. Jede Seite speichert nur ihre Felder, und wer mit offenen Änderungen wechselt, wird gefragt.

## 3. Aktionen dort, wo die Hand schon ist (Fitts's Law)

- Detailansichten: Hauptaktion **oben rechts**, daneben Outline-Aktionen, ganz rechts das `…`-Menü.
- Formulare, Sheets und Dialoge: **unten rechts** „Speichern“, links davon „Abbrechen“ (ghost). Lange Formulare bekommen eine haftende Fußleiste.
- Klickziele sind mindestens 32 px hoch, Icon-Buttons mindestens 32 × 32 px.
- Kurze Wege: Status direkt in der Tabellenzeile ändern, Zeilen sind als Ganzes klickbar, Kontextmenü je Zeile. Kein Umweg über eine Detailseite für eine Ein-Klick-Änderung.

## 4. Sofortige Rückmeldung (Doherty Threshold)

- Kein Spinner über dem ganzen Bildschirm. Beim ersten Laden stehen Skeletons in der Form des späteren Inhalts (`<Suspense fallback>`).
- Jede Aktion antwortet in unter 400 ms sichtbar: Der Button zeigt seinen Zustand, die Zeile ändert sich sofort (`useOptimistic`), ein Toast bestätigt das Ergebnis.
- Schlägt etwas fehl, springt die Anzeige zurück und der Toast sagt, was zu tun ist.
- Meldungen verdecken keine Knöpfe: Am Handy stehen sie über Aktionsleiste und Tab-Leiste (`--toast-bottom`).
- Spinner nur **im** auslösenden Button, nie daneben oder darüber.

## 5. Nähe, Ähnlichkeit, Weißraum (Gestaltgesetze)

- Was zusammengehört, steht in einer Karte: weiße Fläche auf getöntem Grund, `rounded-xl`, kaum sichtbarer Rand statt Linie, Innenabstand `p-6` (Standard von `<Card>`). Dichte Listen und Tabellen in Karten dürfen `p-0` nutzen, die Zeilen selbst haben dann `px-6`.
- Abstand zwischen Karten und Abschnitten: `gap-6` bzw. `space-y-6`. Innerhalb einer Karte: `gap-4`, zwischen Label und Feld `gap-1.5`.
- Inhaltsbreite maximal `max-w-7xl`, Formulare maximal `max-w-3xl`. Leere Fläche ist gewollt.
- Gleiches sieht gleich aus: ein Stil für Status-Badges (`<StatusBadge>`), einer für Kennzahlen (`<Stat>` aus `src/components/stat.tsx`), einer für Filterleisten (Tabs links, Suche rechts), einer für Fortschritt (`<Meter>` mit `quotaTone`, `<ProgressRing>`), einer für Icons vor Kartentiteln (`<IconChip>`). Weitere Pillen über die Badge-Töne `success`, `warning`, `danger`, `info`, `neutral`, `accent`, nicht mit eigenen Klassen.
- Listen bestehen aus `<ListGroup>` und `<ListRow>` (`src/components/list`): gruppiert nach Dringlichkeit, Fälligkeit als Satz (`describeDue`), eine Outline-Aktion je Zeile, Beträge in fester Spalte rechtsbündig. Erledigtes startet eingeklappt, auch Tage in der Zeiterfassung sind Gruppen. Ohne Dringlichkeit (Kunden, Leistungen) ist es eine einfache Liste aus `<ListRow>`. Neue Listen bauen darauf auf und bringen keinen eigenen Zeilenstil mit.
- Farbe trägt Bedeutung und sonst nichts: Emerald = Geld eingegangen/erledigt, Amber = offen, Rose = überfällig/Fehler, Slate = Entwurf/neutral, Sky (`info`) = Hinweis. Status nie nur über Farbe, immer mit Icon und Text.
- **Marke Limette und Schwarz.** `primary` ist hell Fast-Schwarz (#161616), dunkel Limette: Hauptaktion, Auswahl (Segmented Control, Checkbox, Schalter), Fokusring, Fortschritt. Höchstens eine Hauptaktion pro Ansicht. Hover und Auswahl in Listen und Menüs sind ein Hauch Limette (`accent`).
- **Limette (`lime`) ist Fläche, nie Schrift.** Sie markiert die aktive Navigation und genau eine Kennzahl (Monatsumsatz im Dashboard). Auf Limette steht `lime-foreground` (Schwarz), nie Grau: Grau erreicht dort keine 4,5 : 1. Limettige Schrift oder Linien auf Hell brauchen `lime-ink` (#5C7A00), denn Limette auf Weiß hat nur 1,25 : 1. Limette bedeutet nie einen Status, „bezahlt“ bleibt Emerald.
- **Formen:** Knöpfe, Reiter, Umschalter und der aktive Menüpunkt sind Pillen (`rounded-full`); Eingabefelder und Karten bleiben eckig gerundet.
- Zurückhaltung: Rechnungen, Angebote, PDF und Vorschau bleiben ohne Akzent. Beträge stehen in der Schriftfarbe; Farbe nur, wo sie Bedeutung trägt. Keine Verläufe auf Daten, keine Bereichsfarben.

## 6. Typografie, Zahlen, Ton

- Alle Ziffern sind tabellarisch (`tabular-nums` gilt global). Beträge stehen rechtsbündig (`amount`), Nummern wie `ABC-R-20261112-0001` nutzen `num`.
- Beträge immer mit zwei Nachkommastellen und `€`, negative mit echtem Minus.
- Schriften: Titel und große Zahlen in Space Grotesk (`font-heading`), alles andere in Inter. **Größe statt Fettdruck:** Anzeigeschrift ab etwa 24 px (Seitentitel, Kennzahlen, Beträge im Kopf) in `font-medium` mit engem Abstand (`tracking-[-0.04em]`), kleine Überschriften (Karten, Gruppen) in `font-semibold`. Seitentitel `font-heading text-[1.875rem] sm:text-[3rem] font-medium`, Kartentitel `<CardTitle>`, Hilfstext `text-sm text-muted-foreground`. Wer eine neue Überschrift oder Kennzahl baut, nimmt `font-heading` und keine eigene Größe.
- Zeilen in Listen: Titel `text-sm font-medium`, Beträge `text-sm font-bold` (`amount`), Nebentext `text-sm text-muted-foreground`.
- Die App schreibt, wie man mit einer Kollegin spricht: per Du, kurz, konkret. Sie spricht nie als „wir“: lieber aktiv an dich („Du bekommst Vorschläge …“) oder neutral („Die Kundennummer wird automatisch vergeben.“).
- Texte an Kundinnen und Kunden (Vorlagen, Konditionen, E-Mails, Mahnungen, Nachfass-Text, Storno) stehen per Sie, oder per Du, wenn es beim Kunden so eingestellt ist (`addressForm`; neue Kundentexte nehmen `informal` entgegen und brauchen beide Fassungen). Wer allein arbeitet (Einzelunternehmen, Freiberufler, e. K., keine Rechtsform angegeben), schreibt in der **Ich-Form**: „anbei sende ich Ihnen meine Rechnung …“, kein „wir“, „uns“, „unser“. Firmen (GmbH, UG, GbR …) schreiben in der **Wir-Form**: „anbei senden wir Ihnen unsere Rechnung …“, kein „ich“, „mein“. Die Regel steckt in `usesFirstPerson` (Rechtsform in den Firmendaten); neue Kundentexte nehmen `firstPerson` entgegen, `tone.test.ts` prüft alle Formen. Neutral formulieren, wo ein Text für beide passen muss.
- Die App selbst spricht immer per **du** zu einer Person, nie „Sie“, „ihr“ oder „wir“.
  - statt „Es sind keine Datensätze vorhanden.“ → „Keine offenen Rechnungen. Zeit für eine Pause.“
  - statt „Vorgang erfolgreich abgeschlossen.“ → „Rechnung festgeschrieben.“
  - Fehlermeldungen sagen, was zu tun ist: „Bitte einen Kunden wählen.“
- Leere Zustände erklären in einem Satz den Nutzen und bieten genau eine Aktion an.
- Fachbegriffe, die das Gesetz vorgibt (Festschreiben, Stornorechnung, Leitweg-ID), bleiben. Sie bekommen beim ersten Auftreten einen erklärenden Halbsatz.

## 6a. Erklären statt Textwüste

- Fachbegriffe bekommen ein dezentes ⓘ neben dem Feldnamen: Hover zeigt einen Satz, Klick öffnet seitlich das Hilfe-Panel mit „Was ist das?“, „Wann trifft es zu?“, „Was macht die App?“.
- Alle Texte stehen zentral in `src/lib/help.ts` (ein Test prüft die Form). Neue Erklärung = neuer Eintrag dort, nie ein Textblock auf der Seite.
- Bausteine: `<HelpHint id="…" />` und `<FieldLabelWithHelp help="…">`. Das ⓘ steht neben dem `<label>`, nie darin (ein Button im Label ist ungültiges HTML).
- Paragrafen und Kennziffern gehören ins Hilfe-Panel bzw. klein neben den Klartext, nicht in Überschriften. Exporte für die Steuerberatung behalten die Fachbegriffe.
- Folgenreiche Aktionen (Festschreiben, Storno, Verbuchen) sagen, was passiert, und zeigen den Ausweg: „Vertippt? Storno und neue Rechnung, so ist es vorgesehen.“

## 7. Tastatur, Zugänglichkeit, kleine Bildschirme

- Jedes Modal schließt mit `Esc`, der erste sinnvolle Eingabepunkt hat beim Öffnen den Fokus.
- Die Tab-Reihenfolge folgt der Leserichtung. `Enter` sendet ein Formular ab, `⌘S` speichert in Editoren, `⌘K` öffnet die Suche.
- Jedes interaktive Element hat einen sichtbaren Fokusring (`focus-visible:ring-2`, global in `globals.css` abgesichert).
- Icon-Buttons haben ein `aria-label` und einen Tooltip.
- Die Kopfzeile bricht nie um: Unter `xl` schrumpft die Stoppuhr auf Zeit + Start, unter `md` die Suche auf ein Symbol. Geprüft bei 1024, 1280 und 390 px.
- Keine Seite scrollt horizontal, und nichts ragt aus seiner Karte. Breite Tabellen scrollen in ihrer eigenen Karte. Raster mit Spalten erst ab einem Breakpoint (`sm:grid-cols-2`) bekommen `grid-cols-1` als Grundlage, sonst drückt ein langer Inhalt die eine Spalte über den Rand.
- Hell und dunkel sind gleichwertig. Text erreicht mindestens 4,5 : 1 Kontrast, auch auf getönten Flächen (`muted-foreground` ist darauf abgestimmt; eigene Grautöne vermeiden).
- Klickziele mindestens 24 × 24 px (WCAG 2.2), auch kleine Pfeil- oder Löschknöpfe (`size-6`). Auf Touch-Geräten vergrößert `globals.css` die Trefferfläche von Knöpfen und Hilfe-Symbolen unsichtbar Richtung 44 px; Textknöpfe außerhalb von `Button` bekommen dafür `tap-target`.
- Jedes `<FieldLabel>` hat ein `htmlFor` und das Feld die passende `id` (`field-label.test.ts` prüft das). Über einer Umschalter-Gruppe steht `<FieldTitle>`, die Gruppe bekommt ein `aria-label`.
- „Zum Inhalt springen“ ist der erste Tab-Stopp jeder Seite und führt zu `#inhalt` (Layout).
- Der Name eines Bedienelements enthält seinen sichtbaren Text (kein abweichendes `aria-label`). Auswahlfelder mit `role="combobox"` brauchen ein eigenes `aria-label`, ihr Inhalt zählt nicht als Name.
- Tabs, die nur eine Liste filtern, bekommen `<Tabs filter>`. `ListGroup` liefert die Liste selbst: Zeilen direkt hinein, kein zusätzliches `<ul>`.
- `npm run test:a11y` prüft alle Hauptseiten automatisch nach WCAG 2.2 AA (axe), auch in der CI.

## 7a. Handy

- **Lesbar zuerst:** Kleintext (`text-xs`) ist auf dem Handy 13 px. Keine festen Pixelgrößen unter 12 px für Text in der Oberfläche.
- **Hauptaktion unten:** Detail- und Editorseiten legen ihre Aktionen auf dem Handy in eine feste Leiste über der Tab-Leiste (`max-md:fixed … bottom-[calc(4.75rem+env(safe-area-inset-bottom))]`), die Hauptaktion breit (`flex-1`), Nebenaktionen mit Symbol und Text, Seltenes im `…`-Menü. Die Seite lässt unten Platz (`max-md:pb-16`).
- **Felder in Fingergröße:** Eingaben und Auswahlfelder sind mindestens 44 px hoch mit 16 px Schrift. Das regelt `globals.css` für alle Stellen, eigene Höhen (`h-8`, `h-9`) gelten nur ab 768 px.
- **Symbole behalten ihren Text**, auch wenn es eng wird. Nur Symbol geht bei Eindeutigem (Suche, Schließen, Zurück, Pfeile). Passt „Filter“ oder „Export“ nicht, bekommt die Zeile weniger Inhalt oder eine zweite Zeile.
- **Halbe Breite nur für Kurzes:** Zwei Karten nebeneinander tragen am Handy Titel, Zahl und einen Satz. Rechenwege und Aufstellungen liegen dahinter.
- **Anlegen zuoberst:** Auf Listenseiten steht die Hauptaktion am Handy über Suche und Filtern und nimmt die ganze Breite ein.
- **Kein A4 in Daumengröße:** Dokumentvorschauen sind auf dem Handy ein Knopf („PDF ansehen“, „Vorschau ansehen“), keine eingebettete Seite.
- **Zurück immer oben links neben dem Titel:** über `<BackButton>`, 44 px mit Rand, nie unter einer Vorschau oder mitten auf der Seite. Offene Änderungen fragen vorher nach (`onLeave`).
- **Originale auf Tipp:** Beleg oder PDF öffnen über den ganzen Bildschirm, die Zurück-Taste des Telefons schließt nur diese Ansicht. Muss man beim Ausfüllen vergleichen, bleibt der Knopf im haftenden Kopf.
- **Nichts Wichtiges abschneiden:** Nummern und Unterzeilen dürfen auf dem Handy umbrechen (`md:truncate` statt `truncate`).
- **Listen kompakt:** `ListRow` legt auf dem Handy Datum/Frist und Aktion in eine gemeinsame zweite Zeile.
- **Kopfzeile ruhig:** Auf dem Handy nur Marke, Stoppuhr (ruhend nur der Start-Knopf) und Suche; Hell/Dunkel liegt unter „Mehr“.

## Checkliste vor jedem Merge

- [ ] Genau ein Primär-Button in der Ansicht?
- [ ] Seltene Felder eingeklappt, mit sprechender Zusammenfassung?
- [ ] Hauptaktion oben rechts (Detail) bzw. unten rechts (Formular)?
- [ ] Skeleton statt Spinner, Toast nach jeder Aktion?
- [ ] Karten mit `p-6`, Abstände `gap-6`?
- [ ] Leerer Zustand mit freundlichem Satz und einer Aktion?
- [ ] Titel und Zahlen mit `font-heading`, Listen mit `ListGroup`/`ListRow`?
- [ ] Mit Tastatur allein bedienbar, Fokus sichtbar?
- [ ] `npm run test:a11y` grün (neue Seite in `e2e/barrierefreiheit.spec.ts` eingetragen)?
- [ ] Bei 1024 px und 390 px Breite geprüft, kein horizontales Scrollen, nichts ragt aus seiner Karte (`e2e/mobil.spec.ts`)?
- [ ] Auf dem Handy: Hauptaktion in der Leiste unten, nichts Wichtiges abgeschnitten, keine eingebettete A4-Seite?

## Navigation

- Das Menü folgt dem Arbeitsablauf: Tagesgeschäft (Übersicht, Angebote, Rechnungen, Belege, Zeiterfassung), Geld, Stammdaten (Kunden, Projekte), Konfiguration. Neue Seiten kommen in `navGroups` (`src/config/navigation.ts`), nicht in die Sidebar-Komponente.
- **Das Menü wächst nicht nebenbei.** Eng Verwandtes bekommt keinen eigenen Punkt: Verwandte Seiten teilen sich Bereichsreiter (`sections` am `<PageHeader>`, Belege · Fahrten, Berichte mit Jahresabschluss), viele Bereiche bekommen ein Seitenmenü (Einstellungen mit Vorlagen). Der Menüpunkt gilt dort über `also` als aktiv, die Befehlspalette findet die Seite über `allNav`. Der Test `src/config/__tests__/navigation.test.ts` hält die elf Punkte fest; wer einen hinzufügt, begründet das.
- Ein Zähler am Menüpunkt (`badge`) steht nur, wenn etwas zu tun ist, und nur für Aufgaben, nie für Gesamtmengen. Farbe folgt dem Status (überfällig rose, zu prüfen amber, Hinweis grau). Eingeklappt erscheinen nur die dringenden Zähler, der Tooltip nennt immer den Klartext.
- Handy: Die drei Tabs sind `mobileTabs` (Übersicht, Angebote, Rechnungen), alles andere liegt unter „Mehr“; wartet dort etwas (Belege zu prüfen, Bankumsätze), zeigt „Mehr“ einen Punkt. Die Tab-Leiste ist 44 px und höher, Seiten lassen unten Platz (SidebarInset). Fixierte Leisten auf Seiten gehören über die Tab-Leiste (`max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))]`).
