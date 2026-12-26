import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buttonVariants } from "../button";

/** Rote Knöpfe: Schrift auf ihrer eigenen Tönung, 4,5:1 (WCAG AA). axe sieht den Zustand mit der Maus darüber nicht. */
const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: string) => css.slice(css.search(new RegExp(`^${selector} \\{`, "m"))).split("\n}")[0];
const color = (source: string, name: string) => {
  const hex = source.match(new RegExp(`--${name}: #([0-9a-f]{6})`))![1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("Kontrast roter Knöpfe", () => {
  const tints = [...buttonVariants({ variant: "destructive" }).matchAll(/bg-destructive\/(\d+)/g)].map((m) => Number(m[1]) / 100);

  it("nutzt getönte Flächen", () => expect(tints.length).toBeGreaterThanOrEqual(2));

  it.each([":root", "\\.dark"])("%s: mindestens 4,5:1 auf Karte, Seitengrund und gedämpfter Fläche", (selector) => {
    const vars = block(selector);
    const red = color(vars, "destructive");
    for (const surface of ["card", "background", "muted"])
      for (const tint of tints) {
        const under = color(vars, surface);
        const mixed = red.map((v, i) => v * tint + under[i] * (1 - tint));
        expect(contrast(red, mixed), `${surface} bei ${tint * 100} %`).toBeGreaterThanOrEqual(4.5);
      }
  });
});
