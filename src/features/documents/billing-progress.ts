import { calculate } from "@/lib/calc";
import { draftItemsToCalc } from "./mappers";
import { allSections, type DocumentStructure } from "./structure";
import type { DraftItem } from "./types";

/**
 * Abrechnungsstand eines Angebots je Abschnitt (Teil- und Monatsabrechnung): Stunden bzw. Tage im Kontingent und
 * schon abgerechnet, bei Pauschalen der abgerechnete Anteil. Client-sicher (Dialog), getestet.
 */
export type InvoiceLine = { section: string; quantity: number; unitCode: string; net: number };
export type SectionProgress = {
  key: string;
  /** Aufwand: Stunden oder Tage laut Angebot (bei Spannen die Obergrenze) und schon abgerechnet */
  unit: "HUR" | "DAY" | null;
  planned: number;
  billed: number;
  /** Pauschale (eine Position, Einheit pauschal): Netto laut Angebot und schon abgerechnet */
  flat: boolean;
  flatNet: number;
  flatBilled: number;
  /** Schon abgerechneter Anteil der Pauschale in Prozent (0 bis 100) */
  share: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Pauschale: Abschnitt als Pauschale angeboten oder genau eine Position „pauschal“. Zeit darauf ist immer intern. */
export const isFlatSection = (section: { mode?: string | null }, own: { unitCode: string }[]) => section.mode === "flat" || (own.length === 1 && own[0].unitCode === "LS");

/**
 * Stundensatz eines Aufwand-Abschnitts laut Angebot, für das Erfassen von Zeiten: Preis der ersten Stundenposition,
 * sonst Tagessatz ÷ 8. Dieselbe Regel wie beim Abrechnen nach Abschnitten, damit Erfassung und Rechnung übereinstimmen.
 * Ohne Stunden- oder Tagesposition (Pauschale) `null`.
 */
export function sectionHourlyRate(items: { section: string | null; unitCode: string; unitPrice: { toString(): string } }[], key: string): number | null {
  const own = items.filter((it) => it.section === key);
  const hour = own.find((it) => it.unitCode === "HUR");
  const day = hour ? undefined : own.find((it) => it.unitCode === "DAY");
  const price = hour ?? day;
  if (!price) return null;
  const n = Number(String(price.unitPrice).replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return r2(day ? n / 8 : n);
}

export function sectionProgress(structure: DocumentStructure, items: DraftItem[], invoices: { lines: InvoiceLine[] }[]): Map<string, SectionProgress> {
  const lines = calculate(draftItemsToCalc(items).map((it) => ({ ...it, estimate: false }))).lines;
  const billedLines = invoices.flatMap((inv) => inv.lines);
  const out = new Map<string, SectionProgress>();
  for (const { section } of allSections(structure)) {
    const idx = items.map((it, i) => (it.section === section.key ? i : -1)).filter((i) => i >= 0);
    const own = idx.map((i) => items[i]);
    const unit = own.some((it) => it.unitCode === "HUR") ? "HUR" : own.some((it) => it.unitCode === "DAY") ? "DAY" : null;
    const qty = (it: DraftItem) => {
      const n = Number((it.quantityMax || it.quantity).replace(/\./g, "").replace(",", "."));
      return Number.isFinite(n) ? n : 0;
    };
    const flat = isFlatSection(section, own);
    const flatNet = flat ? r2(idx.reduce((s, i) => s + lines[i].net, 0)) : 0;
    const billedHere = billedLines.filter((l) => l.section === section.key);
    const flatBilled = flat ? r2(billedHere.reduce((s, l) => s + l.net, 0)) : 0;
    out.set(section.key, {
      key: section.key,
      unit: flat ? null : unit,
      planned: unit && !flat ? r2(own.filter((it) => it.unitCode === unit).reduce((s, it) => s + qty(it), 0)) : 0,
      billed: unit && !flat ? r2(billedHere.filter((l) => l.unitCode === unit).reduce((s, l) => s + l.quantity, 0)) : 0,
      flat,
      flatNet,
      flatBilled,
      share: flat && flatNet > 0 ? Math.min(100, Math.round((flatBilled / flatNet) * 100)) : 0,
    });
  }
  return out;
}

/** Ampel für Kontingente: bis 80 % Akzent, ab 80 % Achtung, über 100 % überschritten */
export type WatchTone = "ok" | "near" | "over";
export const watchTone = (billed: number, planned: number): WatchTone => (planned <= 0 ? "ok" : billed > planned + 1e-9 ? "over" : billed >= planned * 0.8 ? "near" : "ok");
