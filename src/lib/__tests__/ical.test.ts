import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, foldLine } from "../ical";

const NOW = new Date("2026-11-24T08:00:00Z");
const unfold = (s: string) => s.replace(/\r\n /g, "");

describe("iCalendar (RFC 5545)", () => {
  it("maskiert Sonderzeichen in Texten", () => {
    expect(escapeText("A, B; C\\D\nE")).toBe("A\\, B\\; C\\\\D\\nE");
  });

  it("faltet lange Zeilen bei höchstens 75 Byte, ohne Umlaute zu zerschneiden", () => {
    const line = "SUMMARY:" + "Überfällige Rechnung für Müller & Söhne GmbH, ".repeat(4);
    const folded = foldLine(line);
    for (const part of folded.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(unfold(folded)).toBe(line);
    expect(foldLine("kurz")).toBe("kurz");
  });

  it("ganztägige Termine mit Ende am Folgetag, auch über Jahreswechsel; Zeilenende CRLF", () => {
    const ics = buildCalendar({ name: "quittiert: Termine", now: NOW, events: [{ uid: "a@x", date: "2026-12-31", summary: "Silvester" }] });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101\r\n");
    expect(ics).toContain("DTSTAMP:20261124T080000Z\r\n");
    expect(ics).toContain("X-WR-CALNAME:quittiert: Termine");
    expect(ics.split("\r\n").filter((l) => l && !l.includes(":") && !l.startsWith(" "))).toEqual([]);
  });

  it("Erinnerung n Tage vorher um 9 Uhr", () => {
    const ics = buildCalendar({ name: "t", now: NOW, events: [{ uid: "a", date: "2026-12-10", summary: "USt", remindDaysBefore: 3 }, { uid: "b", date: "2026-12-10", summary: "X", remindDaysBefore: 1 }] });
    expect(ics).toContain("TRIGGER:-P2DT15H");
    expect(ics).toContain("TRIGGER:-P0DT15H");
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
  });
});
