import { describe, expect, it } from "vitest";
import { describeDue } from "../due";

const NOW = new Date("2026-11-14T12:00:00+01:00");

describe("describeDue", () => {
  it("liefert null ohne Datum", () => {
    expect(describeDue(null, { now: NOW })).toBeNull();
  });

  it("zählt überfällige Tage in Kalendertagen", () => {
    expect(describeDue("2026-09-29T00:00:00+02:00", { now: NOW })).toMatchObject({ text: "46 Tage überfällig", tone: "overdue" });
    expect(describeDue("2026-11-13T23:30:00+01:00", { now: NOW })?.text).toBe("1 Tag überfällig");
  });

  it("unterscheidet heute, morgen und später", () => {
    expect(describeDue("2026-11-14T09:00:00+01:00", { now: NOW })).toMatchObject({ text: "heute fällig", tone: "open" });
    expect(describeDue("2026-11-15T09:00:00+01:00", { now: NOW })?.text).toBe("morgen fällig");
    expect(describeDue("2026-11-16T09:00:00+01:00", { now: NOW })).toMatchObject({ text: "fällig in 2 Tagen", tone: "open" });
  });

  it("färbt erst nach einer Woche neutral", () => {
    expect(describeDue("2026-11-21T09:00:00+01:00", { now: NOW })?.tone).toBe("open");
    expect(describeDue("2026-11-22T09:00:00+01:00", { now: NOW })?.tone).toBe("neutral");
  });

  it("formuliert Angebote nach Gültigkeit", () => {
    expect(describeDue("2026-11-20T09:00:00+01:00", { now: NOW, quote: true })?.text).toBe("gültig noch 6 Tage");
    expect(describeDue("2026-11-10T09:00:00+01:00", { now: NOW, quote: true })?.text).toBe("abgelaufen vor 4 Tagen");
  });
});
