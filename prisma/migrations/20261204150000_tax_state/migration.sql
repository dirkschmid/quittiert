-- Bundesland des Finanzamts: Steuernummer im 13-stelligen ELSTER-Format für den XML-Import der Voranmeldung
ALTER TABLE "CompanySettings" ADD COLUMN "taxState" TEXT;
