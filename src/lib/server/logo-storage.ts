import "server-only";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { LOGO_URL_PREFIX, type TemplateConfig } from "@/features/templates/types";
import { MAX_LOGO_BYTES } from "@/features/templates/schema";
import { sha256, sniffMime } from "./receipt-storage";
import { STORAGE_PATHS } from "./storage-root";

/**
 * Logos der Dokumentvorlagen liegen als Datei in storage/uploads/logos, die Datenbank kennt
 * nur den Dateinamen. Der Name ist der SHA-256 des Inhalts: Gleiche Logos teilen sich eine
 * Datei, und eine Datei ändert sich nie (darf also lange gecacht werden).
 */

const FILE_NAME = /^[a-f0-9]{32}\.(png|jpg)$/;
const EXT = { "image/png": "png", "image/jpeg": "jpg" } as const;

export class LogoError extends Error {}

/**
 * Wandelt den Logo-Wert aus dem Editor in den Dateinamen für die Datenbank.
 * - `data:`-URL (frisch hochgeladen) → Datei schreiben, Namen zurückgeben
 * - `/api/files/logos/<name>` (unverändert) → Namen zurückgeben
 * - null → null
 */
export async function persistLogo(value: string | null): Promise<string | null> {
  if (!value) return null;
  if (value.startsWith(LOGO_URL_PREFIX)) {
    const name = value.slice(LOGO_URL_PREFIX.length);
    if (!FILE_NAME.test(name)) throw new LogoError("Ungültiger Logo-Pfad");
    return name;
  }
  const match = /^data:image\/[\w+.-]+;base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) throw new LogoError("Ungültiges Bildformat");
  const buf = Buffer.from(match[1], "base64");
  if (buf.length > MAX_LOGO_BYTES) throw new LogoError("Logo ist zu groß (max. 500 KB)");
  // Der Editor wandelt SVG und WebP bereits in PNG um; der PDF-Renderer bettet nur PNG/JPEG ein
  const mime = sniffMime(buf);
  if (mime !== "image/png" && mime !== "image/jpeg") throw new LogoError("Bitte PNG oder JPG verwenden");
  const name = `${sha256(buf).slice(0, 32)}.${EXT[mime]}`;
  await writeFile(path.join(/* turbopackIgnore: true */ STORAGE_PATHS.logos, name), buf, { flag: "wx" }).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== "EEXIST") throw e; // gleicher Inhalt liegt schon da
  });
  return name;
}

/** Für den PDF-Renderer: Logo als Data-URL einbetten. Fehlt die Datei, entfällt das Logo. */
export async function withEmbeddedLogo(t: TemplateConfig): Promise<TemplateConfig> {
  if (!t.logoUrl?.startsWith(LOGO_URL_PREFIX)) return t;
  const name = t.logoUrl.slice(LOGO_URL_PREFIX.length);
  if (!FILE_NAME.test(name)) return { ...t, logoUrl: null };
  const data = await readFile(path.join(/* turbopackIgnore: true */ STORAGE_PATHS.logos, name)).catch(() => null);
  if (!data) return { ...t, logoUrl: null };
  return { ...t, logoUrl: `data:${name.endsWith(".png") ? "image/png" : "image/jpeg"};base64,${data.toString("base64")}` };
}
