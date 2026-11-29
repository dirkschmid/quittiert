import { describe, expect, it } from "vitest";
import { calendarEvents, type CalendarInput } from "../events";

const base: CalendarInput = { today: "2026-11-24", smallBusiness: false, vatPeriod: "MONTHLY", invoices: [], quotes: [], baseUrl: "https://buch.example" };

describe("Termine fürs Kalender-Abo", () => {
  it("Voranmeldung monatlich am 10., ab einem Monat zurück bis ein Jahr voraus", () => {
    const ust = calendarEvents(base).filter((e) => e.uid.startsWith("ust-"));
    expect(ust[0]).toMatchObject({ date: "2026-11-10", summary: "USt-Voranmeldung Oktober 2026", remindDaysBefore: 3, url: "https://buch.example/berichte" });
    expect(ust.map((e) => e.date)).toContain("2026-12-10");
    expect(ust.some((e) => e.date === "2026-10-10")).toBe(false);
    expect(ust.at(-1)!.date <= "2027-12-10").toBe(true);
  });

  it("vierteljährlich nur nach Quartalsende; Kleinunternehmer ohne Voranmeldung", () => {
    const q = calendarEvents({ ...base, vatPeriod: "QUARTERLY" }).filter((e) => e.uid.startsWith("ust-"));
    expect(q.map((e) => e.summary)).toContain("USt-Voranmeldung 4. Quartal 2026");
    expect(q.map((e) => e.date)).toContain("2027-01-10");
    expect(q.every((e) => ["01", "04", "07", "10"].includes(e.date.slice(5, 7)))).toBe(true);
    expect(calendarEvents({ ...base, smallBusiness: true }).some((e) => e.uid.startsWith("ust-"))).toBe(false);
  });

  it("mit Dauerfristverlängerung einen Monat später", () => {
    const ust = calendarEvents({ ...base, vatDeadlineExtension: true }).filter((e) => e.uid.startsWith("ust-"));
    expect(ust.find((e) => e.summary === "USt-Voranmeldung Oktober 2026")?.date).toBe("2026-12-10");
    expect(ust.find((e) => e.summary === "USt-Voranmeldung Dezember 2026")?.date).toBe("2027-02-10");
    expect(ust[0].description).toMatch(/mit Dauerfristverlängerung/);
  });

  it("Monatsabschluss am Ersten für den Vormonat", () => {
    const close = calendarEvents(base).filter((e) => e.uid.startsWith("abschluss-"));
    // 1. November liegt noch im Rückblick (ein Monat): Abschluss Oktober
    expect(close[0]).toMatchObject({ date: "2026-11-01", summary: "Monatsabschluss Oktober" });
    expect(close.find((e) => e.date === "2026-12-01")).toMatchObject({ summary: "Monatsabschluss November", uid: "abschluss-2026-11@quittiert" });
  });

  it("Rechnungen und Angebote mit Nummer und Kunde, ohne Beträge; Altes fällt heraus", () => {
    const events = calendarEvents({
      ...base,
      invoices: [
        { id: "r1", number: "MD-R-1", buyerName: "Nordlicht", dueDate: "2026-12-05" },
        { id: "r0", number: "MD-R-0", buyerName: "Alt", dueDate: "2026-09-01" },
      ],
      quotes: [{ id: "a1", number: "MD-A-1", buyerName: "Hanse", validUntil: "2026-11-30" }],
    });
    expect(events.find((e) => e.uid === "rechnung-r1@quittiert")).toMatchObject({ summary: "Rechnung MD-R-1 fällig", description: "Kunde: Nordlicht", url: "https://buch.example/rechnungen/r1" });
    expect(events.find((e) => e.uid === "angebot-a1@quittiert")).toMatchObject({ summary: "Angebot MD-A-1 läuft ab", remindDaysBefore: 5 });
    expect(events.some((e) => e.uid === "rechnung-r0@quittiert")).toBe(false);
    expect(events.some((e) => /€|\d+,\d{2}/.test(`${e.summary} ${e.description ?? ""}`))).toBe(false);
    // nach Datum sortiert
    expect(events.map((e) => e.date)).toEqual([...events.map((e) => e.date)].sort());
  });
});
