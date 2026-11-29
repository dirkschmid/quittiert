/** WCAG 2.x Kontrastverhältnis zweier Hex-Farben. */
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrastRatio(a: string, b: string) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Mischt eine Hex-Farbe mit Schwarz (Anteil 0 bis 1) */
function darken(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - amount)).toString(16).padStart(2, "0"));
  return `#${ch.join("")}`.toUpperCase();
}

/**
 * Dieselbe Farbe, so weit abgedunkelt, dass sie als Text mindestens `min` : 1 zum Hintergrund erreicht
 * (WCAG AA für normalen Text: 4,5). Ungültige Werte kommen unverändert zurück.
 */
export function readableOn(hex: string, bg = "#FFFFFF", min = 4.5) {
  if (!/^#[0-9a-f]{6}$/i.test(hex) || !/^#[0-9a-f]{6}$/i.test(bg)) return hex;
  if (contrastRatio(hex, bg) >= min) return hex;
  for (let step = 1; step <= 20; step++) {
    const c = darken(hex, step * 0.05);
    if (contrastRatio(c, bg) >= min) return c;
  }
  return "#000000";
}
