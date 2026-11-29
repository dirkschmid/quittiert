import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Ohne .env läuft alles gegen storage/db/database.db (siehe src/lib/server/storage-root.ts)
    url: process.env["DATABASE_URL"] ?? "file:./storage/db/database.db",
  },
});
