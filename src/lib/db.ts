import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { ensureStorage } from "@/lib/server/ensure-storage";
import { databaseUrl } from "@/lib/server/storage-root";

// Singleton – verhindert mehrere Verbindungen bei Hot-Reload in der Entwicklung.
// Wechsel auf PostgreSQL: Adapter durch `PrismaPg` aus `@prisma/adapter-pg` ersetzen und databaseUrl() anpassen.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; quittiertClients?: Set<PrismaClient> };

function createClient() {
  ensureStorage(); // SQLite legt die Datei an, aber nicht den Ordner storage/db
  const adapter = new PrismaBetterSqlite3({
    url: databaseUrl(),
  });
  const client = new PrismaClient({ adapter });
  // Next.js bündelt Seiten, Routen und den Serverstart getrennt, jedes Bündel hat seine eigene Verbindung
  (globalForPrisma.quittiertClients ??= new Set()).add(client);
  return client;
}

/** Alle Verbindungen dieses Prozesses schließen. Die nächste Abfrage öffnet die Datei neu (Sicherung zurückspielen). */
export async function closeDatabase() {
  await Promise.all([...(globalForPrisma.quittiertClients ?? [])].map((c) => c.$disconnect()));
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
