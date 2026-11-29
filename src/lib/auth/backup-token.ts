/**
 * Backup-Schlüssel für den automatischen Abruf (z. B. nachts vom NAS):
 * `Authorization: Bearer <BACKUP_TOKEN>` öffnet ausschließlich GET /api/system/backup.
 * Ohne gesetzten Schlüssel (mind. 32 Zeichen) ist dieser Weg geschlossen. Vergleich in konstanter Zeit.
 */
export const BACKUP_PATH = "/api/system/backup";
export const MIN_TOKEN_LENGTH = 32;

export function isValidBackupToken(authorization: string | null | undefined, expected: string | undefined = process.env.BACKUP_TOKEN): boolean {
  if (!expected || expected.length < MIN_TOKEN_LENGTH || !authorization) return false;
  const m = /^Bearer\s+(\S+)$/i.exec(authorization.trim());
  if (!m) return false;
  const given = m[1];
  let diff = given.length ^ expected.length;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ (given.charCodeAt(i % Math.max(given.length, 1)) || 0);
  return diff === 0;
}
