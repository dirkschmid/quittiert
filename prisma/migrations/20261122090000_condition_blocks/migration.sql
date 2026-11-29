-- Textbausteine für Konditionen (Einstellungen › Textbausteine), mit Grundbestand per Sie
CREATE TABLE "ConditionBlock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "defaultOn" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "ConditionBlock_key_key" ON "ConditionBlock"("key");

INSERT INTO "ConditionBlock" ("id", "key", "title", "text", "defaultOn", "sort", "updatedAt") VALUES
  ('cb_zahlung', 'zahlung', 'Zahlung', 'Zahlbar innerhalb von {zahlungsziel} Tagen nach Rechnungsdatum ohne Abzug.', 1, 0, CURRENT_TIMESTAMP),
  ('cb_abrechnung_aufwand', 'abrechnung_aufwand', 'Abrechnung nach Aufwand', 'Abgerechnet wird der tatsächliche Aufwand in Viertelstunden mit Tätigkeitsnachweis. Zeichnet sich ab, dass ein Kontingent nicht ausreicht, melde ich mich, bevor es überschritten wird.', 0, 10, CURRENT_TIMESTAMP),
  ('cb_teilabrechnung', 'teilabrechnung', 'Teilabrechnung', 'Bei Projekten über mehrere Monate rechne ich monatlich den erbrachten Aufwand bzw. die abgeschlossenen Abschnitte ab.', 0, 20, CURRENT_TIMESTAMP),
  ('cb_mitwirkung', 'mitwirkung', 'Mitwirkung', 'Inhalte, Zugänge und Freigaben stellen Sie rechtzeitig bereit. Verzögerungen dadurch verschieben die vereinbarten Termine entsprechend.', 1, 30, CURRENT_TIMESTAMP),
  ('cb_termine', 'termine', 'Termine', 'Termine gelten ab vollständiger Bereitstellung der benötigten Unterlagen. Mehraufwand durch Verzögerungen auf Ihrer Seite rechne ich nach Aufwand ab.', 0, 40, CURRENT_TIMESTAMP),
  ('cb_aenderungen', 'aenderungen', 'Änderungen', 'Änderungswünsche nach Freigabe oder außerhalb des beschriebenen Umfangs rechne ich nach Absprache zum Stundensatz von {stundensatz} netto ab.', 1, 50, CURRENT_TIMESTAMP),
  ('cb_abnahme', 'abnahme', 'Abnahme', 'Nach Fertigstellung prüfen Sie die Leistung innerhalb von 14 Tagen. Melden Sie in dieser Zeit keine wesentlichen Mängel, gilt die Leistung als abgenommen, spätestens mit ihrer produktiven Nutzung.', 0, 60, CURRENT_TIMESTAMP),
  ('cb_richtwerte', 'richtwerte', 'Richtwerte', 'Als Richtwert gekennzeichnete Beträge sind Schätzungen. Verbindlich werden sie zum jeweils genannten Zeitpunkt; größere Abweichungen kündige ich vorher an.', 0, 70, CURRENT_TIMESTAMP),
  ('cb_nebenkosten', 'nebenkosten', 'Nebenkosten', 'Reisekosten, Unterkunft und Fremdleistungen (z. B. Lizenzen, Hosting) sind nicht enthalten und werden nach Beleg bzw. Absprache berechnet.', 0, 80, CURRENT_TIMESTAMP),
  ('cb_nutzungsrechte', 'nutzungsrechte', 'Nutzungsrechte', 'Mit vollständiger Bezahlung erhalten Sie die einfachen, zeitlich unbegrenzten Nutzungsrechte für den vereinbarten Zweck.', 0, 90, CURRENT_TIMESTAMP),
  ('cb_haftung', 'haftung', 'Haftung', 'Ich hafte unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper oder Gesundheit. Bei leichter Fahrlässigkeit hafte ich nur für die Verletzung wesentlicher Vertragspflichten, begrenzt auf den vorhersehbaren, vertragstypischen Schaden.', 0, 100, CURRENT_TIMESTAMP),
  ('cb_absage', 'absage', 'Absage von Einsätzen', 'Bei Absage eines Einsatztags weniger als 14 Tage vorher berechne ich 50 %, weniger als 3 Tage vorher 100 % des Tagessatzes.', 0, 110, CURRENT_TIMESTAMP),
  ('cb_gueltigkeit', 'gueltigkeit', 'Gültigkeit', 'Dieses Angebot gilt bis {gueltig_bis}.', 0, 120, CURRENT_TIMESTAMP),
  ('cb_vertrag', 'vertrag', 'Vertrag', 'Die Zusammenarbeit wird in einem Dienstleistungsvertrag mit klarer Leistungsbeschreibung geregelt. Ich arbeite mit eigenen Arbeitsmitteln und teile mir die Zeit frei ein.', 0, 130, CURRENT_TIMESTAMP),
  ('cb_datenschutz', 'datenschutz', 'Datenschutz', 'Für den Zugriff auf personenbezogene Daten schließen wir eine Vereinbarung zur Auftragsverarbeitung.', 0, 140, CURRENT_TIMESTAMP);
