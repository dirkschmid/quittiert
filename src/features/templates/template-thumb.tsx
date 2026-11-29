import { cn } from "@/lib/utils";
import type { TemplatePreset } from "./types";

/**
 * Stilisierte DIN-A4-Seite (64 × 90) als Wireframe einer Design-Variante – für den Picker im Layoutdesigner,
 * die Auswahlliste im Editor und „Neue Vorlage“. Markante Elemente (Farbband, getönte Leiste, Akzentstrich)
 * erscheinen in der übergebenen Primärfarbe. Papier ist immer weiß, auch im Dunkelmodus.
 */
const GRAY = "#cbd5e1";
const DARK = "#334155";

export function TemplateThumb({ preset, color, className, title }: { preset: TemplatePreset; color: string; className?: string; title?: string }) {
  const line = (x: number, y: number, w: number, fill = GRAY, h = 1.1) => <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} />;
  const lines = (x: number, y: number, widths: number[], fill = GRAY, gap = 2.4) => widths.map((w, i) => <g key={i}>{line(x, y + i * gap, w, fill)}</g>);
  const rows = (y: number, n = 3, gap = 4) =>
    Array.from({ length: n }, (_, i) => (
      <g key={i}>
        {line(7, y + i * gap, 22)}
        {line(47, y + i * gap, 10)}
      </g>
    ));

  return (
    <svg viewBox="0 0 64 90" className={cn("block h-auto w-full", className)} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect x="0.5" y="0.5" width="63" height="89" rx="2" fill="#fff" stroke="#e2e8f0" />
      {preset === "studio" && (
        <>
          {line(42, 6, 15, color, 3)}
          {lines(7, 22, [20, 16, 18])}
          {lines(40, 22, [17, 17, 17])}
          {line(7, 34, 16, color, 2.2)}
          {line(7, 41, 50, color, 0.8)}
          {rows(45)}
          {line(38, 59, 19, GRAY)}
          {line(38, 62, 19, color, 1.6)}
          {line(7, 79, 50, color, 0.5)}
          {lines(7, 82, [12, 10])}
          {lines(26, 82, [12, 10])}
          {lines(45, 82, [12, 10])}
        </>
      )}
      {preset === "editorial" && (
        <>
          {line(42, 6, 15, DARK, 3)}
          {lines(7, 22, [20, 16, 18])}
          {lines(40, 22, [17, 17, 17])}
          {line(7, 34, 22, DARK, 1.6)}
          {line(7, 39, 50, DARK, 0.5)}
          {rows(43)}
          {line(7, 58, 50, DARK, 0.5)}
          {line(38, 61, 19, DARK, 1.4)}
          {/* kurzer Akzentbalken statt Linie über die volle Breite */}
          {line(7, 78, 14, color, 1.4)}
          {lines(7, 82, [12, 10], DARK)}
          {lines(26, 82, [12, 10], DARK)}
          {lines(45, 82, [10], DARK)}
        </>
      )}
      {preset === "horizon" && (
        <>
          {line(42, 6, 15, DARK, 3)}
          {line(7, 18, 24, GRAY, 0.8)}
          {lines(7, 21, [16, 14, 15])}
          {/* Angaben in einer getönten Leiste */}
          <rect x="7" y="30" width="50" height="6" rx="1.2" fill={color} fillOpacity="0.12" />
          {[9, 19, 29, 39, 48].map((x) => (
            <g key={x}>{line(x, 31.6, 6, GRAY, 0.8)}{line(x, 33.6, 7, DARK, 0.9)}</g>
          ))}
          {line(7, 40, 16, DARK, 1.8)}
          {/* Tabellenkopf in derselben Tönung */}
          <rect x="7" y="45" width="50" height="3" rx="0.6" fill={color} fillOpacity="0.12" />
          {rows(51, 2)}
          {/* GiroCode neben der Summe */}
          <rect x="7" y="60" width="7" height="7" fill="none" stroke={DARK} strokeWidth="0.7" />
          <rect x="9" y="62" width="2" height="2" fill={DARK} />
          {lines(37, 60, [20, 20])}
          {line(37, 65, 20, DARK, 0.4)}
          {line(37, 66.5, 20, DARK, 1.3)}
          <rect x="7" y="78" width="50" height="7.5" rx="1.2" fill={color} fillOpacity="0.08" />
          {lines(10, 80, [11, 9])}
          {lines(27, 80, [11, 9])}
          {lines(44, 80, [10, 8])}
        </>
      )}
      {preset === "colorHeader" && (
        <>
          {/* schmales Farbband mit Logo darin */}
          <path d="M0.5 2.5 a2 2 0 0 1 2 -2 h59 a2 2 0 0 1 2 2 V9 H0.5 Z" fill={color} />
          {line(7, 4, 14, "#ffffff", 1.6)}
          {line(7, 16, 22, GRAY, 0.7)}
          {lines(7, 19, [16, 14, 15])}
          {lines(33, 17, [24, 24, 24])}
          {line(7, 30, 22, color, 1.6)}
          {line(7, 36, 50, color, 0.5)}
          {rows(39, 3)}
          {[42, 46, 50].map((y) => (
            <g key={y}>{line(7, y + 2.2, 50, GRAY, 0.3)}</g>
          ))}
          {lines(37, 56, [20, 20])}
          <rect x="36" y="61" width="22" height="3.6" rx="0.8" fill={color} fillOpacity="0.16" />
          {line(38, 62.3, 18, color, 1.1)}
          {lines(7, 79, [12, 10])}
          {lines(26, 79, [12, 10])}
          {lines(45, 79, [11, 9])}
          <path d="M0.5 87 H63.5 V87.5 a2 2 0 0 1 -2 2 h-59 a2 2 0 0 1 -2 -2 Z" fill={color} />
        </>
      )}
      {preset === "accentBanner" && (
        <>
          <rect x="7" y="6" width="4" height="4" rx="0.8" fill={color} />
          {line(12.5, 7.4, 10, DARK, 1.2)}
          {line(7, 18, 22, GRAY, 0.7)}
          {lines(7, 21, [16, 14, 15])}
          {lines(37, 19, [20, 20, 20])}
          {/* großer Titel mit kurzem Akzentstrich */}
          {line(7, 31, 20, DARK, 2.6)}
          {line(7, 35, 12, GRAY, 0.9)}
          {line(7, 38, 7, color, 1)}
          {line(7, 43, 50, DARK, 0.4)}
          {rows(46, 2)}
          {lines(37, 56, [20, 20])}
          {line(37, 61, 9, DARK, 1.3)}
          {line(49, 61, 8, color, 1.3)}
          {line(7, 78, 50, GRAY, 0.3)}
          {lines(7, 80.5, [12, 10], color)}
          {lines(26, 80.5, [12, 10])}
          {lines(45, 80.5, [11, 9])}
        </>
      )}
    </svg>
  );
}
