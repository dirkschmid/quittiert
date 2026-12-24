import { describe, expect, it } from "vitest";
import { buildYearClose, vatPeriodKeys, yearCloseDue, type YearCloseInput } from "../year-close";

const base: YearCloseInput = { year: 2026, inbox: 0, clarify: 0, bankUnmatched: 0, drafts: 0, openMinutes: 0, vat: { expected: vatPeriodKeys(2026, "QUARTERLY"), filed: vatPeriodKeys(2026, "QUARTERLY"), deviating: [] }, manual: ["complete", "private", "open-items"] };
const ids = (c: ReturnType<typeof buildYearClose>) => c.checks.map((x) => x.id);

describe("Jahresabschluss", () => {
  it("alles erledigt", () => {
    const c = buildYearClose(base);
    expect(c.allDone).toBe(true);
    expect(ids(c)).toEqual(["complete", "receipts", "clarify", "bank", "drafts", "time", "vat", "private", "open-items"]);
  });

  it("Nicht Zutreffendes entfällt: Kleinunternehmer, keine Bank, keine Zeiten", () => {
    expect(ids(buildYearClose({ ...base, vat: null, bankUnmatched: null, openMinutes: null }))).toEqual(["complete", "receipts", "clarify", "drafts", "private", "open-items"]);
  });

  it("nennt fehlende und abweichende Voranmeldungen und führt zur ersten", () => {
    const monthly = vatPeriodKeys(2026, "MONTHLY");
    expect(monthly).toHaveLength(12);
    const missing = buildYearClose({ ...base, vat: { expected: monthly, filed: monthly.slice(0, 10), deviating: [] } }).checks.find((x) => x.id === "vat")!;
    expect(missing).toMatchObject({ done: false, detail: "Noch nicht als abgegeben markiert: Nov., Dez.", href: "/berichte?bericht=ustva&jahr=2026&zeitraum=M11" });
    expect(missing.links?.map((l) => l.href.slice(-3))).toEqual(["M11", "M12"]);
    const dev = buildYearClose({ ...base, vat: { ...base.vat!, deviating: ["2026-Q3", "2025-Q4"] } }).checks.find((x) => x.id === "vat")!;
    expect(dev).toMatchObject({ done: false, detail: "Weicht von der Abgabe ab: 3. Quartal", href: "/berichte?bericht=ustva&jahr=2026&zeitraum=Q3" });
  });

  it("offene Punkte mit Zahl und Link, Handpunkte bis zum Abhaken offen", () => {
    const c = buildYearClose({ ...base, inbox: 2, drafts: 1, openMinutes: 150, manual: [] });
    expect(c.done).toBe(3); // Klärung, Bank, Voranmeldungen
    expect(c.checks.find((x) => x.id === "receipts")?.detail).toBe("Noch 2 Belege zu prüfen");
    expect(c.checks.find((x) => x.id === "drafts")?.detail).toBe("1 Entwurf mit Datum in 2026: festschreiben oder löschen");
    expect(c.checks.find((x) => x.id === "time")?.detail).toBe("2,5 h aus 2026 noch nicht abgerechnet");
    expect(c.checks.filter((x) => x.manual).map((x) => x.done)).toEqual([false, false, false]);
  });

  it("„Alle Belege da“ bestätigst du selbst; Lücken monatlicher Lieferanten stehen dabei", () => {
    const c = buildYearClose({ ...base, manual: ["private", "open-items"], missing: [{ supplier: "Hetzner", months: ["2026-03", "2026-07"] }] });
    expect(c.allDone).toBe(false);
    expect(c.checks[0]).toMatchObject({ id: "complete", label: "Alle Belege aus 2026 da", done: false, manual: true });
    expect(c.checks[0].detail).toBe("Bei monatlichen Lieferanten fehlen Belege. Hetzner: März, Juli");
    expect(c.checks.find((x) => x.id === "receipts")?.label).toBe("Hochgeladene Belege verbucht");
  });

  it("Erstes Jahr: Einlage von Geräten zum Abhaken, mit Weg zu den Anlagen; sonst entfällt der Punkt", () => {
    expect(buildYearClose(base).checks.some((x) => x.id === "contribution")).toBe(false);
    const first = buildYearClose({ ...base, firstYear: { contributions: 0 } });
    const c = first.checks.find((x) => x.id === "contribution")!;
    expect(c).toMatchObject({ label: "Geräte aus Privatbesitz eingelegt", done: false, manual: true, action: { href: "/anlagen?einlage" } });
    expect(c.detail).toContain("erstes Jahr");
    expect(first.allDone).toBe(false);
    // steht vor den Privatanteilen
    const order = first.checks.map((x) => x.id);
    expect(order.indexOf("contribution")).toBe(order.indexOf("private") - 1);
    const counted = buildYearClose({ ...base, manual: [...base.manual, "contribution"], firstYear: { contributions: 2 } });
    expect(counted.checks.find((x) => x.id === "contribution")?.detail).toMatch(/^2 Geräte eingelegt/);
    expect(counted.allDone).toBe(true);
  });

  it("Zeitfenster: Dezember das laufende Jahr, bis Juli das Vorjahr", () => {
    expect(yearCloseDue(new Date(2026, 11, 5))).toBe(2026);
    expect(yearCloseDue(new Date(2027, 0, 10))).toBe(2026);
    expect(yearCloseDue(new Date(2027, 6, 31))).toBe(2026);
    expect(yearCloseDue(new Date(2027, 7, 1))).toBeNull();
    expect(yearCloseDue(new Date(2027, 10, 30))).toBeNull();
  });
});
