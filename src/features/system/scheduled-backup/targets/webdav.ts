import "server-only";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { failure, type BackupTarget, type CheckResult } from "./types";

export type WebdavConfig = { url: string; username: string; password: string | null };

const TIMEOUT_MS = 60_000;

/**
 * WebDAV, etwa Nextcloud, ownCloud, eine Hetzner Storage Box oder das NAS. Ohne Zusatzpaket: PROPFIND, MKCOL,
 * PUT, MOVE und DELETE über fetch mit Basic-Anmeldung. Hochgeladen wird erst als versteckte Datei, dann verschoben.
 */
export function webdavTarget(c: WebdavConfig): BackupTarget {
  const base = new URL(c.url.trim().replace(/\/*$/, "/"));
  const auth = "Basic " + Buffer.from(`${c.username}:${c.password ?? ""}`).toString("base64");
  const at = (name: string) => new URL(encodeURIComponent(name), base);
  type Init = Omit<RequestInit, "headers"> & { headers?: Record<string, string>; duplex?: "half" };
  const req = (method: string, url: URL, init: Init = {}) =>
    fetch(url, { ...(init as RequestInit), method, headers: { Authorization: auth, ...init.headers }, signal: AbortSignal.timeout(init.body ? 30 * 60_000 : TIMEOUT_MS), redirect: "follow" });
  const label = `${base.origin}${base.pathname}`;

  async function ensureFolder() {
    const r = await req("PROPFIND", base, { headers: { Depth: "0" } });
    if (r.status === 404) {
      const m = await req("MKCOL", base);
      if (!m.ok) throw new Error(`Ordner ließ sich nicht anlegen (${m.status})`);
    } else if (r.status === 401 || r.status === 403) throw new Error("Anmeldung abgelehnt. Prüfe Benutzer und Passwort.");
    else if (!r.ok) throw new Error(`Der Server antwortet mit ${r.status}. Stimmt die Adresse?`);
  }

  return {
    label,
    async check(): Promise<CheckResult> {
      if (base.protocol !== "https:" && base.protocol !== "http:") return { ok: false, error: "Die Adresse beginnt mit https://." };
      try {
        await ensureFolder();
        const probe = at(`.quittiert-schreibtest-${process.pid}`);
        const put = await req("PUT", probe, { body: "ok" });
        if (!put.ok) return { ok: false, error: `Schreiben nicht erlaubt (${put.status}).` };
        await req("DELETE", probe);
        return { ok: true, note: base.protocol === "http:" ? "Die Verbindung ist unverschlüsselt (http). Nutze https, wenn möglich." : undefined };
      } catch (e) {
        return { ok: false, error: failure(e, "Server nicht erreichbar") };
      }
    },
    async put(localFile, name, size) {
      await ensureFolder();
      const tmp = at(`.${name}.tmp`);
      const body = Readable.toWeb(createReadStream(localFile)) as ReadableStream<Uint8Array>;
      const put = await req("PUT", tmp, { body, headers: { "Content-Length": String(size), "Content-Type": "application/octet-stream" }, duplex: "half" });
      if (!put.ok) throw new Error(`Hochladen fehlgeschlagen (${put.status})`);
      const move = await req("MOVE", tmp, { headers: { Destination: at(name).toString(), Overwrite: "T" } });
      if (!move.ok) {
        await req("DELETE", tmp).catch(() => {});
        throw new Error(`Umbenennen fehlgeschlagen (${move.status})`);
      }
    },
    async list() {
      const r = await req("PROPFIND", base, { headers: { Depth: "1", "Content-Type": "application/xml" } });
      if (!r.ok) throw new Error(`Liste nicht lesbar (${r.status})`);
      const xml = await r.text();
      const names: string[] = [];
      for (const m of xml.matchAll(/<(?:[A-Za-z0-9_-]+:)?href>([^<]+)<\/(?:[A-Za-z0-9_-]+:)?href>/g)) {
        const href = m[1].trim().replace(/\/$/, "");
        const name = decodeURIComponent(href.slice(href.lastIndexOf("/") + 1));
        if (name && new URL(href, base).pathname.replace(/\/$/, "") !== base.pathname.replace(/\/$/, "")) names.push(name);
      }
      return names;
    },
    async remove(name) {
      const r = await req("DELETE", at(name));
      if (!r.ok && r.status !== 404) throw new Error(`Löschen fehlgeschlagen (${r.status})`);
    },
  };
}
