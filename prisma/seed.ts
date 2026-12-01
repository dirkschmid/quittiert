import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedAll } from "./seed-data";

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./storage/db/database.db" }),
});

async function main() {
  // Demo-Rechnungen, -Angebote und -Belege abschaltbar mit SEED_DEMO=false
  await seedAll(db, { withDemo: process.env.SEED_DEMO !== "false" });
  console.log("Seed abgeschlossen.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
