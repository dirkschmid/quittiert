import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import Database from "better-sqlite3";
import { expect, it } from "vitest";

/** Bisherige Korrekturen bekommen beim Update ihr Angebot zurück, auch festgeschriebene und Korrekturen von Korrekturen. */
it("Migration invoice_corrects verknüpft alte Korrekturen mit dem Angebot", () => {
  const dir = join(process.cwd(), "prisma/migrations");
  const all = readdirSync(dir).filter((x) => /^\d/.test(x)).sort();
  const at = all.indexOf("20261226130000_invoice_corrects");
  const db = new Database(":memory:");
  const run = (name: string) => db.exec(readFileSync(join(dir, name, "migration.sql"), "utf8"));
  all.slice(0, at).forEach(run);
  const add = (id: string, type: string, source: string | null, kind: string | null = null, no: number | null = null) =>
    db.exec(
      `INSERT INTO "Document" ("id","type","number","sourceDocumentId","installmentKind","installmentNo","finalizedAt","issueDate","buyerName","updatedAt")
       VALUES (${[id, type, id, source, kind, no, "2026-12-01", "2026-12-01", "x", "2026-12-01"].map((v) => (v === null ? "NULL" : `'${v}'`)).join(",")})`,
    );
  add("angebot", "QUOTE", null);
  add("abschlag", "INVOICE", "angebot", "DOWN", 2);
  add("storno", "CANCELLATION", "abschlag");
  add("korrektur", "INVOICE", "abschlag");
  add("korrektur2", "INVOICE", "korrektur");
  add("frei", "INVOICE", null);
  add("frei-korrektur", "INVOICE", "frei");
  run(all[at]);
  const rows = db.prepare(`SELECT "id","sourceDocumentId" s,"correctsId" c,"installmentKind" k,"installmentNo" n FROM "Document"`).all() as { id: string; s: string | null; c: string | null; k: string | null; n: number | null }[];
  expect(Object.fromEntries(rows.map((r) => [r.id, [r.s, r.c, r.k, r.n]]))).toEqual({
    angebot: [null, null, null, null],
    abschlag: ["angebot", null, "DOWN", 2],
    storno: ["abschlag", null, null, null],
    korrektur: ["angebot", "abschlag", "DOWN", 2],
    korrektur2: ["angebot", "korrektur", "DOWN", 2],
    frei: [null, null, null, null],
    "frei-korrektur": ["frei", "frei", null, null],
  });
  db.close();
});
