-- Kundentexte in der Ich-Form (Einzelunternehmer). Ersetzt nur die bisherigen Standardtexte der Vorlagen;
-- selbst formulierte Texte bleiben unverändert. Festgeschriebene Dokumente sind nicht betroffen (eigene Texte, GoBD).
UPDATE "DocumentTemplate" SET "quoteIntroText" = 'gerne unterbreite ich Ihnen folgendes Angebot:'
  WHERE "quoteIntroText" = 'gerne unterbreiten wir Ihnen folgendes Angebot:';
UPDATE "DocumentTemplate" SET "quoteClosingText" = 'Ich freue mich auf Ihre Rückmeldung und die Zusammenarbeit.'
  WHERE "quoteClosingText" IN ('Wir freuen uns auf Ihre Rückmeldung und die Zusammenarbeit.', 'Wir freuen uns auf Ihre Rückmeldung.');
UPDATE "DocumentTemplate" SET "invoiceIntroText" = 'vielen Dank für Ihren Auftrag. Hiermit berechne ich Ihnen folgende Leistungen:'
  WHERE "invoiceIntroText" = 'vielen Dank für Ihren Auftrag. Wir berechnen Ihnen folgende Leistungen:';
