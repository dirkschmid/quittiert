import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { DAY_MS, KEEP_DAYS, MAX_FAILURES_PER_MINUTE, recordAccess } from "../access-log";
import { loadAccessLog, noticeSinceLastLogin } from "../access-log-queries";
import { createAttemptGuard } from "../attempt-guard";
import { PER_ADDRESS } from "../brake";

assertTestDatabase(process.env.DATABASE_URL!);
const from = (ip: string) => new Headers({ "x-forwarded-for": ip, "user-agent": "curl/8.7.1" });
const FAIL = { success: false };
const OK = { success: true };

describe("Anmeldeprotokoll", () => {
  beforeEach(async () => {
    await db.loginEvent.deleteMany();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("hält Versuche fest und löscht alte Einträge, aber nie die letzte Anmeldung", async () => {
    const now = new Date("2026-12-12T10:00:00Z");
    const old = new Date(now.getTime() - (KEEP_DAYS + 1) * DAY_MS);
    await db.loginEvent.create({ data: { kind: "password", success: true, ip: "alte-anmeldung", createdAt: old } });
    await db.loginEvent.create({ data: { kind: "password", success: false, ip: "alter-fehlversuch", createdAt: old } });
    await recordAccess("password", FAIL, from("203.0.113.7"), now);
    const rows = await db.loginEvent.findMany({ orderBy: { createdAt: "asc" } });
    expect(rows.map((r) => [r.ip, r.success, r.client])).toEqual([
      ["alte-anmeldung", true, null],
      ["203.0.113.7", false, "curl"],
    ]);
    // Hinweis nach langer Pause: die alte Anmeldung ist noch der Bezugspunkt
    expect(await noticeSinceLastLogin()).toEqual({ failures: 1, addresses: 1, since: old.toISOString() });
  });

  it("nach der Anmeldung: Fehlversuche seit der letzten Anmeldung, von wie vielen Adressen", async () => {
    const t = (min: number) => new Date(Date.UTC(2026, 11, 12, 10, min));
    expect(await noticeSinceLastLogin()).toBeNull();
    await recordAccess("setup", OK, from("192.0.2.1"), t(0));
    expect(await noticeSinceLastLogin()).toBeNull();
    await recordAccess("password", FAIL, from("203.0.113.7"), t(1));
    await recordAccess("password", { success: false, blocked: true }, from("203.0.113.7"), t(2));
    await recordAccess("ai-key", FAIL, from("198.51.100.9"), t(3));
    expect(await noticeSinceLastLogin()).toEqual({ failures: 3, addresses: 2, since: t(0).toISOString() });
    await recordAccess("password", OK, from("192.0.2.1"), t(4));
    expect(await noticeSinceLastLogin()).toBeNull();
  });

  it("Zusammenfassung: Einrichtung zählt als Anmeldung, gebremste Versuche sind markiert", async () => {
    const now = new Date();
    await recordAccess("setup", OK, from("192.0.2.1"), now);
    await recordAccess("calendar", { success: false, blocked: true }, from("203.0.113.7"), now);
    const log = await loadAccessLog(now);
    expect(log.recent).toEqual({ logins: 1, failures: 1, addresses: 1 });
    expect(log.lastLogin).toBe(now.toISOString());
    expect(log.entries.find((e) => !e.success)).toMatchObject({ kind: "calendar", blocked: true });
  });

  it("eine Dauerschleife an einer Tür bläht die Datenbank nicht auf und verdrängt keine andere", async () => {
    const now = new Date("2026-12-12T11:00:00Z").getTime();
    for (let i = 0; i < MAX_FAILURES_PER_MINUTE + 10; i++) await recordAccess("ai-key", FAIL, from(`10.0.0.${i}`), new Date(now + i));
    await recordAccess("password", FAIL, from("203.0.113.7"), new Date(now + 100));
    expect(await db.loginEvent.count({ where: { kind: "ai-key" } })).toBe(MAX_FAILURES_PER_MINUTE);
    expect(await db.loginEvent.count({ where: { kind: "password" } })).toBe(1);
  });

  it("Wächter: Fehlversuche bis zur Grenze, danach abgewiesen und als gebremst protokolliert", async () => {
    const guard = createAttemptGuard("password");
    const attacker = from("203.0.113.50");
    for (let i = 0; i < PER_ADDRESS.max; i++) {
      expect(await guard.refuse(attacker)).toBe(false);
      await guard.failed(attacker);
    }
    expect(await guard.refuse(attacker)).toBe(true);
    const rows = await db.loginEvent.findMany({ where: { ip: "203.0.113.50" } });
    expect(rows.filter((r) => r.blocked)).toHaveLength(1);
    expect(rows.filter((r) => !r.success)).toHaveLength(PER_ADDRESS.max + 1);
  });
});
