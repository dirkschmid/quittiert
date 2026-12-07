import path from "node:path";
import { describe, expect, it } from "vitest";
import { databaseUrl, defaultDatabaseUrl, sqliteFilePath } from "../storage-root";

describe("Datenbank-Adresse", () => {
  it("eine SQLite-Datei aus DATABASE_URL gilt", () => {
    expect(databaseUrl({ DATABASE_URL: "file:/daten/buch.db", STORAGE_DIR: "/app/storage" })).toBe("file:/daten/buch.db");
  });

  it("ohne DATABASE_URL liegt die Datenbank im Speicherordner", () => {
    expect(databaseUrl({ STORAGE_DIR: "/app/storage" })).toBe(`file:${path.join("/app/storage", "db", "database.db")}`);
    expect(databaseUrl({})).toBe("file:./storage/db/database.db");
  });

  it("eine PostgreSQL-Adresse vom Hosting-Anbieter wird ignoriert", () => {
    const env = { DATABASE_URL: "postgresql://quittiert:geheim@db-quittiert:5432/quittiert", STORAGE_DIR: "/app/storage" };
    expect(databaseUrl(env)).toBe(defaultDatabaseUrl(env));
    expect(sqliteFilePath(databaseUrl(env))).toBe(path.join("/app/storage", "db", "database.db"));
  });

  it("leere oder nur aus Leerzeichen bestehende Werte zählen als nicht gesetzt", () => {
    expect(databaseUrl({ DATABASE_URL: "  ", STORAGE_DIR: " " })).toBe("file:./storage/db/database.db");
  });
});
