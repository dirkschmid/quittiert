import { describe, expect, it } from "vitest";
import { isValidBackupToken } from "../auth/backup-token";

const token = "a".repeat(16) + "b".repeat(16) + "c".repeat(8);

describe("Backup-Schlüssel", () => {
  it("akzeptiert nur den exakten Schlüssel als Bearer-Token", () => {
    expect(isValidBackupToken(`Bearer ${token}`, token)).toBe(true);
    expect(isValidBackupToken(`bearer ${token}`, token)).toBe(true);
    expect(isValidBackupToken(`Bearer ${token}x`, token)).toBe(false);
    expect(isValidBackupToken(`Bearer ${token.slice(0, -1)}`, token)).toBe(false);
    expect(isValidBackupToken(`Bearer ${token.slice(0, -1)}d`, token)).toBe(false);
    expect(isValidBackupToken(token, token)).toBe(false);
    expect(isValidBackupToken(null, token)).toBe(false);
  });
  it("ist ohne oder mit zu kurzem Schlüssel geschlossen", () => {
    expect(isValidBackupToken("Bearer ", "")).toBe(false);
    expect(isValidBackupToken("Bearer kurz", "kurz")).toBe(false);
    expect(isValidBackupToken(`Bearer ${token}`, undefined)).toBe(false);
  });
});
