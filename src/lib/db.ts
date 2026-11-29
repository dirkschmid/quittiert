import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { ensureStorage } from "@/lib/server/ensure-storage";
import { DEFAULT_DATABASE_URL } from "@/lib/server/storage-root";

// Singleton – verhindert mehrere Verbindungen bei Hot-Reload in der Entwicklung.
// Wechsel auf PostgreSQL: Adapter durch `PrismaPg` aus `@prisma/adapter-pg` ersetzen.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  ensureStorage(); // SQLite legt die Datei an, aber nicht den Ordner storage/db
  const adapter = new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
