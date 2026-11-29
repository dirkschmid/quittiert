/**
 * Frische Installation für „Erste zehn Minuten“: leere, migrierte Datenbank, kein Passwort, keine Firmendaten.
 * Läuft als zweiter Server neben der normalen E2E-Umgebung (siehe playwright.config.ts).
 */
import { E2E_FRESH_DB_URL, E2E_FRESH_STORAGE_DIR, freshTestDatabase } from "../src/test/test-db";

if (process.env.DATABASE_URL !== E2E_FRESH_DB_URL || process.env.STORAGE_DIR !== E2E_FRESH_STORAGE_DIR)
  throw new Error("Frische E2E-Umgebung nicht gesetzt (siehe playwright.config.ts) – Abbruch, um keine echten Daten zu berühren");

console.log(`Frische Installation bereit: ${freshTestDatabase(E2E_FRESH_DB_URL, E2E_FRESH_STORAGE_DIR)}`);
