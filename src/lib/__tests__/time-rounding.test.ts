import { describe, expect, it } from "vitest";
import { asRounding, roundMinutes } from "../time-rounding";

describe("Zeiten runden", () => {
  it("ohne Rundung: ganze Minuten, mindestens eine", () => {
    expect(roundMinutes(127)).toBe(127);
    expect(roundMinutes(0)).toBe(1);
  });

  it("auf 15 Minuten: auf, ab, kaufmännisch", () => {
    expect(roundMinutes(127, { step: 15, mode: "up" })).toBe(135);
    expect(roundMinutes(127, { step: 15, mode: "down" })).toBe(120);
    expect(roundMinutes(128, { step: 15, mode: "nearest" })).toBe(135);
    expect(roundMinutes(127, { step: 15, mode: "nearest" })).toBe(120);
    // Schon auf der Stufe: bleibt
    expect(roundMinutes(150, { step: 15, mode: "up" })).toBe(150);
  });

  it("ein angefangener Eintrag zählt mindestens einen Schritt, auch beim Abrunden", () => {
    expect(roundMinutes(3, { step: 15, mode: "down" })).toBe(15);
    expect(roundMinutes(3, { step: 5, mode: "nearest" })).toBe(5);
  });

  it("unbekannte Werte aus der Datenbank: keine Rundung, kaufmännisch", () => {
    expect(asRounding(null, "seitwärts")).toEqual({ step: 1, mode: "nearest" });
    expect(asRounding(10, "up")).toEqual({ step: 10, mode: "up" });
  });
});
