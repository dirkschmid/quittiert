import { describe, expect, it } from "vitest";
import { buildMonthClose, type MonthCloseInput } from "../month-close";

const base: MonthCloseInput = {
  today: new Date(2026, 10, 5, 12),
  monthLabel: "Oktober",
  month: "2026-10",
  receiptsConfirmed: true,
  missing: [],
  inbox: 0,
  clarify: 0,
  bankUnmatched: 0,
  vat: { filed: true, deviates: false, href: "/berichte?jahr=2026&zeitraum=M10" },
  reserve: { due: 2807, saved: 3000 },
  figures: { revenue: 8020, expenses: 1657.29, reserveMonth: 2807 },
};

describe("Monatsabschluss", () => {
  it("nur vom 1. bis 10.", () => {
    expect(buildMonthClose({ ...base, today: new Date(2026, 10, 1, 8) })).not.toBeNull();
    expect(buildMonthClose({ ...base, today: new Date(2026, 10, 10, 20) })).not.toBeNull();
    expect(buildMonthClose({ ...base, today: new Date(2026, 10, 11, 8) })).toBeNull();
  });

  it("alles erledigt: ruhige Abschlusszeile mit Kennzahlen", () => {
    const c = buildMonthClose(base)!;
    expect(c.allDone).toBe(true);
    expect(c.summary).toBe("Oktober abgeschlossen. 8.020,00 € Umsatz, 1.657,29 € Ausgaben, 2.807,00 € zurückgelegt.");
  });

  it("offene Punkte mit Link und Satz", () => {
    const c = buildMonthClose({ ...base, receiptsConfirmed: false, inbox: 2, clarify: 1, bankUnmatched: 1, vat: { ...base.vat!, filed: false }, reserve: { due: 3000, saved: 2500 } })!;
    expect(c.allDone).toBe(false);
    expect(c.done).toBe(0);
    expect(c.checks.map((x) => [x.id, x.detail, x.href])).toEqual([
      ["complete", "Rechnungen, Quittungen, Abos und Fahrten aus Oktober hochgeladen? Das weißt nur du.", null],
      ["receipts", "Noch 2 Belege zu prüfen", "/belege?status=inbox"],
      ["clarify", "1 Beleg wartet auf Klärung", "/belege?status=klaerung"],
      ["bank", "1 Umsatz offen", "/bankabgleich"],
      ["vat", "Noch nicht als abgegeben markiert", "/berichte?jahr=2026&zeitraum=M10"],
      ["reserve", "Noch 500,00 € zurückzulegen", null],
    ]);
  });

  it("abgegeben, aber abweichend zählt nicht als erledigt", () => {
    const vat = buildMonthClose({ ...base, vat: { ...base.vat!, deviates: true } })!.checks.find((x) => x.id === "vat")!;
    expect(vat).toMatchObject({ done: false, detail: "Weicht von der Abgabe ab" });
  });

  it("Nicht Zutreffendes entfällt: keine Bank-Importe, keine Voranmeldung, Rücklage 0 %", () => {
    const c = buildMonthClose({ ...base, bankUnmatched: null, vat: null, reserve: null })!;
    expect(c.checks.map((x) => x.id)).toEqual(["complete", "receipts", "clarify"]);
    expect(c.summary).toBe("Oktober abgeschlossen. 8.020,00 € Umsatz, 1.657,29 € Ausgaben.");
  });
});

describe("Monatsabschluss: Alle Belege da", () => {
  it("ohne deine Bestätigung ist der Monat nicht abgeschlossen, auch wenn alles andere stimmt", () => {
    const c = buildMonthClose({ ...base, receiptsConfirmed: false })!;
    expect(c.allDone).toBe(false);
    expect(c.summary).toBeNull();
    expect(c.checks[0]).toMatchObject({ id: "complete", label: "Alle Belege da", done: false, manual: true });
    // Die automatischen Häkchen sagen nur, was quittiert prüfen kann
    expect(c.checks.find((x) => x.id === "receipts")?.label).toBe("Hochgeladene Belege verbucht");
  });

  it("nennt monatliche Lieferanten, deren Beleg fehlt", () => {
    const c = buildMonthClose({ ...base, receiptsConfirmed: false, missing: [{ supplier: "Hetzner", months: ["2026-10"] }, { supplier: "Telekom", months: ["2026-10"] }] })!;
    expect(c.checks[0].detail).toBe("Von Hetzner und Telekom kam bisher jeden Monat ein Beleg, für Oktober fehlt er noch.");
  });
});

describe("Monatsabschluss: Zeiten abgerechnet", () => {
  it("entfällt ohne erfasste Zeiten, offen mit Stunden und Direktlink, erledigt bei 0", () => {
    expect(buildMonthClose(base)!.checks.map((c) => c.id)).not.toContain("time");
    const open = buildMonthClose({ ...base, openTime: { minutes: 390, href: "/angebote/q1?abrechnen=2026-10" } })!;
    expect(open.checks.find((c) => c.id === "time")).toEqual({ id: "time", label: "Zeiten abgerechnet", done: false, detail: "6,5 h aus Oktober noch nicht abgerechnet", href: "/angebote/q1?abrechnen=2026-10" });
    expect(open.allDone).toBe(false);
    const done = buildMonthClose({ ...base, openTime: { minutes: 0, href: "/zeiterfassung" } })!;
    expect(done.checks.find((c) => c.id === "time")).toMatchObject({ done: true, href: null });
  });
});
