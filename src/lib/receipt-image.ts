/**
 * Aufbereitung fotografierter Belege für die Texterkennung, ohne Browser-Abhängigkeit (Graustufen als Uint8Array):
 *
 * 1. Papier finden: auf einem kleinen Vorschaubild hell gegen dunkel trennen (Otsu) und die größte helle Fläche nehmen.
 *    Liegt der Zettel auf einem hellen Tisch oder füllt er das Bild, bleibt das ganze Foto.
 * 2. Ausschneiden mit etwas Rand.
 * 3. Schatten und ungleichmäßiges Licht ausgleichen: jedes Pixel durch die Helligkeit seiner Umgebung teilen.
 * 4. Skalieren auf eine Breite, bei der die Schrift für Tesseract gut lesbar ist, auch bei sehr langen Kassenzetteln.
 *
 * Das Original bleibt unverändert gespeichert (GoBD); aufbereitet wird nur das Bild für die Erkennung.
 */

export type Box = { x: number; y: number; w: number; h: number };
/** Papier im Vorschaubild: Rechteck und je Zeile die linke und rechte Kante (Zettel sind konvex, das reicht als Umriss) */
export type Paper = { box: Box; left: Int32Array; right: Int32Array };

/** Graustufen (Luminanz) aus RGBA-Pixeln, etwa aus `getImageData` */
export function toGray(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return out;
}

/** Schwelle nach Otsu: trennt die Helligkeiten in zwei Gruppen mit größtmöglichem Abstand */
export function otsu(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of gray) hist[v]++;
  const total = gray.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let threshold = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

/**
 * Größte helle, zusammenhängende Fläche im (kleinen) Graustufenbild als Rechteck, oder null, wenn kein Zettel
 * erkennbar ist: Fläche zu klein (unter 4 %), fast das ganze Bild (über 92 %) oder kaum Unterschied zwischen hell und dunkel.
 */
export function findPaper(gray: Uint8Array, w: number, h: number): Paper | null {
  const t = otsu(gray);
  // Kaum Kontrast zwischen Papier und Umgebung: nichts ausschneiden
  let bright = 0;
  let dark = 0;
  let nb = 0;
  for (const v of gray) {
    if (v > t) {
      bright += v;
      nb++;
    } else dark += v;
  }
  if (!nb || nb === gray.length || bright / nb - dark / (gray.length - nb) < 40) return null;

  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let best: (Box & { area: number; label: number }) | null = null;
  const label = new Int32Array(w * h);
  let next = 0;
  for (let start = 0; start < gray.length; start++) {
    if (seen[start] || gray[start] <= t) continue;
    next++;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    let area = 0;
    let x0 = w;
    let y0 = h;
    let x1 = 0;
    let y1 = 0;
    while (top) {
      const p = stack[--top];
      label[p] = next;
      area++;
      const x = p % w;
      const y = (p - x) / w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      // 4er-Nachbarschaft
      const visit = (q: number) => {
        if (!seen[q] && gray[q] > t) {
          seen[q] = 1;
          stack[top++] = q;
        }
      };
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (y > 0) visit(p - w);
      if (y < h - 1) visit(p + w);
    }
    if (!best || area > best.area) best = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, area, label: next };
  }
  if (!best) return null;
  const share = (best.w * best.h) / (w * h);
  if (best.area / (w * h) < 0.04 || share > 0.92) return null;
  const box = { x: best.x, y: best.y, w: best.w, h: best.h };
  const left = new Int32Array(box.h).fill(-1);
  const right = new Int32Array(box.h).fill(-1);
  for (let y = 0; y < box.h; y++) {
    const row = (box.y + y) * w;
    for (let x = box.x; x < box.x + box.w; x++) {
      if (label[row + x] !== best.label) continue;
      if (left[y] < 0) left[y] = x;
      right[y] = x;
    }
  }
  return { box, left, right };
}

/**
 * Alles außerhalb des Papiers weiß machen (Tisch in den Ecken eines schräg liegenden Zettels), damit die Erkennung
 * dort keine Zeichen sieht. `crop` und das Bild sind in Originalkoordinaten verkleinert auf w×h, `factor` rechnet
 * Vorschaubild in Original um.
 */
export function whitenOutside(gray: Uint8Array, w: number, h: number, crop: Box, factor: number, paper: Paper): void {
  const sx = crop.w / w / factor;
  const sy = crop.h / h / factor;
  // Eine Spur innerhalb der Kante schneiden: Die Kante selbst ist nach dem Lichtausgleich ein dunkler Strich,
  // Kassenzettel haben dort ohnehin Rand ohne Text
  const slack = -1.5;
  for (let y = 0; y < h; y++) {
    const row = Math.floor(crop.y / factor + y * sy) - paper.box.y;
    const ok = row >= 0 && row < paper.box.h && paper.left[row] >= 0;
    const l = ok ? paper.left[row] - slack : 0;
    const r = ok ? paper.right[row] + slack : -1;
    for (let x = 0; x < w; x++) {
      const xs = crop.x / factor + x * sx;
      if (xs < l || xs > r) gray[y * w + x] = 255;
    }
  }
}

/** Rechteck aus dem Vorschaubild auf das Original übertragen, mit Rand, innerhalb der Bildgrenzen */
export function scaleBox(box: Box, factor: number, maxW: number, maxH: number, margin = 0.02): Box {
  const mx = Math.round(box.w * factor * margin) + 2;
  const my = Math.round(box.h * factor * margin) + 2;
  const x = Math.max(0, Math.floor(box.x * factor) - mx);
  const y = Math.max(0, Math.floor(box.y * factor) - my);
  return { x, y, w: Math.min(maxW - x, Math.ceil(box.w * factor) + 2 * mx), h: Math.min(maxH - y, Math.ceil(box.h * factor) + 2 * my) };
}

/** Breite des Bildes für die Erkennung: Kassenzettel rund 1200 px, A4 und breite Belege bis 2000 px, nie mehr als doppelt vergrößert */
export function ocrSize(w: number, h: number): { w: number; h: number } {
  const target = h / w >= 1.8 ? 1200 : 2000;
  const scale = Math.min(target / w, 2);
  // Sehr lange Zettel: Höhe begrenzen (Speicher, Browser-Grenzen für Canvas)
  const capped = Math.min(scale, 14000 / h);
  return { w: Math.max(1, Math.round(w * capped)), h: Math.max(1, Math.round(h * capped)) };
}

/**
 * Licht ausgleichen: Pixel durch den Mittelwert ihrer Umgebung teilen (Box-Filter über ein Summenbild), danach
 * Kontrast strecken. Hintergrund wird weiß, Schrift dunkel, Schatten und Verläufe verschwinden weitgehend.
 */
export function flattenLight(gray: Uint8Array, w: number, h: number): Uint8Array {
  const r = Math.max(8, Math.round(Math.min(w, h) / 24));
  const W = w + 1;
  const sum = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x];
      sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row;
    }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const ya = Math.max(0, y - r);
    const yb = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const xa = Math.max(0, x - r);
      const xb = Math.min(w, x + r + 1);
      const mean = (sum[yb * W + xb] - sum[ya * W + xb] - sum[yb * W + xa] + sum[ya * W + xa]) / ((yb - ya) * (xb - xa));
      // Schrift ist dunkler als ihre Umgebung; leicht überhöht, damit Papier sicher weiß wird
      const v = (gray[y * w + x] / Math.max(mean, 1)) * 255 * 1.08;
      out[y * w + x] = v > 255 ? 255 : v;
    }
  }
  return stretch(out);
}

/** Kontrast strecken: 1 % dunkelste Pixel schwarz, hellste weiß */
function stretch(gray: Uint8Array): Uint8Array {
  const hist = new Array<number>(256).fill(0);
  for (const v of gray) hist[v]++;
  const cut = gray.length * 0.01;
  let lo = 0;
  for (let acc = 0; lo < 255 && (acc += hist[lo]) < cut; lo++);
  const hi = 255;
  if (hi - lo < 20) return gray;
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const v = ((gray[i] - lo) * 255) / (hi - lo);
    out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return out;
}
