import { readableOn } from "@/lib/color";
import type { TemplateConfig, TemplateLayout } from "./types";

/**
 * Seitenaufbau der Layout-Varianten – Maße in mm und Stilregeln, die HTML-Vorschau (document-preview.tsx) und
 * PDF (pdf-document.tsx) gemeinsam nutzen, damit beide gleich umbrechen.
 *
 *  CLASSIC        Infoblock rechts neben der Anschrift (oder als Zeile darunter), Linie über der Fußzeile
 *  HORIZON        „Leiste“: Angaben in einer leicht getönten Leiste unter der Anschrift, Tabellenkopf in
 *                 derselben Tönung, GiroCode neben der Summe, Fußzeile in einer getönten Fläche
 *  COLOR_HEADER   „Kopfband“: schmales Farbband mit Logo oder Firmenname darin, Angaben rechts neben der
 *                 Anschrift, feine Linien je Position, Gesamtbetrag farbig hinterlegt, Farbkante am Seitenende
 *  ACCENT_BANNER  „Akzent“: Logo und Firmenname oben links, großer Titel mit kurzem Akzentstrich, Gesamtbetrag
 *                 in der Akzentfarbe, Fußzeile mit feiner Linie
 *
 * Die Akzentfarbe gilt in jeder Variante für den Gesamtbetrag (Linie oder Fläche und Betrag), bei „Akzent“ auch
 * für den Strich unter dem Titel.
 *
 * Die internen Schlüssel (HORIZON …) bleiben, damit gespeicherte Vorlagen ohne Migration weiterlaufen.
 */

export const NEXT_TOP_MM = 20;

/** Höhe einer Angaben-Zeile rechts neben der Anschrift (8,5 pt × 1,45 + Abstand) */
export const INFO_ROW_MM = 5.1;

/**
 * Inhaltsbeginn auf Seite 1. Bei Kopfband und Akzent wächst der Angabenblock mit der Zahl der Angaben
 * (Kundennummer, Leistungsdatum, Bestellung …), bei der Leiste kommt ab sechs Angaben eine zweite Zeile dazu.
 */
export function firstContentTopMm(t: Pick<TemplateConfig, "layout" | "infoBlockPosition">, infoRows = 3): number {
  switch (t.layout) {
    case "HORIZON":
      return LEISTE.barTop + leisteHeightMm(Math.max(0, infoRows - 1)) + 5;
    case "COLOR_HEADER":
      return Math.max(88, KOPFBAND.blockTop + infoRows * INFO_ROW_MM + 6);
    case "ACCENT_BANNER":
      return Math.max(86, AKZENT.blockTop + infoRows * INFO_ROW_MM + 6);
    default:
      // DIN 5008 Form B: Text ab 98,4 mm; wächst nur, wenn der Angabenblock rechts länger wird
      return t.infoBlockPosition === "BELOW" ? 95 : Math.max(98.4, CLASSIC_INFO.top + infoRows * CLASSIC_INFO.rowMm + 6);
  }
}

/** Klassisch: Angabenblock rechts neben der Anschrift (8,5 pt × 1,45 + 2 × 1,4 pt Abstand je Zeile) */
export const CLASSIC_INFO = { top: 50, rowMm: 5.9 };

/**
 * Leiste: Lage der Angaben-Leiste (Angaben ohne die Nummer, die im Titel steht), Größe des GiroCodes, Tönung von
 * Leiste und Tabellenkopf (Fußzeile etwas heller), Innenabstand der Fußzeile
 */
export const LEISTE = { barTop: 92, perRow: 5, rowMm: 7.5, padMm: 2, qrSize: 22, tint: 0.1, footerTint: 0.07, footerPadMm: 2.5 };
/** Höhe der Angaben-Leiste in mm für n Angaben (bis 5 je Zeile) */
export const leisteHeightMm = (n: number) => 2 * LEISTE.padMm + Math.max(1, Math.ceil(n / LEISTE.perRow)) * LEISTE.rowMm;
/** Leiste, Kopfband, Akzent: Abstand über und unter jeder Summenzeile */
export const LAYOUT_TOTALS_ROW_MM = 0.8;

/** Kopfband: Höhe des Farbbands, Anschrift und Angaben, Farbkante am Seitenende */
export const KOPFBAND = { bandHeight: 20, blockTop: 50, edgeMm: 3 };
/** Akzent: Kopfzeile, Anschrift und Angaben, Akzentstrich unter dem Titel */
export const AKZENT = { headTop: 14, blockTop: 48, barWidth: 16, barHeight: 1.2 };

/** Helle Tönung einer Hex-Farbe (Anteil 0 bis 1 auf Weiß) – als Hex, weil react-pdf kein rgba mischt */
export function tint(hex: string, amount: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return "#f3f4f6";
  const mix = (c: number) => Math.round(255 - (255 - c) * amount).toString(16).padStart(2, "0");
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}

/**
 * Akzentfarbe als Text (Gesamtbetrag): zu helle Töne werden so weit abgedunkelt, dass sie 4,5 : 1 zum Hintergrund
 * erreichen. Linien und Flächen behalten die gewählte Farbe.
 */
export const accentText = (t: Pick<TemplateConfig, "secondaryColor">, bg = "#FFFFFF") => readableOn(t.secondaryColor, bg);

/** Kopfband: Fläche hinter dem Gesamtbetrag in der Akzentfarbe */
export const grossFill = (t: Pick<TemplateConfig, "secondaryColor">) => tint(t.secondaryColor, 0.12);

export type TableLook = {
  /** Kopfzeile in Versalien */
  upper: boolean;
  headColor: (t: TemplateConfig) => string;
  /** Linien um die Kopfzeile: oben / unten (Stärke in mm, Farbe) */
  headTop: ((t: TemplateConfig) => { w: number; color: string }) | null;
  headBottom: ((t: TemplateConfig) => { w: number; color: string }) | null;
  /** Hintergrund des Tabellenkopfs (Leiste: getönt) */
  headFill: ((t: TemplateConfig) => string) | null;
  /** feine Linie unter jeder Position */
  rowLines: boolean;
  /** Bezeichnung fett */
  boldTitle: boolean;
  /** zusätzlicher Abstand über und unter jeder Position in mm (ohne Linien braucht es etwas Luft) */
  rowPad: number;
};

const HAIRLINE = "#e5e7eb";
const RULE = "#9ca3af";
const INK = "#1f2937";

export const TABLE_LOOK: Record<TemplateLayout, TableLook> = {
  CLASSIC: { upper: true, headColor: (t) => t.primaryColor, headTop: null, headBottom: (t) => ({ w: 0.5, color: t.primaryColor }), headFill: null, rowLines: true, boldTitle: false, rowPad: 0 },
  HORIZON: { upper: false, headColor: (t) => t.primaryColor, headTop: null, headBottom: null, headFill: (t) => tint(t.primaryColor, LEISTE.tint), rowLines: false, boldTitle: true, rowPad: 0.2 },
  COLOR_HEADER: { upper: false, headColor: (t) => t.primaryColor, headTop: null, headBottom: (t) => ({ w: 0.35, color: t.primaryColor }), headFill: null, rowLines: true, boldTitle: false, rowPad: 0 },
  ACCENT_BANNER: { upper: false, headColor: () => INK, headTop: null, headBottom: () => ({ w: 0.25, color: INK }), headFill: null, rowLines: false, boldTitle: true, rowPad: 0.6 },
};

export const LINE_COLORS = { HAIRLINE, RULE, INK };

/** QR-Matrix → ein SVG-Pfad (ein Quadrat je dunklem Modul), für Vorschau und PDF */
export function qrPath(matrix: boolean[][]): string {
  let d = "";
  matrix.forEach((row, y) => row.forEach((dark, x) => dark && (d += `M${x} ${y}h1v1h-1z`)));
  return d;
}

/** Zwei Buchstaben für die Logo-Kachel, wenn kein Logo hinterlegt ist („Erika Muster“ → „EM“) */
export const monogram = (name: string) =>
  name
    .replace(/\b(GmbH|UG|AG|KG|OHG|e\.\s?V\.?|mbH)\b/gi, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "•";
