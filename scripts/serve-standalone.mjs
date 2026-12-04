// Startet den Produktions-Build so wie im Docker-Image: node .next/standalone/server.js.
// „next start“ passt nicht zu output: "standalone" (Next.js warnt davor). Aufruf nach „next build“:
//   node scripts/serve-standalone.mjs [port]
// Kopiert .next/static und public dazu (wie das Dockerfile) und macht relative Pfade in DATABASE_URL und STORAGE_DIR
// absolut, weil server.js in .next/standalone wechselt.
import { spawn } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, ".next/standalone");
if (!existsSync(path.join(out, "server.js"))) {
  console.error("Kein Standalone-Build gefunden. Zuerst „next build“ ausführen.");
  process.exit(1);
}
cpSync(path.join(root, ".next/static"), path.join(out, ".next/static"), { recursive: true });
cpSync(path.join(root, "public"), path.join(out, "public"), { recursive: true });

const env = { ...process.env };
if (env.DATABASE_URL?.startsWith("file:") && !path.isAbsolute(env.DATABASE_URL.slice(5))) env.DATABASE_URL = `file:${path.resolve(root, env.DATABASE_URL.slice(5))}`;
env.STORAGE_DIR = path.resolve(root, env.STORAGE_DIR ?? "storage");
if (process.argv[2]) env.PORT = process.argv[2];

const child = spawn(process.execPath, [path.join(out, "server.js")], { env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
