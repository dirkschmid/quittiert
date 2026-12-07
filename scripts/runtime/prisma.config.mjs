// Migrationskonfiguration im Betrieb (Docker/Fly.io, NAS): Schema und Migrationen der ausgelieferten
// Version unter APP_DIR, Live-Datenbank aus DATABASE_URL (nur `file:`), sonst im Speicherordner. Wird aus dem Ordner runtime/ heraus genutzt,
// wo Prisma-CLI und better-sqlite3 für die Zielplattform installiert sind.
import { defineConfig } from "prisma/config";

const app = process.env.APP_DIR;
if (!app) throw new Error("APP_DIR muss gesetzt sein");
// Dieselbe Regel wie databaseUrl() in src/lib/server/storage-root.ts (safe-migrate.js übergibt sie ohnehin fertig)
const given = (process.env.DATABASE_URL || "").trim();
const storage = (process.env.STORAGE_DIR || "").trim();
const url = given.startsWith("file:") ? given : storage ? `file:${storage.replace(/\/+$/, "")}/db/database.db` : "file:./storage/db/database.db";

export default defineConfig({
  schema: `${app}/prisma/schema.prisma`,
  migrations: { path: `${app}/prisma/migrations` },
  datasource: { url },
});
