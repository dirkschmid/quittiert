import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedAll } from "./seed-data";
import { databaseUrl } from "../src/lib/server/storage-root";

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: databaseUrl() }),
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
