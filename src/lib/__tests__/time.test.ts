import assert from "node:assert/strict";
import { describe, expect, it } from "vitest";
import { addMinutesToTime, formatClock, formatDuration, minutesBetween, parseDuration } from "../duration";
import { deriveShortCode } from "../short-code";
import { groupEntries } from "../time-billing";

describe("parseDuration", () => {
  it("versteht alle üblichen Schreibweisen", () => {
    for (const [input, expected] of [
      ["2,5h", 150], ["2.5 h", 150], ["02:30", 150], ["2:30", 150], ["90m", 90], ["90 min", 90],
      ["1h 30m", 90], ["1 Std 30 Min", 90], ["1,5", 90], ["8", 480], ["0:45", 45], ["45min", 45],
    ] as const) assert.equal(parseDuration(input), expected, input);
  });
  it("lehnt Unsinn ab", () => {
    for (const bad of ["", "abc", "2:75", "h"]) assert.equal(parseDuration(bad), null, bad);
  });
});

describe("Formatierung", () => {
  it("Dauer und Stoppuhr", () => {
    assert.equal(formatDuration(150), "2:30");
    assert.equal(formatDuration(5), "0:05");
    assert.equal(formatClock(3723), "01:02:03");
    assert.equal(minutesBetween("09:15", "11:45"), 150);
    assert.equal(minutesBetween("23:30", "00:30"), 60);
    // Ende aus Start und Dauer, auch über Mitternacht
    assert.equal(addMinutesToTime("09:00", 135), "11:15");
    assert.equal(addMinutesToTime("23:30", 60), "00:30");
    assert.equal(addMinutesToTime("kaputt", 60), "");
  });
});

describe("deriveShortCode", () => {
  it("Initialen ohne Rechtsform, Umlaute transliteriert", () => {
    assert.equal(deriveShortCode("Nordlicht Medien GmbH"), "NM");
    assert.equal(deriveShortCode("Bergmann & Söhne KG"), "BS");
    assert.equal(deriveShortCode("Hetzner"), "HET");
    assert.equal(deriveShortCode("Österreich Ölhandel AG"), "OO");
  });
  it("löst Kollisionen auf", () => {
    assert.equal(deriveShortCode("Nordlicht Medien GmbH", ["NM"]), "NM2");
    assert.equal(deriveShortCode("Neue Marke", ["NM", "NM2"]), "NM3");
  });
});

describe("groupEntries", () => {
  const entries = [
    { id: "a", description: "Wireframes", date: "2026-11-03", durationMinutes: 90, hourlyRate: 110, serviceTitle: "Konzeption", projectName: "Relaunch" },
    { id: "b", description: "Wireframes", date: "2026-11-04", durationMinutes: 60, hourlyRate: 110, serviceTitle: "Konzeption", projectName: "Relaunch" },
    { id: "c", description: "Komponenten", date: "2026-11-05", durationMinutes: 50, hourlyRate: 105, serviceTitle: "Entwicklung", projectName: "Relaunch" },
    { id: "d", description: "Hotfix", date: "2026-11-06", durationMinutes: 30, hourlyRate: 130, serviceTitle: "Entwicklung", projectName: "Wartung" },
  ];

  it("nach Leistung – getrennt nach Stundensatz, Stunden auf 2 Stellen", () => {
    const lines = groupEntries(entries, "service");
    assert.equal(lines.length, 3);
    const konzept = lines.find((l) => l.title === "Konzeption")!;
    assert.equal(konzept.quantity, 2.5);
    assert.equal(konzept.unitPrice, 110);
    assert.deepEqual(konzept.entryIds, ["a", "b"]);
    assert.match(konzept.description, /03\.11\. – 04\.11\.2026/);
    assert.match(konzept.description, /Wireframes$/); // Duplikate zusammengefasst
    assert.equal(lines.find((l) => l.unitPrice === 105)!.quantity, 0.83);
  });

  it("nach Projekt und einzeln", () => {
    assert.deepEqual(groupEntries(entries, "project").map((l) => [l.title, l.entryIds.length]), [["Relaunch", 2], ["Relaunch", 1], ["Wartung", 1]]);
    const single = groupEntries(entries, "single");
    assert.equal(single.length, 4);
    assert.equal(single[0].title, "Wireframes");
    assert.match(single[0].description, /03\.11\.2026 · Relaunch · Konzeption/);
  });
});

describe("groupEntries auf Englisch", () => {
  it("englische Texte und Datum wie auf dem Dokument", () => {
    const entries = [
      { id: "a", description: "Review", date: "2026-11-03", durationMinutes: 60, hourlyRate: 100, serviceTitle: "Consulting" },
      { id: "b", description: "", date: "2026-11-05", durationMinutes: 30, hourlyRate: 100, serviceTitle: null },
    ];
    const lines = groupEntries(entries, "service", 19, "EN");
    expect(lines.map((l) => l.title)).toEqual(["Consulting", "Other services"]);
    expect(lines[0].description).toBe("Service period on 03/11/2026\nReview");
    expect(groupEntries(entries, "single", 19, "EN")[1].title).toBe("Services");
  });
});

