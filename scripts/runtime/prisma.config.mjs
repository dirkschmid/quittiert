// Migrationskonfiguration im Betrieb (Docker/Fly.io, NAS): Schema und Migrationen der ausgelieferten
// Version unter APP_DIR, Live-Datenbank aus DATABASE_URL. Wird aus dem Ordner runtime/ heraus genutzt,
// wo Prisma-CLI und better-sqlite3 für die Zielplattform installiert sind.
import { defineConfig } from "prisma/config";

const app = process.env.APP_DIR;
if (!app || !process.env.DATABASE_URL) throw new Error("APP_DIR und DATABASE_URL müssen gesetzt sein");

export default defineConfig({
  schema: `${app}/prisma/schema.prisma`,
  migrations: { path: `${app}/prisma/migrations` },
  datasource: { url: process.env.DATABASE_URL },
});
