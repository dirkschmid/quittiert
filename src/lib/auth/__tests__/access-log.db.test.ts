import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { KEEP_DAYS, loadAccessLog, MAX_FAILURES_PER_MINUTE, noticeSinceLastLogin, recordAccess } from "../access-log";

assertTestDatabase(process.env.DATABASE_URL!);
const h = (ip: string) => new Headers({ "fly-client-ip": ip, "user-agent": "curl/8.7.1" });
const DAY = 86_400_000;

describe("Anmeldeprotokoll", () => {
  beforeEach(async () => {
    await db.loginEvent.deleteMany();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("hält Versuche fest und löscht Einträge nach 90 Tagen", async () => {
    const now = new Date("2026-12-12T10:00:00Z");
    await db.loginEvent.create({ data: { kind: "password", success: false, ip: "alt", createdAt: new Date(now.getTime() - (KEEP_DAYS + 1) * DAY) } });
    await recordAccess("password", false, h("203.0.113.7"), now);
    const rows = await db.loginEvent.findMany();
    expect(rows.map((r) => [r.kind, r.success, r.ip, r.client])).toEqual([["password", false, "203.0.113.7", "curl"]]);
  });

  it("nach der Anmeldung: Fehlversuche seit der letzten Anmeldung, von wie vielen Adressen", async () => {
    const t = (min: number) => new Date(Date.UTC(2026, 11, 12, 10, min));
    expect(await noticeSinceLastLogin()).toBeNull();
    await recordAccess("setup", true, h("192.0.2.1"), t(0));
    expect(await noticeSinceLastLogin()).toBeNull();
    await recordAccess("password", false, h("203.0.113.7"), t(1));
    await recordAccess("password", false, h("203.0.113.7"), t(2));
    await recordAccess("ai-key", false, h("198.51.100.9"), t(3));
    expect(await noticeSinceLastLogin()).toEqual({ failures: 3, addresses: 2, since: t(0).toISOString() });
    await recordAccess("password", true, h("192.0.2.1"), t(4));
    expect(await noticeSinceLastLogin()).toBeNull();
  });

  it("Zusammenfassung der letzten 30 Tage", async () => {
    const now = new Date();
    await recordAccess("password", true, h("192.0.2.1"), now);
    await recordAccess("calendar", false, h("203.0.113.7"), now);
    const log = await loadAccessLog(now);
    expect(log.recent).toEqual({ logins: 1, failures: 1, addresses: 1 });
    expect(log.entries).toHaveLength(2);
    expect(log.lastLogin).toBe(now.toISOString());
  });

  it("eine Dauerschleife bläht die Datenbank nicht auf", async () => {
    const now = new Date("2026-12-12T11:00:00Z");
    for (let i = 0; i < MAX_FAILURES_PER_MINUTE + 10; i++) await recordAccess("ai-key", false, h(`10.0.0.${i}`), new Date(now.getTime() + i));
    expect(await db.loginEvent.count()).toBe(MAX_FAILURES_PER_MINUTE);
  });
});
