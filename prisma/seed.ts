import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedDemo } from "./seed-demo";
import { seedTimeTracking } from "./seed-time";

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./storage/db/database.db" }),
});

async function main() {
  await db.companySettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      companyName: "Muster Digital GmbH",
      legalForm: "GmbH",
      ownerName: "Max Mustermann",
      street: "Friedrichstraße 123",
      zip: "10117",
      city: "Berlin",
      email: "rechnung@muster-digital.example",
      phone: "+49 30 1234567",
      website: "muster-digital.example",
      vatId: "DE123456789",
      taxNumber: "30/123/45678",
      registerCourt: "Amtsgericht Charlottenburg",
      registerNumber: "HRB 123456 B",
      bankName: "Berliner Sparkasse",
      accountHolder: "Muster Digital GmbH",
      iban: "DE89370400440532013000",
      bic: "COBADEFFXXX",
      companyShortCode: "MD",
    },
  });

  const templates = await db.documentTemplate.count();
  if (templates === 0) {
    await db.documentTemplate.create({
      data: {
        name: "Standard",
        isDefault: true,
        invoiceIntroText: "vielen Dank für Ihren Auftrag. Hiermit berechne ich Ihnen folgende Leistungen:",
        invoiceClosingText: "Bitte überweisen Sie den Rechnungsbetrag unter Angabe der Rechnungsnummer bis zum Fälligkeitsdatum.",
        quoteIntroText: "gerne unterbreite ich Ihnen folgendes Angebot:",
        quoteClosingText: "Ich freue mich auf Ihre Rückmeldung und die Zusammenarbeit.",
        footerAutoFill: true,
      },
    });
  }

  const customers = [
    { customerNumber: "K-10001", companyName: "Nordlicht Medien GmbH", contactName: "Anna Berger", email: "buchhaltung@nordlicht.example", street: "Hafenstraße 8", zip: "20457", city: "Hamburg", vatId: "DE811234567" },
    { customerNumber: "K-10002", companyName: "Bergmann & Söhne KG", contactName: "Thomas Bergmann", email: "t.bergmann@bergmann-kg.example", street: "Marienplatz 4", zip: "80331", city: "München" },
    { customerNumber: "K-10003", companyName: "Stadtverwaltung Musterstadt", contactName: "Beschaffungsamt", street: "Rathausplatz 1", zip: "12345", city: "Musterstadt", leitwegId: "14713000-12345-84" },
  ];
  for (const c of customers) {
    await db.customer.upsert({ where: { customerNumber: c.customerNumber }, update: {}, create: c });
  }
  // Kunden-Nummernkreis auf den höchsten vergebenen Stand setzen
  await db.numberSequence.upsert({
    where: { key: "CUSTOMER" },
    update: {},
    create: { key: "CUSTOMER", lastNumber: 10000 + customers.length },
  });

  // Demo-Rechnungen, -Angebote und -Belege (abschaltbar mit SEED_DEMO=false)
  if (process.env.SEED_DEMO !== "false") {
    await seedDemo(db);
    await seedTimeTracking(db);
  }

  console.log("Seed abgeschlossen.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
