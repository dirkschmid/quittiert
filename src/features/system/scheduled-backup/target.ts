import "server-only";
import { mkdir, readdir, rm, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_PATHS, STORAGE_ROOT } from "@/lib/server/storage-root";

/** Dateiname einer Sicherung nach Zeitplan; die App löscht beim Aufräumen nur Dateien genau dieses Musters */
export const BACKUP_FILE = /^quittiert-backup-\d{4}-\d{2}-\d{2}_\d{4}\.zip(\.enc)?$/;

export type FolderCheck = { ok: true; sameDisk: boolean } | { ok: false; error: string };

const inside = (child: string, parent: string) => {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

/**
 * Prüft das Ziel: absoluter Pfad, nicht in den Daten der App (sonst sichert sich die Sicherung mit), anlegbar und
 * beschreibbar. `sameDisk`: liegt auf demselben Datenträger wie die App-Daten und schützt dann nicht vor dessen Ausfall.
 */
export async function checkFolder(folder: string): Promise<FolderCheck> {
  const f = folder.trim();
  if (!f) return { ok: false, error: "Gib einen Ordner an." };
  if (!path.isAbsolute(f)) return { ok: false, error: "Der Ordner braucht einen vollständigen Pfad, z. B. /sicherungen oder /Volumes/NAS/quittiert." };
  const abs = path.resolve(f);
  for (const p of [STORAGE_PATHS.uploads, STORAGE_PATHS.archive, path.join(STORAGE_ROOT, "db"), path.join(STORAGE_ROOT, "config")])
    if (inside(abs, p)) return { ok: false, error: "Dieser Ordner gehört zu den Daten der App. Wähle einen Ordner außerhalb." };
  try {
    await mkdir(abs, { recursive: true });
    const probe = path.join(abs, `.quittiert-schreibtest-${process.pid}`);
    await writeFile(probe, "ok");
    await unlink(probe);
    const [a, b] = await Promise.all([stat(abs), stat(STORAGE_ROOT).catch(() => null)]);
    return { ok: true, sameDisk: !!b && a.dev === b.dev };
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === "EACCES" || code === "EPERM") return { ok: false, error: "Die App darf in diesen Ordner nicht schreiben. Prüfe die Rechte." };
    if (code === "EROFS") return { ok: false, error: "Der Ordner ist schreibgeschützt." };
    if (code === "ENOSPC") return { ok: false, error: "Auf dem Ziel ist kein Platz mehr." };
    return { ok: false, error: `Der Ordner ist nicht erreichbar (${code ?? "unbekannter Fehler"}). Ist die Freigabe eingebunden?` };
  }
}

/** Behält die `keep` neuesten Sicherungen, löscht ältere. Andere Dateien im Ordner bleiben unberührt. */
export async function pruneBackups(folder: string, keep: number): Promise<string[]> {
  const files = (await readdir(folder)).filter((f) => BACKUP_FILE.test(f)).sort().reverse();
  const old = files.slice(Math.max(1, keep));
  for (const f of old) await rm(path.join(folder, f), { force: true });
  return old;
}
