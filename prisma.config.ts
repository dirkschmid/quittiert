import "dotenv/config";
import { defineConfig } from "prisma/config";
import { databaseUrl } from "./src/lib/server/storage-root";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Ohne .env läuft alles gegen storage/db/database.db; nur eine SQLite-Datei zählt (siehe src/lib/server/storage-root.ts)
    url: databaseUrl(),
  },
});
