import { describe, expect, it } from "vitest";
import { findPaper, flattenLight, ocrSize, otsu, scaleBox, toGray, whitenOutside } from "../receipt-image";

/** Bild w×h mit Hintergrund `bg` und hellem Rechteck (Papier) mit dunklen Punkten (Schrift) */
function scene(w: number, h: number, bg: number, rect?: { x: number; y: number; w: number; h: number; v: number }) {
  const g = new Uint8Array(w * h).fill(bg);
  if (rect)
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) g[y * w + x] = (x * 7 + y * 3) % 23 === 0 && x > rect.x + 2 && x < rect.x + rect.w - 3 ? 30 : rect.v;
  return g;
}

describe("Bildaufbereitung für Fotos von Belegen", () => {
  it("Graustufen aus RGBA", () => {
    expect([...toGray(new Uint8Array([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255]), 3, 1)]).toEqual([255, 0, 76]);
  });

  it("Otsu trennt dunkel und hell", () => {
    const t = otsu(new Uint8Array([...Array(50).fill(40), ...Array(50).fill(220)]));
    expect(t).toBeGreaterThanOrEqual(40);
    expect(t).toBeLessThan(220);
  });

  it("findet einen langen Zettel auf dunklem Tisch, Schrift auf dem Papier stört nicht", () => {
    const paper = findPaper(scene(100, 200, 60, { x: 35, y: 10, w: 30, h: 180, v: 235 }), 100, 200);
    expect(paper?.box).toEqual({ x: 35, y: 10, w: 30, h: 180 });
    expect(paper?.left[0]).toBe(35);
    expect(paper?.right[0]).toBe(64);
  });

  it("schneidet nichts aus, wenn kein Zettel erkennbar ist", () => {
    expect(findPaper(scene(80, 80, 200), 80, 80)).toBeNull(); // einfarbig
    expect(findPaper(scene(80, 80, 60, { x: 1, y: 1, w: 78, h: 78, v: 235 }), 80, 80)).toBeNull(); // Papier füllt das Bild
    expect(findPaper(scene(80, 80, 60, { x: 40, y: 40, w: 5, h: 5, v: 235 }), 80, 80)).toBeNull(); // zu klein
    expect(findPaper(scene(80, 80, 200, { x: 20, y: 10, w: 30, h: 60, v: 215 }), 80, 80)).toBeNull(); // kaum Kontrast
  });

  it("überträgt das Rechteck aufs Original, mit Rand und in den Bildgrenzen", () => {
    expect(scaleBox({ x: 0, y: 10, w: 50, h: 100 }, 10, 600, 1500)).toEqual({ x: 0, y: 78, w: 524, h: 1044 });
    const b = scaleBox({ x: 90, y: 90, w: 10, h: 10 }, 10, 1000, 1000);
    expect(b.x + b.w).toBeLessThanOrEqual(1000);
    expect(b.y + b.h).toBeLessThanOrEqual(1000);
  });

  it("macht den Tisch neben einem schräg liegenden Zettel weiß, das Papier bleibt", () => {
    // Vorschaubild 20×4: Papier je Zeile von x=5+y bis x=12+y (schräg)
    const w = 20;
    const h = 4;
    const small = new Uint8Array(w * h).fill(50);
    for (let y = 0; y < h; y++) for (let x = 5 + y; x <= 12 + y; x++) small[y * w + x] = 230;
    const paper = findPaper(small, w, h);
    expect(paper).not.toBeNull();
    // Ausschnitt = ganzes Bild, Original doppelt so groß wie das Vorschaubild, Bild für die Erkennung ebenfalls 40×8
    const gray = new Uint8Array(40 * 8).fill(100);
    whitenOutside(gray, 40, 8, { x: 0, y: 0, w: 40, h: 8 }, 2, paper!);
    expect(gray[0]).toBe(255); // links oben: Tisch
    expect(gray[39]).toBe(255); // rechts oben: Tisch
    expect(gray[0 * 40 + 18]).toBe(100); // Mitte der ersten Papierzeile (x = 9 im Vorschaubild)
    expect(gray[7 * 40 + 24]).toBe(100); // Mitte der letzten Papierzeile (x = 12)
  });

  it("wählt die Größe für die Erkennung: Kassenzettel 1200 px breit, Seiten 2000 px, höchstens doppelt, nicht endlos hoch", () => {
    expect(ocrSize(1000, 4000)).toEqual({ w: 1200, h: 4800 });
    expect(ocrSize(3000, 4000)).toEqual({ w: 2000, h: 2667 });
    expect(ocrSize(400, 600)).toEqual({ w: 800, h: 1200 });
    expect(ocrSize(1000, 20000).h).toBeLessThanOrEqual(14000);
  });

  it("gleicht Schatten aus: Papier wird weiß, Schrift bleibt dunkel", () => {
    const w = 120;
    const h = 60;
    const g = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = 120 + Math.round(x * 0.9); // Verlauf 120…227
    for (let x = 10; x < 20; x++) g[30 * w + x] = 40; // Schrift im Schatten
    const out = flattenLight(g, w, h);
    expect(out[5 * w + 10]).toBeGreaterThan(230); // Papier im Schatten
    expect(out[5 * w + 110]).toBeGreaterThan(230); // Papier im Licht
    expect(out[30 * w + 15]).toBeLessThan(110); // Schrift
  });
});
