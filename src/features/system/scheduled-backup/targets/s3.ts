import "server-only";
import { createReadStream } from "node:fs";
import { DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { failure, type BackupTarget, type CheckResult } from "./types";

export type S3Config = {
  /** leer = AWS; sonst z. B. https://s3.eu-central-003.backblazeb2.com oder https://<konto>.r2.cloudflarestorage.com */
  endpoint: string;
  region: string;
  bucket: string;
  /** Ordner im Bucket, z. B. „quittiert“ */
  prefix: string;
  accessKeyId: string;
  secretAccessKey: string | null;
  /** Pfad-Adressierung (MinIO, manche NAS); sonst virtuelle Hosts */
  pathStyle: boolean;
};

/**
 * S3-kompatibler Speicher: AWS, Backblaze B2, Cloudflare R2, Hetzner Object Storage, MinIO, Wasabi.
 * Prüfsummen nur, wo der Dienst sie verlangt: Die neuen Standard-Prüfsummen des SDK lehnen manche Anbieter ab.
 */
export function s3Target(c: S3Config): BackupTarget {
  const prefix = c.prefix.trim().replace(/^\/+|\/+$/g, "");
  const key = (name: string) => (prefix ? `${prefix}/${name}` : name);
  const client = () =>
    new S3Client({
      region: c.region.trim() || "auto",
      endpoint: c.endpoint.trim() || undefined,
      forcePathStyle: c.pathStyle,
      credentials: { accessKeyId: c.accessKeyId.trim(), secretAccessKey: c.secretAccessKey ?? "" },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      maxAttempts: 3,
    });
  const label = `s3://${c.bucket}/${prefix}`;

  async function list(s3: S3Client): Promise<string[]> {
    const names: string[] = [];
    let token: string | undefined;
    do {
      const r = await s3.send(new ListObjectsV2Command({ Bucket: c.bucket, Prefix: prefix ? `${prefix}/` : undefined, Delimiter: "/", ContinuationToken: token }));
      for (const o of r.Contents ?? []) if (o.Key) names.push(o.Key.slice(prefix ? prefix.length + 1 : 0));
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
    return names;
  }

  return {
    label,
    async check(): Promise<CheckResult> {
      if (!c.bucket.trim()) return { ok: false, error: "Gib den Bucket an." };
      if (!c.accessKeyId.trim() || !c.secretAccessKey) return { ok: false, error: "Gib Zugriffsschlüssel und geheimen Schlüssel an." };
      const s3 = client();
      try {
        const probe = key(`.quittiert-schreibtest-${process.pid}`);
        await s3.send(new PutObjectCommand({ Bucket: c.bucket, Key: probe, Body: "ok" }));
        await list(s3);
        await s3.send(new DeleteObjectCommand({ Bucket: c.bucket, Key: probe }));
        return { ok: true };
      } catch (e) {
        const name = (e as { name?: string }).name;
        if (name === "NoSuchBucket") return { ok: false, error: "Diesen Bucket gibt es nicht." };
        if (name === "InvalidAccessKeyId" || name === "SignatureDoesNotMatch") return { ok: false, error: "Schlüssel abgelehnt. Prüfe Zugriffsschlüssel und geheimen Schlüssel." };
        if (name === "AccessDenied") return { ok: false, error: "Zugriff verweigert. Der Schlüssel braucht Lese-, Schreib- und Löschrechte für den Bucket." };
        return { ok: false, error: failure(e, "Speicher nicht erreichbar") };
      } finally {
        s3.destroy();
      }
    },
    async put(localFile, name, size) {
      const s3 = client();
      try {
        // Ein Objekt wird erst mit dem vollständigen Hochladen sichtbar, eine Zwischendatei braucht es nicht
        await s3.send(new PutObjectCommand({ Bucket: c.bucket, Key: key(name), Body: createReadStream(localFile), ContentLength: size, ContentType: "application/octet-stream" }));
      } finally {
        s3.destroy();
      }
    },
    async list() {
      const s3 = client();
      try {
        return await list(s3);
      } finally {
        s3.destroy();
      }
    },
    async remove(name) {
      const s3 = client();
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: c.bucket, Key: key(name) }));
      } finally {
        s3.destroy();
      }
    },
  };
}
