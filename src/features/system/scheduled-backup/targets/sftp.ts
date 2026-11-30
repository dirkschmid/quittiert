import "server-only";
import { createHash } from "node:crypto";
import path from "node:path";
import { Client, type SFTPWrapper } from "ssh2";
import { failure, type BackupTarget, type CheckResult } from "./types";

export type SftpConfig = {
  host: string;
  port: number;
  username: string;
  password: string | null;
  privateKey: string | null;
  /** Ordner auf dem Server, relativ zum Startordner oder absolut */
  path: string;
  /** Fingerabdruck des Server-Schlüssels (SHA256:…), beim Einrichten gemerkt */
  hostKey: string | null;
};

const fingerprint = (key: Buffer) => `SHA256:${createHash("sha256").update(key).digest("base64").replace(/=+$/, "")}`;

/**
 * SFTP, etwa eine Hetzner Storage Box oder ein NAS mit SSH. Anmeldung per Passwort oder privatem Schlüssel.
 * Der Server-Schlüssel wird beim Einrichten gemerkt und danach bei jeder Verbindung geprüft: Meldet sich ein
 * anderer Server unter derselben Adresse, bricht die Sicherung ab, statt die Daten dorthin zu schicken.
 */
export function sftpTarget(c: SftpConfig): BackupTarget {
  const dir = c.path.trim() || ".";
  const remote = (name: string) => path.posix.join(dir, name);
  const label = `sftp://${c.host}${c.port !== 22 ? `:${c.port}` : ""}/${dir.replace(/^\.\/?/, "")}`;

  function connect(): Promise<{ client: Client; sftp: SFTPWrapper; seen: string }> {
    return new Promise((resolve, reject) => {
      const client = new Client();
      let seen = "";
      let mismatch = false;
      client
        .on("ready", () =>
          client.sftp((err, sftp) => {
            if (err) {
              client.end();
              reject(err);
            } else resolve({ client, sftp, seen });
          }),
        )
        .on("error", (err) =>
          reject(
            mismatch
              ? new Error(`Der Server meldet einen anderen Schlüssel (${seen}) als beim Einrichten. Ist das gewollt, prüfe die Verbindung neu und speichere.`)
              : /authentication/i.test(err.message)
                ? new Error("Anmeldung abgelehnt. Prüfe Benutzer, Passwort oder Schlüssel.")
                : err,
          ),
        )
        .connect({
          host: c.host.trim(),
          port: c.port,
          username: c.username,
          password: c.password ?? undefined,
          privateKey: c.privateKey ?? undefined,
          readyTimeout: 20_000,
          hostVerifier: (key: Buffer) => {
            seen = fingerprint(key);
            mismatch = !!c.hostKey && c.hostKey !== seen;
            return !mismatch;
          },
        });
    });
  }

  const call = <T>(fn: (cb: (err: Error | null | undefined, v?: T) => void) => void) =>
    new Promise<T>((resolve, reject) => fn((err, v) => (err ? reject(err) : resolve(v as T))));

  async function withSftp<T>(work: (sftp: SFTPWrapper) => Promise<T>): Promise<T> {
    const { client, sftp } = await connect();
    try {
      return await work(sftp);
    } finally {
      client.end();
    }
  }

  async function mkdirp(sftp: SFTPWrapper) {
    if (dir === ".") return;
    let cur = dir.startsWith("/") ? "/" : "";
    for (const part of dir.split("/").filter(Boolean)) {
      cur = cur ? path.posix.join(cur, part) : part;
      try {
        await call((cb) => sftp.stat(cur, cb));
      } catch {
        await call((cb) => sftp.mkdir(cur, cb));
      }
    }
  }

  return {
    label,
    async check(): Promise<CheckResult> {
      if (!c.host.trim()) return { ok: false, error: "Gib den Server an." };
      if (!c.username.trim()) return { ok: false, error: "Gib den Benutzer an." };
      if (!c.password && !c.privateKey) return { ok: false, error: "Gib ein Passwort oder einen privaten Schlüssel an." };
      try {
        const { client, sftp, seen } = await connect();
        try {
          await mkdirp(sftp);
          const probe = remote(`.quittiert-schreibtest-${process.pid}`);
          await call((cb) => sftp.writeFile(probe, "ok", cb));
          await call((cb) => sftp.unlink(probe, cb));
        } finally {
          client.end();
        }
        return { ok: true, hostKey: seen, note: c.hostKey ? undefined : `Server-Schlüssel ${seen}` };
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code;
        if (code === "ENOTFOUND") return { ok: false, error: "Server nicht gefunden. Stimmt der Name?" };
        if (code === "ECONNREFUSED") return { ok: false, error: "Verbindung abgelehnt. Stimmt der Port?" };
        return { ok: false, error: failure(e, "Server nicht erreichbar") };
      }
    },
    put: (localFile, name) =>
      withSftp(async (sftp) => {
        await mkdirp(sftp);
        const tmp = remote(`.${name}.tmp`);
        try {
          await call((cb) => sftp.fastPut(localFile, tmp, cb));
          await call((cb) => sftp.unlink(remote(name), cb)).catch(() => {});
          await call((cb) => sftp.rename(tmp, remote(name), cb));
        } catch (e) {
          await call((cb) => sftp.unlink(tmp, cb)).catch(() => {});
          throw e;
        }
      }),
    list: () => withSftp(async (sftp) => (await call<{ filename: string }[]>((cb) => sftp.readdir(dir, cb))).map((f) => f.filename)),
    remove: (name) => withSftp((sftp) => call((cb) => sftp.unlink(remote(name), cb))),
  };
}
