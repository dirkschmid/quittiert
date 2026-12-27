import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

/**
 * Bringt die Datenbank aus einer Sicherung auf den Stand der laufenden App, immer an einer Kopie, nie an der echten Datei.
 * Maßstab ist die laufende Datenbank: Sie hat alle Migrationen dieser Version. So geht es ohne Prisma-CLI, die nicht
 * überall neben der App liegt und auf kleinen Servern den Speicher sprengt. Ein Test vergleicht das Ergebnis mit `prisma migrate deploy`.
 */
export class RestoreError extends Error {}

type Row = Record<string, unknown>;
const MIGRATIONS = `SELECT migration_name AS name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
const names = (db: Database, sql: string) => (db.prepare(sql).all() as { name: string }[]).map((r) => r.name);
const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

/**
 * Ordner mit den Migrationen: neben dem Server (Docker, NAS) oder im Projektordner über .next/standalone.
 * Es zählt nur einer, in dem alle nötigen liegen: Der Build nimmt manchmal einzelne mit.
 */
function migrationsDir(needed: string[]): string | null {
  const cwd = process.cwd();
  return [path.join(/* turbopackIgnore: true */ cwd, "prisma/migrations"), path.join(/* turbopackIgnore: true */ cwd, "../../prisma/migrations")].find((d) => needed.every((m) => existsSync(path.join(/* turbopackIgnore: true */ d, m, "migration.sql")))) ?? null;
}

const tables = (db: Database) => names(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
const columns = (db: Database, table: string) => (db.pragma(`table_info(${quote(table)})`) as { name: string }[]).map((c) => c.name);

export function bringUpToDate(file: string, liveFile: string): { migrated: number } {
  const live = new Database(liveFile, { readonly: true });
  let copy: Database | null = null;
  try {
    try {
      copy = new Database(file, { fileMustExist: true });
      if (copy.pragma("integrity_check", { simple: true }) !== "ok") throw new Error("beschädigt");
    } catch {
      throw new RestoreError("Die Datenbank in dieser Sicherung ist beschädigt. Nimm bitte eine andere Sicherung.");
    }
    let done: Set<string>;
    try {
      done = new Set(names(copy, MIGRATIONS));
    } catch {
      throw new RestoreError("Diese Datei stammt nicht aus quittiert.");
    }
    const wanted = names(live, MIGRATIONS).sort();
    if ([...done].some((m) => !wanted.includes(m)))
      throw new RestoreError("Diese Sicherung stammt aus einer neueren Version von quittiert. Aktualisiere zuerst die App und spiel sie danach zurück.");

    const pending = wanted.filter((m) => !done.has(m));
    const dir = migrationsDir(pending);
    if (!dir) throw new RestoreError("Diese Sicherung stammt aus einer älteren Version, und die Dateien zum Aktualisieren fehlen auf dem Server.");
    // Migrationen laufen in ihrer Reihenfolge nach der letzten vorhandenen, wie bei Prisma
    for (const name of pending) {
      const sql = readFileSync(path.join(/* turbopackIgnore: true */ dir, name, "migration.sql"), "utf8");
      const started = Date.now();
      try {
        copy.exec(sql);
      } catch (e) {
        console.error("Sicherung zurückspielen: Migration gescheitert", name, e);
        throw new RestoreError("Die Sicherung ließ sich nicht auf die aktuelle Version bringen. An deinen Daten hat sich nichts geändert.");
      }
      copy
        .prepare(`INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) VALUES (?, ?, ?, ?, NULL, NULL, ?, 1)`)
        .run(randomUUID(), createHash("sha256").update(sql).digest("hex"), Date.now(), name, started);
    }

    const have = new Set(tables(copy));
    const complete = tables(live).every((t) => {
      if (!have.has(t)) return false;
      const c = new Set(columns(copy!, t));
      return columns(live, t).every((x) => c.has(x));
    });
    if (!complete || (copy.pragma("foreign_key_check") as unknown[]).length) throw new RestoreError("Die Datenbank in dieser Sicherung ist unvollständig. Nimm bitte eine andere Sicherung.");

    // GoBD-Schutz: Es gelten genau die Trigger der laufenden App, was auch immer in der Datei stand
    const triggers = (db: Database) => db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' ORDER BY name").all() as { name: string; sql: string }[];
    if (JSON.stringify(triggers(copy)) !== JSON.stringify(triggers(live))) {
      copy.exec("BEGIN");
      for (const t of triggers(copy)) copy.exec(`DROP TRIGGER ${quote(t.name)}`);
      for (const t of triggers(live)) copy.exec(t.sql);
      copy.exec("COMMIT");
    }
    return { migrated: pending.length };
  } finally {
    copy?.close();
    live.close();
  }
}

export type Contents = { company: string; invoices: number; quotes: number; receipts: number; customers: number; lastInvoice: string | null };

/** Was drinsteckt, für den Vergleich „In der Sicherung“ und „Jetzt“ */
export function readContents(file: string): Contents {
  const db = new Database(file, { readonly: true });
  try {
    const n = (sql: string) => Number((db.prepare(sql).get() as Row).n);
    const company = db.prepare("SELECT companyName AS name FROM CompanySettings WHERE id = 1").get() as { name: string } | undefined;
    const last = db.prepare("SELECT number FROM Document WHERE type = 'INVOICE' AND finalizedAt IS NOT NULL ORDER BY finalizedAt DESC LIMIT 1").get() as { number: string } | undefined;
    return {
      company: company?.name ?? "",
      invoices: n("SELECT count(*) AS n FROM Document WHERE type <> 'QUOTE'"),
      quotes: n("SELECT count(*) AS n FROM Document WHERE type = 'QUOTE'"),
      receipts: n("SELECT count(*) AS n FROM Receipt"),
      customers: n("SELECT count(*) AS n FROM Customer"),
      lastInvoice: last?.number ?? null,
    };
  } finally {
    db.close();
  }
}

/** Festgeschriebenes und Belege, die es jetzt gibt, in der Sicherung aber nicht: Das wäre nach dem Tausch weg. */
export function missingInCopy(file: string, liveFile: string): { documents: string[]; receipts: number } {
  const [copy, live] = [new Database(file, { readonly: true }), new Database(liveFile, { readonly: true })];
  try {
    const ids = (db: Database, table: string) => new Set((db.prepare(`SELECT id FROM ${table}`).all() as { id: string }[]).map((r) => r.id));
    const [docs, receipts] = [ids(copy, "Document"), ids(copy, "Receipt")];
    const now = live.prepare("SELECT id, number FROM Document WHERE finalizedAt IS NOT NULL ORDER BY finalizedAt").all() as { id: string; number: string | null }[];
    return { documents: now.filter((d) => !docs.has(d.id)).map((d) => d.number ?? "ohne Nummer"), receipts: [...ids(live, "Receipt")].filter((id) => !receipts.has(id)).length };
  } finally {
    copy.close();
    live.close();
  }
}

/** Dateien, auf die die Datenbank zeigt, mit Prüfsumme (relativ zu uploads/ bzw. archive/) */
export function expectedFiles(file: string): { path: string; sha256: string }[] {
  const db = new Database(file, { readonly: true });
  try {
    const rows = (sql: string) => db.prepare(sql).all() as { path: string; sha256: string }[];
    return [
      ...rows("SELECT 'uploads/receipts/' || filePath AS path, fileSha256 AS sha256 FROM Receipt WHERE filePath <> ''"),
      ...rows("SELECT 'archive/' || archivedPdfPath AS path, archivedPdfSha256 AS sha256 FROM Document WHERE archivedPdfPath IS NOT NULL AND archivedPdfSha256 IS NOT NULL"),
      ...rows("SELECT 'archive/' || archivedXmlPath AS path, archivedXmlSha256 AS sha256 FROM Document WHERE archivedXmlPath IS NOT NULL AND archivedXmlSha256 IS NOT NULL"),
      ...rows("SELECT 'archive/' || archivedPdfPath AS path, archivedPdfSha256 AS sha256 FROM DunningNotice WHERE archivedPdfPath IS NOT NULL AND archivedPdfSha256 IS NOT NULL"),
    ];
  } finally {
    db.close();
  }
}

/** Vermerk im unveränderbaren Änderungsprotokoll der zurückgespielten Datenbank */
export function noteRestore(file: string, actor: string, text: string) {
  const db = new Database(file, { fileMustExist: true });
  try {
    db.prepare(`INSERT INTO "ChangeLog" (id, entity, entityId, refId, action, channel, actor, changes, createdAt) VALUES (?, 'system', 'sicherung', 'sicherung', 'restore', 'Datensicherung', ?, ?, strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now'))`).run(
      randomUUID(),
      actor,
      JSON.stringify([{ field: "sicherung", label: "Sicherung zurückgespielt", from: null, to: text }]),
    );
  } finally {
    db.close();
  }
}
