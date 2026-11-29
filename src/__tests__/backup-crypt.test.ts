import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Verschlüsselung der GitHub-Sicherung (scripts/backup-crypt.sh): Die Sicherung muss sich mit dem Passwort
 * exakt zurückholen lassen, ohne Passwort aber nicht. Nutzt das echte Skript, das auch der Workflow aufruft.
 */
const SCRIPT = path.resolve(process.cwd(), "scripts/backup-crypt.sh");
const hasOpenssl = spawnSync("openssl", ["version"]).status === 0;
const dir = mkdtempSync(path.join(tmpdir(), "mb-crypt-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const run = (args: string[], pass?: string) =>
  spawnSync("bash", [SCRIPT, ...args], {
    encoding: "utf8",
    env: { ...process.env, BACKUP_PASSPHRASE: pass },
    input: "",
  });

// Ein „ZIP“ mit richtiger Signatur und zufälligem Inhalt, groß genug für mehrere Blöcke
const plain = Buffer.concat([Buffer.from("PK\x03\x04"), Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 37 + 11) % 256))]);
const src = path.join(dir, "sicherung.zip");
const enc = path.join(dir, "sicherung.zip.enc");
writeFileSync(src, plain);

describe.skipIf(!hasOpenssl)("backup-crypt.sh", () => {
  it("verschlüsselt, und die Datei verrät den Inhalt nicht", () => {
    const r = run(["encrypt", src, enc], "Das-Passwort-2026");
    expect(r.status).toBe(0);
    const bytes = readFileSync(enc);
    expect(bytes.subarray(0, 8).toString()).toBe("Salted__");
    expect(bytes.subarray(0, 2).toString()).not.toBe("PK");
    expect(bytes.includes(plain.subarray(100, 140))).toBe(false);
  });

  it("mit dem richtigen Passwort kommt exakt dasselbe zurück", () => {
    const out = path.join(dir, "zurueck.zip");
    const r = run(["decrypt", enc, out], "Das-Passwort-2026");
    expect(r.status).toBe(0);
    expect(readFileSync(out).equals(plain)).toBe(true);
  });

  it("mit falschem Passwort scheitert es und hinterlässt keine Datei", () => {
    const out = path.join(dir, "falsch.zip");
    const r = run(["decrypt", enc, out], "Falsches-Passwort");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/Passwort falsch/);
    expect(existsSync(out)).toBe(false);
  });

  it("eine beschädigte Sicherung wird nicht als gültig ausgegeben", () => {
    const bytes = Buffer.from(readFileSync(enc));
    bytes[20] ^= 0xff; // im ersten Block
    const broken = path.join(dir, "kaputt.zip.enc");
    writeFileSync(broken, bytes);
    const out = path.join(dir, "kaputt.zip");
    expect(run(["decrypt", broken, out], "Das-Passwort-2026").status).toBe(1);
    expect(existsSync(out)).toBe(false);
  });

  it("zweimal verschlüsselt ergibt verschiedene Dateien (Salz), beide lassen sich öffnen", () => {
    const a = path.join(dir, "a.enc");
    const b = path.join(dir, "b.enc");
    run(["encrypt", src, a], "pw-pw-pw-pw");
    run(["encrypt", src, b], "pw-pw-pw-pw");
    expect(readFileSync(a).equals(readFileSync(b))).toBe(false);
    const out = path.join(dir, "ab.zip");
    expect(run(["decrypt", b, out], "pw-pw-pw-pw").status).toBe(0);
  });

  it("Verschlüsseln ohne Passwort wird verweigert", () => {
    const r = run(["encrypt", src, path.join(dir, "ohne.enc")]);
    expect(r.status).toBe(2);
    expect(existsSync(path.join(dir, "ohne.enc"))).toBe(false);
  });

  it("falsche Aufrufe zeigen die Nutzung", () => {
    expect(run(["foo", src, "x"], "pw").status).toBe(2);
    expect(run(["encrypt", path.join(dir, "gibtsnicht"), "x"], "pw").status).toBe(2);
  });
});
