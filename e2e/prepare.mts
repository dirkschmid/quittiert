/**
 * Isolierte E2E-Umgebung: storage/db/test-e2e.db frisch migrieren und die Testdaten selbst anlegen
 * (nur Firmendaten – Kunde, Angebot und Rechnung entstehen im Test über die Oberfläche).
 * Bewusst ohne `prisma db seed`, damit Änderungen an Demo-Daten die Tests nicht beeinflussen.
 */
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { E2E_DB_URL, E2E_STORAGE_DIR, freshTestDatabase } from "../src/test/test-db";

if (process.env.DATABASE_URL !== E2E_DB_URL || process.env.STORAGE_DIR !== E2E_STORAGE_DIR)
  throw new Error("E2E-Umgebung nicht gesetzt (siehe playwright.config.ts) – Abbruch, um keine echten Daten zu berühren");

const file = freshTestDatabase(E2E_DB_URL, E2E_STORAGE_DIR);
const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: E2E_DB_URL }) });
await db.companySettings.create({
  data: {
    id: 1,
    companyName: "E2E Test GmbH",
    ownerName: "Erika Test",
    street: "Teststraße 1",
    zip: "10115",
    city: "Berlin",
    email: "rechnung@e2e-test.de",
    phone: "+49 30 1234567",
    vatId: "DE123456789",
    taxNumber: "30/123/45678",
    isSmallBusiness: false,
    iban: "DE89370400440532013000",
    bic: "COBADEFFXXX",
    accountHolder: "E2E Test GmbH",
    bankName: "Testbank",
    companyShortCode: "ETG",
  },
});
await db.$disconnect();
console.log(`E2E-Datenbank bereit: ${file}`);
