import { createServer, type IncomingMessage, type Server as HttpServer } from "node:http";
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readdirSync, readSync, renameSync, rmSync, statSync, writeSync, type Stats } from "node:fs";
import path from "node:path";
import { Server as SshServer, utils } from "ssh2";

/** Kleine Gegenstellen für Tests der Sicherungsziele: WebDAV, S3 (Pfad-Adressierung) und SFTP, alles im Speicher bzw. Temp-Ordner */

const body = (req: IncomingMessage) =>
  new Promise<Buffer>((resolve) => {
    const parts: Buffer[] = [];
    req.on("data", (c) => parts.push(c)).on("end", () => resolve(Buffer.concat(parts)));
  });
const listen = (srv: HttpServer) => new Promise<number>((r) => srv.listen(0, "127.0.0.1", () => r((srv.address() as { port: number }).port)));

/** WebDAV unter /dav/ mit Basic-Anmeldung user:pass; `files` ist der Inhalt des Ordners /dav/quittiert/ */
export async function fakeWebdav() {
  const files = new Map<string, Buffer>();
  let folder = false;
  const auth = "Basic " + Buffer.from("user:pass").toString("base64");
  const srv = createServer(async (req, res) => {
    if (req.headers.authorization !== auth) return void res.writeHead(401).end();
    const url = new URL(req.url!, "http://x");
    const p = decodeURIComponent(url.pathname);
    const name = p.startsWith("/dav/quittiert/") ? p.slice("/dav/quittiert/".length) : null;
    const data = await body(req);
    if (req.method === "PROPFIND" && (p === "/dav/quittiert/" || p === "/dav/quittiert")) {
      if (!folder) return void res.writeHead(404).end();
      const entries = req.headers.depth === "1" ? [...files.keys()] : [];
      const xml = `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"><d:response><d:href>/dav/quittiert/</d:href></d:response>${entries.map((n) => `<d:response><d:href>/dav/quittiert/${encodeURIComponent(n)}</d:href></d:response>`).join("")}</d:multistatus>`;
      return void res.writeHead(207, { "Content-Type": "application/xml" }).end(xml);
    }
    if (req.method === "MKCOL") {
      folder = true;
      return void res.writeHead(201).end();
    }
    if (!name || !folder) return void res.writeHead(409).end();
    if (req.method === "PUT") {
      files.set(name, data);
      return void res.writeHead(201).end();
    }
    if (req.method === "MOVE") {
      const dest = decodeURIComponent(new URL(String(req.headers.destination)).pathname).slice("/dav/quittiert/".length);
      const f = files.get(name);
      if (!f) return void res.writeHead(404).end();
      files.delete(name);
      files.set(dest, f);
      return void res.writeHead(201).end();
    }
    if (req.method === "DELETE") return void res.writeHead(files.delete(name) ? 204 : 404).end();
    res.writeHead(405).end();
  });
  const port = await listen(srv);
  return { url: `http://127.0.0.1:${port}/dav/quittiert`, files, close: () => new Promise<void>((r) => srv.close(() => r())) };
}

/** S3 mit Pfad-Adressierung: /<bucket>/<key>. Prüft keine Signatur, nur dass eine da ist. */
export async function fakeS3(bucket = "sicherungen") {
  const objects = new Map<string, Buffer>();
  const srv = createServer(async (req, res) => {
    if (!String(req.headers.authorization ?? "").startsWith("AWS4-HMAC-SHA256")) return void res.writeHead(403).end();
    const url = new URL(req.url!, "http://x");
    const [, b, ...rest] = url.pathname.split("/");
    const key = decodeURIComponent(rest.join("/"));
    const data = await body(req);
    if (b !== bucket) return void res.writeHead(404, { "Content-Type": "application/xml" }).end(`<Error><Code>NoSuchBucket</Code><Message>no</Message></Error>`);
    if (req.method === "PUT") {
      objects.set(key, data);
      return void res.writeHead(200, { ETag: '"x"' }).end();
    }
    if (req.method === "DELETE") {
      objects.delete(key);
      return void res.writeHead(204).end();
    }
    if (req.method === "GET" && url.searchParams.get("list-type") === "2") {
      const prefix = url.searchParams.get("prefix") ?? "";
      const keys = [...objects.keys()].filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/"));
      const xml = `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>${bucket}</Name><Prefix>${prefix}</Prefix><KeyCount>${keys.length}</KeyCount><IsTruncated>false</IsTruncated>${keys.map((k) => `<Contents><Key>${k}</Key><Size>${objects.get(k)!.length}</Size></Contents>`).join("")}</ListBucketResult>`;
      return void res.writeHead(200, { "Content-Type": "application/xml" }).end(xml);
    }
    res.writeHead(400).end();
  });
  const port = await listen(srv);
  return { endpoint: `http://127.0.0.1:${port}`, bucket, objects, close: () => new Promise<void>((r) => srv.close(() => r())) };
}

/** SFTP-Server mit Passwort user:pass; Dateien landen unter `root` */
export async function fakeSftp(root: string) {
  const hostKey = utils.generateKeyPairSync("ed25519").private;
  const STATUS = utils.sftp.STATUS_CODE;
  const OPEN = utils.sftp.OPEN_MODE;
  const srv = new SshServer({ hostKeys: [hostKey] }, (client) => {
    client
      .on("authentication", (ctx) => (ctx.method === "password" && ctx.username === "user" && ctx.password === "pass" ? ctx.accept() : ctx.reject(["password"])))
      .on("ready", () =>
        client.on("session", (accept) =>
          accept().on("sftp", (acceptSftp) => {
            const sftp = acceptSftp();
            const handles = new Map<number, { fd?: number; dir?: string; done?: boolean }>();
            let next = 0;
            const real = (p: string) => path.join(root, path.posix.normalize("/" + p));
            const handle = (h: Buffer) => handles.get(h.readUInt32BE(0));
            const newHandle = (v: { fd?: number; dir?: string }) => {
              const id = next++;
              handles.set(id, v);
              const b = Buffer.alloc(4);
              b.writeUInt32BE(id);
              return b;
            };
            const attrs = (s: Stats) => ({ mode: s.mode, uid: 0, gid: 0, size: s.size, atime: 0, mtime: 0 });
            const guard = (id: number, fn: () => void) => {
              try {
                fn();
              } catch {
                sftp.status(id, STATUS.FAILURE);
              }
            };
            sftp
              .on("REALPATH", (id, p) => sftp.name(id, [{ filename: path.posix.normalize("/" + p), longname: "", attrs: {} as never }]))
              .on("STAT", (id, p) => (existsSync(real(p)) ? sftp.attrs(id, attrs(statSync(real(p)))) : sftp.status(id, STATUS.NO_SUCH_FILE)))
              .on("LSTAT", (id, p) => (existsSync(real(p)) ? sftp.attrs(id, attrs(statSync(real(p)))) : sftp.status(id, STATUS.NO_SUCH_FILE)))
              .on("MKDIR", (id, p) => guard(id, () => (mkdirSync(real(p)), sftp.status(id, STATUS.OK))))
              .on("OPEN", (id, p, flags) => guard(id, () => sftp.handle(id, newHandle({ fd: openSync(real(p), flags & OPEN.WRITE ? "w" : "r") }))))
              .on("WRITE", (id, h, offset, data) => guard(id, () => (writeSync(handle(h)!.fd!, data, 0, data.length, offset), sftp.status(id, STATUS.OK))))
              .on("READ", (id, h, offset, len) =>
                guard(id, () => {
                  const b = Buffer.alloc(len);
                  const n = readSync(handle(h)!.fd!, b, 0, len, offset);
                  if (n) sftp.data(id, b.subarray(0, n));
                  else sftp.status(id, STATUS.EOF);
                }),
              )
              .on("FSTAT", (id, h) => guard(id, () => sftp.attrs(id, attrs(fstatSync(handle(h)!.fd!)))))
              .on("CLOSE", (id, h) =>
                guard(id, () => {
                  const x = handle(h);
                  if (x?.fd !== undefined) closeSync(x.fd);
                  handles.delete(h.readUInt32BE(0));
                  sftp.status(id, STATUS.OK);
                }),
              )
              .on("OPENDIR", (id, p) => (existsSync(real(p)) ? sftp.handle(id, newHandle({ dir: real(p) })) : sftp.status(id, STATUS.NO_SUCH_FILE)))
              .on("READDIR", (id, h) => {
                const x = handle(h)!;
                if (x.done) return sftp.status(id, STATUS.EOF);
                x.done = true;
                sftp.name(id, readdirSync(x.dir!).map((n) => ({ filename: n, longname: n, attrs: attrs(statSync(path.join(x.dir!, n))) })));
              })
              .on("RENAME", (id, a, b) => guard(id, () => (renameSync(real(a), real(b)), sftp.status(id, STATUS.OK))))
              .on("REMOVE", (id, p) => guard(id, () => (rmSync(real(p)), sftp.status(id, STATUS.OK))));
          }),
        ),
      )
      .on("error", () => {});
  });
  const port = await new Promise<number>((r) => srv.listen(0, "127.0.0.1", () => r((srv.address() as { port: number }).port)));
  return { port, close: () => new Promise<void>((r) => srv.close(() => r())) };
}
