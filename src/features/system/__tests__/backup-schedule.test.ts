import { describe, expect, it } from "vitest";
import { isDue, lastSlot, nextSlot, RETRY_MS } from "../scheduled-backup/schedule";

const on = { enabled: true, frequency: "daily" as const, hour: 3 };
const none = { lastScheduledAt: null, lastScheduledAttemptAt: null };

describe("Zeitplan der Sicherung", () => {
  it("täglich um 3 Uhr deutscher Zeit, im Winter und im Sommer", () => {
    // Winter (UTC+1): 3 Uhr = 02:00 UTC
    expect(lastSlot("daily", 3, new Date("2026-01-15T10:00:00Z")).toISOString()).toBe("2026-01-15T02:00:00.000Z");
    expect(lastSlot("daily", 3, new Date("2026-01-15T01:59:00Z")).toISOString()).toBe("2026-01-14T02:00:00.000Z");
    // Sommer (UTC+2): 3 Uhr = 01:00 UTC
    expect(lastSlot("daily", 3, new Date("2026-07-15T10:00:00Z")).toISOString()).toBe("2026-07-15T01:00:00.000Z");
    expect(nextSlot("daily", 3, new Date("2026-07-15T10:00:00Z")).toISOString()).toBe("2026-07-16T01:00:00.000Z");
  });

  it("über die Zeitumstellung hinweg", () => {
    // Umstellung auf Sommerzeit am 29.03.2026
    expect(nextSlot("daily", 3, new Date("2026-03-28T12:00:00Z")).toISOString()).toBe("2026-03-29T01:00:00.000Z");
  });

  it("wöchentlich montags, monatlich am 1.", () => {
    // Donnerstag, 19.11.2026 → Montag, 16.11.
    expect(lastSlot("weekly", 3, new Date("2026-11-19T12:00:00Z")).toISOString()).toBe("2026-11-16T02:00:00.000Z");
    // Montag vor 3 Uhr → Montag der Vorwoche
    expect(lastSlot("weekly", 3, new Date("2026-11-16T01:00:00Z")).toISOString()).toBe("2026-11-09T02:00:00.000Z");
    expect(lastSlot("monthly", 3, new Date("2026-11-19T12:00:00Z")).toISOString()).toBe("2026-11-01T02:00:00.000Z");
    expect(lastSlot("monthly", 3, new Date("2026-01-01T01:00:00Z")).toISOString()).toBe("2025-12-01T02:00:00.000Z");
    expect(nextSlot("monthly", 3, new Date("2026-12-15T12:00:00Z")).toISOString()).toBe("2027-01-01T02:00:00.000Z");
  });

  it("fällig, solange seit dem letzten Termin keine Sicherung gelang", () => {
    const now = new Date("2026-11-19T12:00:00Z");
    expect(isDue(on, none, now)).toBe(true);
    expect(isDue({ ...on, enabled: false }, none, now)).toBe(false);
    expect(isDue(on, { lastScheduledAt: "2026-11-19T02:30:00Z", lastScheduledAttemptAt: "2026-11-19T02:30:00Z" }, now)).toBe(false);
    // gestern gesichert, heute 3 Uhr schon vorbei: fällig (holt nach)
    expect(isDue(on, { lastScheduledAt: "2026-11-18T02:30:00Z", lastScheduledAttemptAt: "2026-11-18T02:30:00Z" }, now)).toBe(true);
  });

  it("nach einem Fehlschlag erst nach einer Stunde wieder", () => {
    const failedAt = new Date("2026-11-19T02:00:00Z");
    const status = { lastScheduledAt: "2026-11-18T02:00:00Z", lastScheduledAttemptAt: failedAt.toISOString() };
    expect(isDue(on, status, new Date(failedAt.getTime() + RETRY_MS - 60_000))).toBe(false);
    expect(isDue(on, status, new Date(failedAt.getTime() + RETRY_MS + 60_000))).toBe(true);
  });
});
