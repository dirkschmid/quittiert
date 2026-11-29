import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { addInterval, dueDates, fillPlaceholders, servicePeriod } from "../recurring";
import { dunningAmounts, dunningEmail, dunningLetter, nextDunningLevel } from "../dunning";

describe("Wiederkehrende Rechnungen", () => {
  it("rechnet Stichtage weiter, auch am Monatsende", () => {
    assert.equal(addInterval("2026-01-15", "MONTHLY"), "2026-02-15");
    assert.equal(addInterval("2026-01-31", "MONTHLY"), "2026-02-28");
    assert.equal(addInterval("2026-11-01", "QUARTERLY"), "2027-02-01");
    assert.equal(addInterval("2024-02-29", "YEARLY"), "2025-02-28");
  });
  it("Leistungszeitraum endet am Tag vor dem nächsten Stichtag", () => {
    assert.deepEqual(servicePeriod("2026-11-01", "MONTHLY"), { start: "2026-11-01", end: "2026-11-30" });
    assert.deepEqual(servicePeriod("2026-10-01", "QUARTERLY"), { start: "2026-10-01", end: "2026-12-31" });
  });
  it("füllt Platzhalter", () => {
    assert.equal(fillPlaceholders("Hosting {monat}", "2026-11-01", "MONTHLY"), "Hosting November 2026");
    assert.equal(fillPlaceholders("Wartung {quartal} ({zeitraum})", "2026-10-01", "QUARTERLY"), "Wartung 4. Quartal 2026 (01.10.2026 – 31.12.2026)");
  });
  it("findet alle offenen Stichtage bis heute", () => {
    assert.deepEqual(dueDates("2026-09-01", "MONTHLY", "2026-11-12", null), ["2026-09-01", "2026-10-01", "2026-11-01"]);
    assert.deepEqual(dueDates("2026-12-01", "MONTHLY", "2026-11-12", null), []);
    assert.deepEqual(dueDates("2026-09-01", "MONTHLY", "2026-11-12", "2026-10-15"), ["2026-09-01", "2026-10-01"]);
  });
});

describe("Mahnwesen", () => {
  const settings = { feeLevel2: 5, feeLevel3: 5, days: 7 };
  it("Stufen nacheinander, nach der dritten ist Schluss", () => {
    assert.equal(nextDunningLevel([]), 1);
    assert.equal(nextDunningLevel([1]), 2);
    assert.equal(nextDunningLevel([1, 2]), 3);
    assert.equal(nextDunningLevel([1, 2, 3]), null);
  });
  it("Erinnerung kostenlos, Gebühren summieren sich, Teilzahlung zählt", () => {
    assert.deepEqual(dunningAmounts(1, 1190, 0, settings), { open: 1190, fee: 0, earlierFees: 0, totalDue: 1190 });
    assert.deepEqual(dunningAmounts(2, 1190, 190, settings), { open: 1000, fee: 5, earlierFees: 0, totalDue: 1005 });
    assert.deepEqual(dunningAmounts(3, 1190, 190, settings, [0, 5]), { open: 1000, fee: 5, earlierFees: 5, totalDue: 1010 });
  });
  it("Texte nennen Rechnung, Teilzahlung und neue Frist", () => {
    const base = { invoiceNumber: "RE-2026-0026", invoiceDate: "2026-10-05", originalDueDate: "2026-10-19", gross: 2310.69, paid: 500, open: 1810.69, fee: 0, earlierFees: 0, totalDue: 1810.69, dueDate: "2026-11-19" };
    const l1 = dunningLetter({ ...base, level: 1 });
    assert.match(l1.intro, /Rechnung RE-2026-0026 vom 05\.10\.2026 war am 19\.10\.2026 fällig/);
    assert.match(l1.intro, /Teilzahlung über 500,00\s€; offen ist noch 1\.810,69\s€/);
    assert.match(l1.closing, /bis zum 19\.11\.2026/);
    assert.match(dunningLetter({ ...base, level: 3 }).closing, /letztmalig/);
    const mail = dunningEmail({ ...base, level: 2, fee: 5, totalDue: 1815.69, salutation: "Sehr geehrte Frau Dr. Lumen,", iban: "DE89370400440532013000", senderName: "Erika Muster", companyName: "Erika Muster" });
    assert.equal(mail.subject, "1. Mahnung zu Rechnung RE-2026-0026");
    assert.match(mail.body, /Mahngebühr: 5,00\s€\nZu zahlen: 1\.815,69\s€/);
  });
});
