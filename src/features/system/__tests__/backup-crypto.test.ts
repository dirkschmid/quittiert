import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { decryptBuffer, encryptChunks } from "@/lib/server/backup-crypto";

const plain = Buffer.concat([Buffer.from("PK\x03\x04"), Buffer.from(Array.from({ length: 70_000 }, (_, i) => (i * 31 + 7) % 256))]);
async function* chunks() {
  for (let i = 0; i < plain.length; i += 4096) yield plain.subarray(i, i + 4096);
}
const collect = async (g: AsyncIterable<Uint8Array>) => {
  const parts: Uint8Array[] = [];
  for await (const c of g) parts.push(c);
  return Buffer.concat(parts);
};
const dir = mkdtempSync(path.join(tmpdir(), "mb-crypto-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("Verschlüsselung der Sicherung", () => {
  it("kommt mit dem Passwort exakt zurück, mit falschem nicht", async () => {
    const enc = await collect(encryptChunks(chunks(), "Ein-langes-Passwort"));
    expect(enc.subarray(0, 8).toString()).toBe("Salted__");
    expect(enc.includes(plain.subarray(1000, 1040))).toBe(false);
    expect((await decryptBuffer(enc, "Ein-langes-Passwort")).equals(plain)).toBe(true);
    await expect(decryptBuffer(enc, "falsches-Passwort")).rejects.toThrow();
  });

  it.skipIf(spawnSync("openssl", ["version"]).status !== 0)("lässt sich mit scripts/backup-crypt.sh entschlüsseln", async () => {
    const enc = path.join(dir, "s.zip.enc");
    const out = path.join(dir, "s.zip");
    writeFileSync(enc, await collect(encryptChunks(chunks(), "Ein-langes-Passwort")));
    const r = spawnSync("bash", [path.resolve("scripts/backup-crypt.sh"), "decrypt", enc, out], { env: { ...process.env, BACKUP_PASSPHRASE: "Ein-langes-Passwort" }, input: "" });
    expect(r.status).toBe(0);
    expect(readFileSync(out).equals(plain)).toBe(true);
  });
});
