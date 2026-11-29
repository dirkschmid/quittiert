import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { fromDateInput, todayInput } from "@/lib/dates";
import { getBilledWeeklyLoads, getWeeklyLimitOverview } from "../queries";
import { mondayOf } from "../weekly-hours";

/**
 * Wochenlimit gegen die Testdatenbank: Welche Rechnungspositionen zählen, wie verteilen sie sich auf Wochen?
 * Die Beispieldaten liegen im März 2031, damit andere Testdateien (gleiche Datenbank) die Summen nicht berühren.
 *
 *   Rechnung A   Leistung 03.03. bis 16.03. (14 Tage), 16 Std.            → 8 Std. in KW 10 und KW 11
 *   Entwurf B    Leistung 12.03. (1 Tag), 1 Tagessatz + 5 Stück           → 8 Std. in KW 11 (Stück zählt nicht)
 *   Storno C     Leistung 12.03., -4 Std.                                 → -4 Std. in KW 11
 *   Angebot D    Leistung 12.03., 40 Std.                                 → zählt nicht (kein Rechnungsdokument)
 *   Rechnung E   kein Leistungszeitraum, Rechnungsdatum 24.03., 3 Std.    → 3 Std. in KW 13
 */
assertTestDatabase(process.env.DATABASE_URL!);

const W1 = "2031-03-03";
const W2 = "2031-03-10";
const W3 = "2031-03-17";
const W4 = "2031-03-24";
const d = (iso: string) => fromDateInput(iso)!;

const created: string[] = [];
let draftBId = "";
let companyCreated = false;
let previousAdvanced = false;
let previousLimit: unknown = null;

async function makeDoc(
  type: "INVOICE" | "QUOTE" | "CANCELLATION",
  opts: { start?: string; end?: string; issue?: string },
  items: { qty: number; unit: string }[],
) {
  const doc = await db.document.create({
    data: {
      type,
      issueDate: opts.issue ? d(opts.issue) : new Date(),
      serviceDateStart: opts.start ? d(opts.start) : null,
      serviceDateEnd: opts.end ? d(opts.end) : null,
      items: { create: items.map((it, i) => ({ position: i + 1, title: "Beratung", quantity: it.qty, unitCode: it.unit })) },
    },
  });
  created.push(doc.id);
  return doc.id;
}

beforeAll(async () => {
  await makeDoc("INVOICE", { start: W1, end: "2031-03-16" }, [{ qty: 16, unit: "HUR" }]);
  draftBId = await makeDoc("INVOICE", { start: "2031-03-12", end: "2031-03-12" }, [
    { qty: 1, unit: "DAY" },
    { qty: 5, unit: "C62" },
  ]);
  await makeDoc("CANCELLATION", { start: "2031-03-12", end: "2031-03-12" }, [{ qty: -4, unit: "HUR" }]);
  await makeDoc("QUOTE", { start: "2031-03-12", end: "2031-03-12" }, [{ qty: 40, unit: "HUR" }]);
  await makeDoc("INVOICE", { issue: W4 }, [{ qty: 3, unit: "HUR" }]);

  const company = await db.companySettings.findUnique({ where: { id: 1 } });
  if (company) {
    previousLimit = company.weeklyHourLimit;
    previousAdvanced = company.advancedFeatures;
  }
  else {
    companyCreated = true;
    await db.companySettings.create({ data: { id: 1, companyName: "Test", street: "Teststr. 1", zip: "10115", city: "Berlin" } });
  }
});

afterAll(async () => {
  // Nur Entwürfe und nicht festgeschriebene Testdaten werden gelöscht, die Positionen fallen per Cascade mit
  await db.document.deleteMany({ where: { id: { in: created }, finalizedAt: null } });
  if (companyCreated) await db.companySettings.delete({ where: { id: 1 } });
  else await db.companySettings.update({ where: { id: 1 }, data: { weeklyHourLimit: previousLimit as never, advancedFeatures: previousAdvanced } });
});

describe("getBilledWeeklyLoads", () => {
  it("verteilt Stunden über den Leistungszeitraum und zählt nur Rechnungen, Entwürfe und Stornos", async () => {
    const loads = await getBilledWeeklyLoads();
    expect(loads[W1]).toBe(8); // Rechnung A, erste Hälfte
    expect(loads[W2]).toBe(12); // A 8 + Entwurf B 8 (Tagessatz) − Storno C 4; Stück und Angebot zählen nicht
    expect(loads[W3]).toBeUndefined(); // A endet am Sonntag der Vorwoche
    expect(loads[W4]).toBe(3); // ohne Leistungszeitraum zählt das Rechnungsdatum
  });

  it("lässt die Rechnung aus, die gerade im Editor offen ist", async () => {
    const loads = await getBilledWeeklyLoads(draftBId);
    expect(loads[W2]).toBe(4); // A 8 − Storno 4, ohne den Entwurf B
  });
});

describe("getWeeklyLimitOverview", () => {
  it("liefert nichts, solange kein Limit hinterlegt ist", async () => {
    await db.companySettings.update({ where: { id: 1 }, data: { weeklyHourLimit: null } });
    expect(await getWeeklyLimitOverview()).toBeNull();
  });

  it("bleibt unsichtbar, solange die erweiterten Funktionen aus sind (Wert bleibt gespeichert)", async () => {
    await db.companySettings.update({ where: { id: 1 }, data: { weeklyHourLimit: 8, advancedFeatures: false } });
    expect(await getWeeklyLimitOverview()).toBeNull();
    expect((await db.companySettings.findUniqueOrThrow({ where: { id: 1 } })).weeklyHourLimit?.toNumber()).toBe(8);
  });

  it("liefert Limit, aktuelle Woche und die letzten Wochen, wenn ein Limit hinterlegt ist", async () => {
    await db.companySettings.update({ where: { id: 1 }, data: { weeklyHourLimit: 8, advancedFeatures: true } });
    const overview = await getWeeklyLimitOverview(3);
    expect(overview).not.toBeNull();
    expect(overview!.limit).toBe(8);
    expect(overview!.weeks).toHaveLength(4); // 3 Wochen zurück plus diese
    expect(overview!.weeks.at(-1)!.week).toBe(mondayOf(todayInput()));
    expect(overview!.currentWeek).toBe(mondayOf(todayInput()));
    expect(overview!.current.limit).toBe(8);
    expect(overview!.weeks.at(-1)!.hours).toBeCloseTo(overview!.current.used, 2);
  });
});
