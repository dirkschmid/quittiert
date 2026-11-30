import "server-only";
import { copyFile, mkdir, readdir, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_PATHS, STORAGE_ROOT } from "@/lib/server/storage-root";
import type { BackupTarget, CheckResult } from "./types";

const inside = (child: string, parent: string) => {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

/**
 * Ordner auf dem Server: absoluter Pfad, nicht in den Daten der App (sonst sichert sich die Sicherung mit),
 * anlegbar und beschreibbar. `sameDisk`: liegt auf demselben Datenträger wie die App-Daten.
 */
export async function checkFolder(folder: string): Promise<CheckResult> {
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
    const sameDisk = !!b && a.dev === b.dev;
    return { ok: true, sameDisk, note: sameDisk ? "Er liegt auf demselben Datenträger wie die App-Daten." : undefined };
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === "EACCES" || code === "EPERM") return { ok: false, error: "Die App darf in diesen Ordner nicht schreiben. Prüfe die Rechte." };
    if (code === "EROFS") return { ok: false, error: "Der Ordner ist schreibgeschützt." };
    if (code === "ENOSPC") return { ok: false, error: "Auf dem Ziel ist kein Platz mehr." };
    return { ok: false, error: `Der Ordner ist nicht erreichbar (${code ?? "unbekannter Fehler"}). Ist die Freigabe eingebunden?` };
  }
}

export function folderTarget(folder: string): BackupTarget {
  const dir = path.resolve(folder.trim());
  return {
    label: dir,
    check: () => checkFolder(folder),
    async put(localFile, name) {
      const tmp = path.join(dir, `.${name}.tmp`);
      try {
        await copyFile(localFile, tmp);
        await rename(tmp, path.join(dir, name));
      } catch (e) {
        await unlink(tmp).catch(() => {});
        throw e;
      }
    },
    list: () => readdir(dir),
    remove: (name) => rm(path.join(dir, name), { force: true }),
  };
}
