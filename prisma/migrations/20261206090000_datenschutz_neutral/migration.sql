-- Baustein „Datenschutz“ neutral statt „schließen wir“: Er gilt für die Ich- und die Wir-Form gleichermaßen.
-- Nur unveränderte Texte werden ersetzt; was jemand selbst angepasst hat, bleibt.
UPDATE "ConditionBlock" SET "text" = 'Für den Zugriff auf personenbezogene Daten wird eine Vereinbarung zur Auftragsverarbeitung geschlossen.'
  WHERE "key" = 'datenschutz' AND "text" = 'Für den Zugriff auf personenbezogene Daten schließen wir eine Vereinbarung zur Auftragsverarbeitung.';
UPDATE "ConditionBlock" SET "textEn" = 'Access to personal data requires a data processing agreement.'
  WHERE "key" = 'datenschutz' AND "textEn" = 'For access to personal data, we conclude a data processing agreement.';
