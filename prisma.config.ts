import "dotenv/config";
import path from "node:path";
import { defineConfig } from "prisma/config";

// Dieselbe Regel wie databaseUrl() in src/lib/server/storage-root.ts: nur eine SQLite-Datei (`file:`) zählt, sonst die
// Datei im Speicherordner. Bewusst ohne Import aus src/: Der Docker-Build führt `prisma generate` aus, bevor src/ im
// Image liegt (Dockerfile, Stufe deps). Ein Test prüft, dass es so bleibt.
const given = (process.env["DATABASE_URL"] ?? "").trim();
const storage = (process.env["STORAGE_DIR"] ?? "").trim();
const url = given.startsWith("file:") ? given : storage ? `file:${path.join(path.resolve(storage), "db", "database.db")}` : "file:./storage/db/database.db";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Ohne .env läuft alles gegen storage/db/database.db; nur eine SQLite-Datei zählt (siehe src/lib/server/storage-root.ts)
    url,
  },
});
