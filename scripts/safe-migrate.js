#!/usr/bin/env node
/**
 * Sicher migrieren: erst sichern, dann `prisma migrate deploy`.
 * Läuft vor jedem Produktionsstart (`npm start`, Docker-CMD), also auf jedem Server bei jedem Update.
 *
 *  1. Gibt es die SQLite-Datenbank schon, entsteht eine konsistente Kopie über die SQLite-Backup-API
 *     (auch bei offener Verbindung sicher) unter storage/db/backups/auto-backup-JJJJ-MM-TT_HH-MM.db.
 *  2. Die Kopie wird mit `PRAGMA quick_check` geprüft; nur die letzten 10 Auto-Backups bleiben liegen.
 *  3. Danach `npx prisma migrate deploy`. Scheitert die Sicherung, wird NICHT migriert.
 *
 * `--only-if-pending` (für `npm run dev`): nur sichern und migrieren, wenn Migrationen fehlen. So entsteht nicht
 * bei jedem Start eine Sicherung, und die letzten 10 bleiben die vor echten Änderungen.
 *
 * Bewusst CommonJS ohne Build-Schritt, damit es auch im schlanken Container läuft.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS-Skript, siehe oben */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const KEEP = Number(process.env.AUTO_BACKUP_KEEP) || 10;
const log = (msg) => console.log(`[safe-migrate] ${msg}`);

// Dieselbe Regel wie databaseUrl() in src/lib/server/storage-root.ts: nur eine SQLite-Datei (`file:`) zählt,
// sonst die Datei im Speicherordner. Manche Anbieter tragen von selbst eine PostgreSQL-Adresse ein.
const given = (process.env.DATABASE_URL || "").trim();
const storage = (process.env.STORAGE_DIR || "").trim();
const fallback = storage ? `file:${path.join(path.resolve(storage), "db", "database.db")}` : "file:./storage/db/database.db";
const url = given.startsWith("file:") ? given : fallback;
if (given && !given.startsWith("file:")) log(`DATABASE_URL zeigt nicht auf eine SQLite-Datei und wird ignoriert. quittiert nutzt ${url}.`);
/** Pfade im Projektordner relativ anzeigen, sonst absolut */
const show = (p) => (p.startsWith(process.cwd() + path.sep) ? path.relative(process.cwd(), p) : p);

function dbFile() {
  return path.resolve(process.cwd(), url.slice("file:".length).split("?")[0]);
}

const pad = (n) => String(n).padStart(2, "0");
function stamp(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
}

async function backup(file) {
  const dir = path.join(path.dirname(file), "backups");
  fs.mkdirSync(dir, { recursive: true });
  let target = path.join(dir, `auto-backup-${stamp()}.db`);
  for (let n = 2; fs.existsSync(target); n++) target = path.join(dir, `auto-backup-${stamp()}_${n}.db`);

  const Database = require("better-sqlite3");
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    await db.backup(target);
  } finally {
    db.close();
  }
  const copy = new Database(target, { readonly: true });
  try {
    const result = copy.pragma("quick_check", { simple: true });
    if (result !== "ok") throw new Error(`Prüfung der Sicherung fehlgeschlagen: ${result}`);
  } finally {
    copy.close();
  }
  const size = (fs.statSync(target).size / 1024 / 1024).toFixed(1);
  log(`Sicherung erstellt: ${show(target)} (${size} MB)`);

  // Aufräumen: nur die neuesten KEEP Auto-Backups behalten – nach Erstellungszeit, nicht nach Namen
  // (mehrere Starts in derselben Minute erzeugen _2, _3 … und würden sonst falsch sortiert)
  const autos = fs
    .readdirSync(dir)
    .filter((f) => /^auto-backup-.*\.db$/.test(f))
    .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => a.t - b.t)
    .map((x) => x.f);
  for (const old of autos.slice(0, Math.max(0, autos.length - KEEP))) {
    fs.rmSync(path.join(dir, old), { force: true });
    log(`Alte Sicherung entfernt: ${old}`);
  }
}

/** Fehlen Migrationen? Vergleicht prisma/migrations mit der Tabelle _prisma_migrations; im Zweifel „ja“. */
function hasPending(file) {
  const dir = path.resolve(process.cwd(), "prisma/migrations");
  if (!file || !fs.existsSync(file) || !fs.existsSync(dir)) return true;
  const wanted = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, "migration.sql")));
  const Database = require("better-sqlite3");
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    const done = new Set(db.prepare("SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL").all().map((r) => r.migration_name));
    return wanted.some((m) => !done.has(m));
  } catch {
    return true; // z. B. Tabelle fehlt: lieber sichern und migrieren
  } finally {
    db.close();
  }
}

/**
 * Beim Zurückspielen einer Sicherung in der App (src/features/system/restore/restore.ts) ging der Server mitten im
 * Tausch aus? Dann liegt noch der Merkzettel tausch.json da, und alles kommt an seinen alten Platz. Muss vor der
 * Migration laufen, sonst entstünde hier eine leere Datenbank. Dieselben Regeln wie `rollBack` dort.
 */
function undoInterruptedRestore() {
  const journalFile = path.join(storage ? path.resolve(storage) : path.resolve(process.cwd(), "storage"), "tausch.json");
  if (!fs.existsSync(journalFile)) return;
  let journal;
  try {
    journal = JSON.parse(fs.readFileSync(journalFile, "utf8"));
  } catch {
    // Halb geschrieben: Der Tausch hatte noch nicht begonnen
    fs.rmSync(journalFile, { force: true });
    return;
  }
  const move = (from, to) => {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    try {
      fs.renameSync(from, to);
    } catch (e) {
      if (e.code !== "EXDEV") throw e;
      fs.rmSync(`${to}.teil`, { recursive: true, force: true });
      fs.cpSync(from, `${to}.teil`, { recursive: true, preserveTimestamps: true });
      fs.renameSync(`${to}.teil`, to);
      fs.rmSync(from, { recursive: true, force: true });
    }
  };
  for (const [from, to] of [...journal.into].reverse()) if (!fs.existsSync(from) && fs.existsSync(to)) move(to, from);
  for (const [from, to] of [...journal.away].reverse()) {
    if (!fs.existsSync(to)) continue;
    fs.rmSync(from, { recursive: true, force: true });
    move(to, from);
  }
  fs.rmSync(journal.old, { recursive: true, force: true });
  fs.rmSync(journalFile, { force: true });
  log("Das Zurückspielen einer Sicherung wurde unterbrochen. Der vorherige Stand ist wieder da.");
}

async function main() {
  undoInterruptedRestore();
  const file = dbFile();
  if (process.argv.includes("--only-if-pending") && !hasPending(file)) {
    log("Datenbank ist aktuell, nichts zu tun.");
    return;
  }
  if (!fs.existsSync(file)) {
    log(`Noch keine Datenbank unter ${show(file)} – erste Installation, nichts zu sichern.`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
  } else await backup(file);

  log("Migrationen einspielen …");
  // PRISMA_CONFIG: eigene Konfiguration, z. B. auf dem NAS (runtime/prisma.config.mjs)
  const args = ["prisma", "migrate", "deploy", ...(process.env.PRISMA_CONFIG ? ["--config", process.env.PRISMA_CONFIG] : [])];
  // Die Prisma-CLI bekommt dieselbe Datenbank wie die App, auch wenn DATABASE_URL fehlte oder ignoriert wurde
  const r = spawnSync("npx", args, { stdio: "inherit", env: { ...process.env, DATABASE_URL: url }, shell: process.platform === "win32" });
  if (r.status !== 0) {
    log("Migration fehlgeschlagen. Die Datenbank vor dem Update liegt in storage/db/backups/.");
    process.exit(r.status ?? 1);
  }
  log("Fertig.");
}

main().catch((e) => {
  console.error(`[safe-migrate] Abbruch, es wurde nicht migriert: ${e.message}`);
  process.exit(1);
});
