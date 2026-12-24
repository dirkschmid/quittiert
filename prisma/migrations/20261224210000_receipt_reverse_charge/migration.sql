-- Reverse Charge auf Eingangsrechnungen: Sitz des Anbieters, damit die selbst geschuldete Umsatzsteuer in die Voranmeldung kommt.
-- Nur eine neue Spalte: Bestehende Belege und die GoBD-Trigger bleiben unberührt.
ALTER TABLE "Receipt" ADD COLUMN "reverseCharge" TEXT;
