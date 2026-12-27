import "server-only";
import { createHash } from "node:crypto";
import { cpSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { appendFile, copyFile, mkdir, open, rm, stat, statfs } from "node:fs/promises";
import path from "node:path";
import { closeDatabase } from "@/lib/db";
import { authMode } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { backupsRunning, blockBackups } from "@/features/system/backup-lock";
import { decryptFile } from "@/lib/server/backup-crypto";
import { STORAGE_PATHS, STORAGE_ROOT, sqliteFilePath } from "@/lib/server/storage-root";
import { extractZipEntry, listZip } from "@/lib/server/unzip-file";
import { ensureFileDirs } from "@/lib/server/wipe-data";
import { SAMPLE_MARKER } from "@/features/sample-data/sample-data";
import { bringUpToDate, expectedFiles, missingInCopy, noteRestore, readContents, RestoreError, type Contents } from "./database";

/**
 * Sicherung zurückspielen, ohne Zugriff auf den Server: hochladen, prüfen, tauschen.
 *
 *  1. Die Datei kommt in Stücken (`receiveChunk`) nach storage/wiederherstellung/.
 *  2. `prepareRestore` entschlüsselt, entpackt daneben, prüft alles und bringt die Datenbank auf den Stand der App.
 *     Bis hierher ist an den echten Daten nichts geändert.
 *  3. `applyRestore` schließt die Verbindungen und benennt um: Die jetzigen Daten wandern nach storage/vorher/<Zeit>/,
 *     die geprüften an ihre Stelle. Scheitert ein Schritt, gehen alle bisherigen zurück, nach einem Absturz beim nächsten Start.
 *
 * Passwort, Zeitplan und andere Einstellungsdateien (storage/config) gehören nicht zur Sicherung und bleiben, wie sie sind.
 */
const WORK = path.join(/* turbopackIgnore: true */ STORAGE_ROOT, "wiederherstellung");
const PREVIOUS = path.join(/* turbopackIgnore: true */ STORAGE_ROOT, "vorher");
const UPLOAD = path.join(WORK, "sicherung");
const STAGE = path.join(WORK, "neu");
const PLAN = path.join(WORK, "plan.json");
const JOURNAL = path.join(/* turbopackIgnore: true */ STORAGE_ROOT, "tausch.json");
/** Größe eines Stücks. Next.js kürzt Anfragen hinter dem Zugangsschutz ab 10 MB, ohne einen Fehler zu melden. */
export const MAX_CHUNK = 5 * 1024 * 1024;
const RESERVE = 50 * 1024 * 1024;

export type RestorePreview = {
  id: string;
  /** Wann die Sicherung entstand (ISO), falls erkennbar */
  createdAt: string | null;
  backup: Contents;
  now: Contents;
  /** Festgeschriebene Dokumente und Belege, die danach fehlen */
  missing: { documents: string[]; receipts: number };
  /** Dateien, die in der Sicherung fehlen oder beschädigt sind */
  brokenFiles: number;
  migrated: number;
};
type Plan = { label: string; preview: RestorePreview };
export type PreviousState = { id: string; savedAt: string; company: string; invoices: number; receipts: number };

const validId = (id: string) => /^[a-z0-9-]{8,64}$/i.test(id);
const liveDb = () => {
  const f = sqliteFilePath();
  if (!f) throw new RestoreError("Die Datenbank liegt nicht in einer Datei.");
  return f;
};

const g = globalThis as { __quittiertRestore?: boolean };
/** Nur ein Vorgang gleichzeitig, auch über mehrere Fenster hinweg */
async function exclusive<T>(run: () => Promise<T>): Promise<T> {
  if (g.__quittiertRestore) throw new RestoreError("Es läuft schon ein Zurückspielen. Warte einen Moment und versuch es dann noch einmal.");
  g.__quittiertRestore = true;
  try {
    return await run();
  } finally {
    g.__quittiertRestore = false;
  }
}

async function freeBytes() {
  await mkdir(STORAGE_ROOT, { recursive: true });
  const s = await statfs(STORAGE_ROOT);
  return s.bavail * s.bsize;
}
const noSpace = () => new RestoreError("Auf dem Server ist zu wenig Platz. An deinen Daten hat sich nichts geändert. Gibt es aufgehobene Stände, die du nicht mehr brauchst, lösche sie zuerst.");

/** Ein Stück der Datei anhängen. Das erste (offset 0) beginnt einen neuen Vorgang und räumt den alten weg. */
export async function receiveChunk(id: string, offset: number, total: number, data: Uint8Array): Promise<void> {
  if (!validId(id) || !Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(total) || total < 1 || offset + data.length > total) throw new RestoreError("Die Übertragung ist fehlerhaft. Versuch es noch einmal.");
  if (g.__quittiertRestore) throw new RestoreError("Es läuft schon ein Zurückspielen. Warte einen Moment und versuch es dann noch einmal.");
  if (offset === 0) {
    await rm(WORK, { recursive: true, force: true });
    // Platz für die Datei und noch einmal für ihren Inhalt
    if ((await freeBytes()) < total * 2 + RESERVE) throw noSpace();
    await mkdir(WORK, { recursive: true, mode: 0o700 });
  }
  const file = `${UPLOAD}-${id}`;
  const size = await stat(file).then((s) => s.size, () => 0);
  if (size !== offset) throw new RestoreError("Die Übertragung wurde unterbrochen. Wähle die Datei noch einmal aus.");
  await appendFile(file, data);
}

/** Hochgeladenes und Entpacktes wegräumen: wenn der Dialog zugeht und beim Serverstart */
export async function discardRestore() {
  if (!g.__quittiertRestore) await rm(WORK, { recursive: true, force: true });
}

async function firstBytes(file: string) {
  const h = await open(file, "r");
  try {
    const b = Buffer.alloc(8);
    await h.read(b, 0, 8, 0);
    return b.toString("latin1");
  } finally {
    await h.close();
  }
}

export type PrepareResult = { state: "password"; wrong?: boolean } | { state: "ready"; preview: RestorePreview };

export const prepareRestore = (id: string, passphrase?: string): Promise<PrepareResult> =>
  exclusive(async () => {
    const upload = `${UPLOAD}-${id}`;
    if (!validId(id) || !existsSync(upload)) throw new RestoreError("Die Datei ist nicht mehr da. Wähle sie noch einmal aus.");
    let zip = upload;
    let keep = false;
    try {
      if ((await firstBytes(upload)) === "Salted__") {
        if (!passphrase) {
          keep = true;
          return { state: "password" };
        }
        zip = `${upload}.zip`;
        try {
          await decryptFile(upload, zip, passphrase);
          if (!(await firstBytes(zip)).startsWith("PK")) throw new Error("Passwort falsch");
        } catch (e) {
          await rm(zip, { force: true });
          if ((e as NodeJS.ErrnoException).code === "ENOSPC") throw noSpace();
          keep = true; // noch einmal versuchen, ohne neu hochzuladen
          return { state: "password", wrong: true };
        }
      } else if (!(await firstBytes(upload)).startsWith("PK")) throw new RestoreError("Das ist keine Sicherung von quittiert. Wähle die ZIP-Datei, die du unter „Backup herunterladen“ bekommen hast.");

      const createdAt = await unpack(zip);
      await rm(upload, { force: true });
      if (zip !== upload) await rm(zip, { force: true });

      const stagedDb = path.join(STAGE, "db", "database.db");
      const { migrated } = bringUpToDate(stagedDb, liveDb());
      const preview: RestorePreview = { id, createdAt, brokenFiles: await countBroken(stagedDb), migrated, ...compare(stagedDb) };
      writeFileSync(PLAN, JSON.stringify({ preview, label: createdAt ? `Sicherung vom ${formatDate(createdAt)}` : "Sicherung" } satisfies Plan));
      keep = true;
      return { state: "ready", preview };
    } catch (e) {
      if (e instanceof RestoreError) throw e;
      if ((e as NodeJS.ErrnoException).code === "ENOSPC") throw noSpace();
      // Meldungen des ZIP-Lesers sind schon für Menschen geschrieben, alles mit Fehlercode kommt vom System
      if (e instanceof Error && !(e as NodeJS.ErrnoException).code) throw new RestoreError(e.message);
      throw e;
    } finally {
      if (!keep) await rm(WORK, { recursive: true, force: true });
    }
  });

/** Sicherung und jetziger Stand nebeneinander */
const compare = (staged: string): Pick<RestorePreview, "backup" | "now" | "missing"> => ({
  backup: readContents(staged),
  now: readContents(liveDb()),
  // Beispieldaten sind kein Verlust
  missing: existsSync(SAMPLE_MARKER) ? { documents: [], receipts: 0 } : missingInCopy(staged, liveDb()),
});

/** Entpackt nur Datenbank, Belege und Archiv. Liefert, wann die Sicherung entstand. */
async function unpack(zip: string): Promise<string | null> {
  const entries = (await listZip(zip, (await stat(zip)).size)).filter((e) => !/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)(\/|$)/.test(e.name));
  // Safari entpackt Downloads von selbst: Wer den Ordner neu packt, hat eine Ebene mehr im ZIP
  const DB = "storage/db/database.db";
  const db = entries.filter((e) => e.name === DB || e.name.endsWith(`/${DB}`)).sort((a, b) => a.name.length - b.name.length)[0];
  if (!db) throw new RestoreError("Das ist keine Sicherung von quittiert. Wähle die ZIP-Datei, die du unter „Backup herunterladen“ bekommen hast.");
  const prefix = `${db.name.slice(0, -DB.length)}storage/`;
  const wanted = entries.filter((e) => e === db || e.name.startsWith(`${prefix}uploads/`) || e.name.startsWith(`${prefix}archive/`));
  if ((await freeBytes()) < wanted.reduce((n, e) => n + e.size, 0) + RESERVE) throw noSpace();
  await rm(STAGE, { recursive: true, force: true });
  for (const e of wanted) {
    const target = path.resolve(/* turbopackIgnore: true */ STAGE, e.name.slice(prefix.length));
    if (!target.startsWith(STAGE + path.sep) || /[\\\0]/.test(e.name) || e.name.split("/").some((part) => part === ".." || part === "." || !part)) throw new RestoreError("Die ZIP-Datei enthält unzulässige Dateinamen.");
    await extractZipEntry(zip, e, target);
  }
  await Promise.all(["uploads", "archive"].map((d) => mkdir(path.join(STAGE, d), { recursive: true })));
  return Number.isFinite(db.date.getTime()) && db.date.getFullYear() > 2020 ? db.date.toISOString() : null;
}

async function countBroken(stagedDb: string) {
  let broken = 0;
  for (const f of expectedFiles(stagedDb)) {
    const hash = createHash("sha256");
    try {
      for await (const block of createReadStream(/* turbopackIgnore: true */ path.join(STAGE, f.path))) hash.update(block as Buffer);
      if (hash.digest("hex") !== f.sha256) broken++;
    } catch {
      broken++;
    }
  }
  return broken;
}

/** Umbenennen. Über Datenträgergrenzen hinweg erst vollständig daneben kopieren: `to` gibt es nie halb. */
function move(from: string, to: string) {
  mkdirSync(path.dirname(to), { recursive: true });
  try {
    renameSync(from, to);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EXDEV") throw e;
    rmSync(`${to}.teil`, { recursive: true, force: true });
    cpSync(from, `${to}.teil`, { recursive: true, preserveTimestamps: true });
    renameSync(`${to}.teil`, to);
    rmSync(from, { recursive: true, force: true });
  }
}

type Move = [from: string, to: string];
/** Merkzettel für den Tausch. Bleibt er nach einem Absturz liegen, nimmt scripts/safe-migrate.js den Tausch beim Start zurück. */
type Journal = { old: string; away: Move[]; into: Move[] };

/** Dieselben Regeln wie `undoInterruptedRestore` in scripts/safe-migrate.js */
function rollBack({ away, into }: Journal) {
  for (const [from, to] of [...into].reverse()) if (!existsSync(from) && existsSync(to)) move(to, from);
  for (const [from, to] of [...away].reverse()) {
    if (!existsSync(to)) continue;
    rmSync(from, { recursive: true, force: true });
    move(to, from);
  }
}

/** Beim Serverstart, für Installationen, die ohne scripts/safe-migrate.js starten (NAS nach einem Neustart) */
export function recoverInterruptedRestore() {
  if (!existsSync(JOURNAL)) return;
  let journal: Journal | null = null;
  try {
    journal = JSON.parse(readFileSync(JOURNAL, "utf8")) as Journal;
  } catch {
    // Halb geschrieben: Der Tausch hatte noch nicht begonnen
  }
  if (journal) {
    rollBack(journal);
    rmSync(journal.old, { recursive: true, force: true });
  }
  rmSync(JOURNAL, { force: true });
}

/**
 * Tauscht die Daten gegen `database` und die Dateien in `source`. Zwischen den Schritten steht bewusst kein `await`,
 * damit keine Anfrage dazwischenkommt.
 */
async function swap(source: string, database: string) {
  if (!existsSync(database)) throw new RestoreError("Die geprüfte Sicherung ist nicht mehr da. Wähle die Datei noch einmal aus.");
  if (backupsRunning()) throw new RestoreError("Gerade läuft eine Sicherung. Warte einen Moment und versuch es dann noch einmal.");
  const file = liveDb();
  const contents = readContents(file);
  const old = path.join(PREVIOUS, new Date().toISOString().replace(/[:.]/g, "-"));
  const present = (moves: Move[]) => moves.filter(([from]) => existsSync(from));
  blockBackups(true);
  try {
    await closeDatabase();
    const journal: Journal = {
      old,
      away: present([
        // Reste eines Absturzes (-journal, -wal) gehören zur alten Datei und würden die neue zerstören
        ...["", "-journal", "-wal", "-shm"].map((suffix): Move => [file + suffix, path.join(old, "db", "database.db" + suffix)]),
        [STORAGE_PATHS.uploads, path.join(old, "uploads")],
        [STORAGE_PATHS.archive, path.join(old, "archive")],
        // Die Markierung „Beispieldaten“ muss mit: Sonst löschte „Beispieldaten entfernen“ später die echten Daten
        [SAMPLE_MARKER, path.join(old, "beispieldaten.json")],
      ]),
      into: present([
        [database, file],
        [path.join(source, "uploads"), STORAGE_PATHS.uploads],
        [path.join(source, "archive"), STORAGE_PATHS.archive],
        [path.join(source, "beispieldaten.json"), SAMPLE_MARKER],
      ]),
    };
    try {
      mkdirSync(old, { recursive: true, mode: 0o700 });
      writeFileSync(path.join(old, "stand.json"), JSON.stringify({ savedAt: new Date().toISOString(), company: contents.company, invoices: contents.invoices, receipts: contents.receipts } satisfies Omit<PreviousState, "id">));
      writeFileSync(JOURNAL, JSON.stringify(journal), { flush: true });
      for (const [from, to] of [...journal.away, ...journal.into]) move(from, to);
      ensureFileDirs();
    } catch (e) {
      rollBack(journal);
      rmSync(old, { recursive: true, force: true });
      rmSync(JOURNAL, { force: true });
      console.error("Sicherung zurückspielen: Tausch gescheitert, alles zurückgenommen", e);
      throw new RestoreError("Das Zurückspielen hat nicht geklappt. Deine bisherigen Daten sind unverändert.");
    }
    rmSync(JOURNAL, { force: true });
  } finally {
    // Wer in der Zwischenzeit doch gefragt hat, hält noch die alte Datei offen
    await closeDatabase();
    blockBackups(false);
  }
  // Neuer Server: Dort war noch nichts, dahin will niemand zurück
  if (!contents.company && !contents.invoices && !contents.quotes && !contents.receipts && !contents.customers) await rm(old, { recursive: true, force: true });
}

const actor = () => (authMode() === "on" ? "angemeldet" : "ohne Anmeldung");

/** Liefert eine neue Vorschau statt zu tauschen, wenn seit der Prüfung etwas dazugekommen ist (anderes Fenster, KI-Assistent) */
export const applyRestore = (id: string): Promise<{ changed: RestorePreview | null }> =>
  exclusive(async () => {
    let plan: Plan;
    try {
      plan = JSON.parse(readFileSync(PLAN, "utf8")) as Plan;
    } catch {
      throw new RestoreError("Die geprüfte Sicherung ist nicht mehr da. Wähle die Datei noch einmal aus.");
    }
    if (plan.preview.id !== id) throw new RestoreError("Inzwischen wurde eine andere Datei geprüft. Wähle deine Sicherung noch einmal aus.");
    const staged = path.join(STAGE, "db", "database.db");
    const fresh: RestorePreview = { ...plan.preview, ...compare(staged) };
    if (JSON.stringify(fresh) !== JSON.stringify(plan.preview)) {
      writeFileSync(PLAN, JSON.stringify({ ...plan, preview: fresh } satisfies Plan));
      return { changed: fresh };
    }
    noteRestore(staged, actor(), plan.label);
    await swap(STAGE, staged);
    await rm(WORK, { recursive: true, force: true });
    return { changed: null };
  });

/** Aufgehobene Stände, der neueste zuerst. quittiert löscht keinen von selbst, es könnten festgeschriebene Rechnungen darin sein. */
export function previousStates(): PreviousState[] {
  if (!existsSync(PREVIOUS)) return [];
  return readdirSync(/* turbopackIgnore: true */ PREVIOUS)
    .sort()
    .reverse()
    .flatMap((id) => {
      if (!existsSync(path.join(PREVIOUS, id, "db", "database.db"))) return [];
      try {
        return [{ id, ...(JSON.parse(readFileSync(path.join(PREVIOUS, id, "stand.json"), "utf8")) as Omit<PreviousState, "id">) }];
      } catch {
        return [];
      }
    });
}
/** Nur Kennungen, die es wirklich gibt: Sie werden Teil eines Pfads */
function stateDir(id: string) {
  if (!previousStates().some((s) => s.id === id)) throw new RestoreError("Dieser Stand ist nicht mehr da.");
  return path.join(PREVIOUS, id);
}

/** Einen aufgehobenen Stand zurückholen. Der jetzige wird dabei selbst aufgehoben. */
export const undoRestore = (id: string) =>
  exclusive(async () => {
    const source = stateDir(id);
    // An einer Kopie aktualisieren: Scheitert etwas, ist der aufgehobene Stand noch unverändert
    const copy = path.join(source, "db", "zurueck.db");
    try {
      await rm(copy, { force: true });
      await copyFile(path.join(source, "db", "database.db"), copy);
      for (const suffix of ["-journal", "-wal", "-shm"]) if (existsSync(path.join(source, "db", `database.db${suffix}`))) await copyFile(path.join(source, "db", `database.db${suffix}`), copy + suffix);
      bringUpToDate(copy, liveDb());
      noteRestore(copy, actor(), "Aufgehobener Stand zurückgeholt");
      await swap(source, copy);
    } catch (e) {
      await rm(copy, { force: true });
      throw (e as NodeJS.ErrnoException).code === "ENOSPC" ? noSpace() : e;
    }
    await rm(source, { recursive: true, force: true });
  });

export const deletePreviousState = (id: string) => exclusive(() => rm(stateDir(id), { recursive: true, force: true }));
