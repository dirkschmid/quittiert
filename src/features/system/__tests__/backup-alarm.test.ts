import { describe, expect, it } from "vitest";
import { backupAlarm, STALE_DAYS } from "../backup-alarm";

const NOW = new Date("2026-11-15T12:00:00Z");
const ago = (days: number, hours = 0) => new Date(NOW.getTime() - (days * 24 + hours) * 3600_000).toISOString();
const none = { lastPullAt: null, lastDownloadAt: null };

describe("backupAlarm", () => {
  it("schlägt Alarm, solange es noch nie eine externe Sicherung gab", () => {
    expect(backupAlarm(none, NOW)).toEqual({ level: "never", lastAt: null, source: null, ageDays: null });
  });

  it("ist in Ordnung, wenn der nächtliche Abruf frisch ist", () => {
    const a = backupAlarm({ ...none, lastPullAt: ago(0, 9) }, NOW);
    expect(a.level).toBe("ok");
    expect(a.source).toBe("pull");
    expect(a.ageDays).toBe(0);
  });

  it("zählt genau STALE_DAYS Tage noch als in Ordnung, danach Alarm", () => {
    expect(STALE_DAYS).toBe(3);
    expect(backupAlarm({ ...none, lastPullAt: ago(3) }, NOW).level).toBe("ok");
    const stale = backupAlarm({ ...none, lastPullAt: ago(3, 1) }, NOW);
    expect(stale.level).toBe("stale");
    expect(stale.ageDays).toBe(3);
    expect(backupAlarm({ ...none, lastPullAt: ago(10) }, NOW)).toMatchObject({ level: "stale", ageDays: 10 });
  });

  it("nimmt die jüngste Sicherung, egal ob Abruf oder Download von Hand", () => {
    const a = backupAlarm({ lastPullAt: ago(8), lastDownloadAt: ago(1) }, NOW);
    expect(a).toMatchObject({ level: "ok", source: "download", ageDays: 1 });
    const b = backupAlarm({ lastPullAt: ago(1), lastDownloadAt: ago(8) }, NOW);
    expect(b).toMatchObject({ level: "ok", source: "pull" });
  });

  it("ein Download von Hand beruhigt den Alarm, auch wenn der Abruf ausfällt", () => {
    expect(backupAlarm({ lastPullAt: ago(20), lastDownloadAt: ago(0, 2) }, NOW).level).toBe("ok");
  });

  it("ignoriert unlesbare Zeitstempel", () => {
    expect(backupAlarm({ lastPullAt: "kaputt", lastDownloadAt: null }, NOW).level).toBe("never");
    expect(backupAlarm({ lastPullAt: "kaputt", lastDownloadAt: ago(1) }, NOW)).toMatchObject({ level: "ok", source: "download" });
  });

  it("eine Uhr, die vorgeht, ergibt keine negativen Tage", () => {
    const future = new Date(NOW.getTime() + 3600_000).toISOString();
    expect(backupAlarm({ ...none, lastPullAt: future }, NOW)).toMatchObject({ level: "ok", ageDays: 0 });
  });
});

describe("backupAlarm mit Sicherung nach Zeitplan", () => {
  it("zählt die Sicherung nach Zeitplan wie einen Abruf", () => {
    const a = backupAlarm({ lastPullAt: null, lastDownloadAt: ago(9), lastScheduledAt: ago(0, 5) }, NOW);
    expect(a).toMatchObject({ level: "ok", source: "scheduled", ageDays: 0 });
  });
});
