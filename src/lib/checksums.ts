import { createHash } from "node:crypto";
import type { ZipEntry } from "./zip";

/**
 * Prüfsummen aller Dateien eines Pakets im Format von `shasum -a 256` (Wert, zwei Leerzeichen, Pfad), damit
 * Steuerberatung und Prüfung sehen, dass seit dem Erstellen nichts verändert wurde. Prüfen: `shasum -a 256 -c`.
 */
export function checksumEntry(entries: ZipEntry[], name = "PRUEFSUMMEN.sha256"): ZipEntry {
  const lines = [...entries]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => `${createHash("sha256").update(e.data).digest("hex")}  ${e.name}`);
  return { name, data: new TextEncoder().encode(lines.join("\n") + "\n") };
}
