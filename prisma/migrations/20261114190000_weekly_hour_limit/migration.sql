-- Wochenlimit für abgerechnete Stunden (Nebentätigkeit). Leer = kein Limit. Nur ADD COLUMN auf CompanySettings.
ALTER TABLE "CompanySettings" ADD COLUMN "weeklyHourLimit" DECIMAL;
