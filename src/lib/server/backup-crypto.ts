import "server-only";
import { createCipheriv, createDecipheriv, pbkdf2, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

/**
 * Verschlüsselung der Sicherung im selben Format wie `openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt`
 * (scripts/backup-crypt.sh): „Salted__“, 8 Byte Salz, danach AES-256-CBC. Schlüssel und IV kommen per PBKDF2
 * (SHA-256) aus dem Passwort. So lässt sich jede Sicherung mit dem Skript oder openssl allein entschlüsseln.
 */
export const BACKUP_ITERATIONS = 600_000;
const MAGIC = Buffer.from("Salted__");
const derive = promisify(pbkdf2);

async function keyAndIv(passphrase: string, salt: Buffer) {
  const material = await derive(passphrase, salt, BACKUP_ITERATIONS, 48, "sha256");
  return { key: material.subarray(0, 32), iv: material.subarray(32, 48) };
}

/** Verschlüsselt einen Datenstrom Block für Block, ohne ihn komplett im Speicher zu halten */
export async function* encryptChunks(source: AsyncIterable<Uint8Array>, passphrase: string): AsyncGenerator<Uint8Array> {
  const salt = randomBytes(8);
  const { key, iv } = await keyAndIv(passphrase, salt);
  const cipher = createCipheriv("aes-256-cbc", key, iv);
  yield Buffer.concat([MAGIC, salt]);
  for await (const chunk of source) {
    const out = cipher.update(chunk);
    if (out.length) yield out;
  }
  yield cipher.final();
}

/** Entschlüsselt eine Datei Block für Block nach `target`; wirft bei falschem Passwort */
export async function decryptFile(source: string, target: string, passphrase: string): Promise<void> {
  const wrong = () => new Error("Das Passwort passt nicht zu dieser Sicherung.");
  const h = await open(source, "r");
  const head = Buffer.alloc(16);
  try {
    await h.read(head, 0, 16, 0);
  } finally {
    await h.close();
  }
  if (!head.subarray(0, 8).equals(MAGIC)) throw new Error("Keine verschlüsselte Sicherung");
  const { key, iv } = await keyAndIv(passphrase, head.subarray(8, 16));
  try {
    await pipeline(createReadStream(/* turbopackIgnore: true */ source, { start: 16 }), createDecipheriv("aes-256-cbc", key, iv), createWriteStream(/* turbopackIgnore: true */ target));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code?.startsWith("ERR_OSSL")) throw wrong();
    throw e;
  }
}

/** Gegenstück, für Tests und die Prüfung „Wiederherstellen“; wirft bei falschem Passwort */
export async function decryptBuffer(data: Uint8Array, passphrase: string): Promise<Buffer> {
  const buf = Buffer.from(data);
  if (!buf.subarray(0, 8).equals(MAGIC)) throw new Error("Keine verschlüsselte Sicherung");
  const { key, iv } = await keyAndIv(passphrase, buf.subarray(8, 16));
  const decipher = createDecipheriv("aes-256-cbc", key, iv);
  const out = Buffer.concat([decipher.update(buf.subarray(16)), decipher.final()]);
  if (out.subarray(0, 2).toString() !== "PK") throw new Error("Passwort falsch oder Datei beschädigt");
  return out;
}
