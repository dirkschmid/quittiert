import type { VatReturn } from "./reports";

/**
 * Abgegebene Voranmeldung festhalten und mit dem heutigen Stand vergleichen.
 * Reine Funktionen: Die gemeldeten Werte werden samt Einzelposten gespeichert, damit sich später genau zeigen lässt,
 * welcher Beleg oder welche Zahlung die Abweichung verursacht.
 */
export type FiledEntry = { id: string; amount: number; title: string; date: string; href: string };
export type FiledLine = { key: string; ref: string; amount: number; tax?: number; entries: FiledEntry[] };
export type FiledSnapshot = { lines: FiledLine[]; payable: number };

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export function snapshotOf(v: Pick<VatReturn, "lines" | "payable">): FiledSnapshot {
  return {
    payable: v.payable,
    lines: v.lines.map((l) => ({
      key: l.key,
      ref: l.ref ?? "",
      amount: l.amount,
      ...(l.tax !== undefined ? { tax: l.tax } : {}),
      entries: l.entries.map((e) => ({ id: e.id, amount: e.amount, title: e.title, date: e.date, href: e.href })),
    })),
  };
}

export type LineDiff = { key: string; ref: string; filed: number; now: number; diff: number; filedTax?: number; nowTax?: number };
export type EntryChange = { lineKey: string; ref: string; kind: "neu" | "entfernt" | "geändert"; title: string; date: string; href: string; before: number | null; after: number | null };
export type FilingComparison = { changed: boolean; payableFiled: number; payableNow: number; payableDiff: number; lines: LineDiff[]; entries: EntryChange[] };

export function compareFiling(filed: FiledSnapshot, current: FiledSnapshot): FilingComparison {
  const keys = [...new Set([...filed.lines.map((l) => l.key), ...current.lines.map((l) => l.key)])];
  const lines: LineDiff[] = [];
  const entries: EntryChange[] = [];
  for (const key of keys) {
    const a = filed.lines.find((l) => l.key === key);
    const b = current.lines.find((l) => l.key === key);
    const diff = r2((b?.amount ?? 0) - (a?.amount ?? 0));
    const taxChanged = (a?.tax ?? 0) !== (b?.tax ?? 0);
    if (diff !== 0 || taxChanged) lines.push({ key, ref: (b ?? a)!.ref, filed: a?.amount ?? 0, now: b?.amount ?? 0, diff, filedTax: a?.tax, nowTax: b?.tax });
    const before = new Map((a?.entries ?? []).map((e) => [e.id, e]));
    const after = new Map((b?.entries ?? []).map((e) => [e.id, e]));
    const ref = (b ?? a)!.ref;
    for (const [id, e] of after) {
      const old = before.get(id);
      if (!old) entries.push({ lineKey: key, ref, kind: "neu", title: e.title, date: e.date, href: e.href, before: null, after: e.amount });
      else if (r2(old.amount) !== r2(e.amount)) entries.push({ lineKey: key, ref, kind: "geändert", title: e.title, date: e.date, href: e.href, before: old.amount, after: e.amount });
    }
    for (const [id, e] of before) if (!after.has(id)) entries.push({ lineKey: key, ref, kind: "entfernt", title: e.title, date: e.date, href: e.href, before: e.amount, after: null });
  }
  const payableDiff = r2(current.payable - filed.payable);
  return { changed: lines.length > 0 || payableDiff !== 0 || entries.length > 0, payableFiled: filed.payable, payableNow: current.payable, payableDiff, lines, entries };
}

const eur = (v: number) => `${Math.abs(v).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const LINE_WORDS: Record<string, string> = {
  kz81: "Umsätze zu 19 %",
  kz86: "Umsätze zu 7 %",
  kz21: "Leistungen an Firmen im EU-Ausland",
  kz60: "Umsätze mit Steuerschuld des Kunden",
  kz41: "Lieferungen an Firmen im EU-Ausland",
  kz43: "steuerfreie Umsätze",
  kz48: "steuerfreie Umsätze",
  kz87: "Umsätze zum Nullsatz",
  kz46: "Einkäufe mit Reverse Charge aus der EU",
  kz47: "Steuer auf Einkäufe mit Reverse Charge",
  kz84: "Einkäufe mit Reverse Charge von außerhalb der EU",
  kz85: "Steuer auf Einkäufe mit Reverse Charge",
  kz67: "Vorsteuer aus Reverse Charge",
  kz45: "Leistungen mit Leistungsort im Ausland",
};

/** Ein Satz für Hinweis und To-do, z. B. „Oktober 2026: 120,00 € Vorsteuer mehr als gemeldet. Korrigierte Voranmeldung nötig.“ */
export function deviationMessage(label: string, c: FilingComparison): string | null {
  if (!c.changed) return null;
  // Die größte Abweichung zuerst, Vorsteuer und Zahllast in Alltagssprache
  const top = [...c.lines].sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))[0];
  let what: string;
  if (top?.key === "kz66" && top.diff !== 0) what = `${eur(top.diff)} Vorsteuer ${top.diff > 0 ? "mehr" : "weniger"} als gemeldet`;
  else if (top && top.diff !== 0) what = `${LINE_WORDS[top.key] ?? top.ref} ${eur(top.diff)} ${top.diff > 0 ? "höher" : "niedriger"} als gemeldet`;
  else if (c.payableDiff !== 0) what = `Zahllast ${eur(c.payableDiff)} ${c.payableDiff > 0 ? "höher" : "niedriger"} als gemeldet`;
  else what = "einzelne Posten haben sich geändert, die Summen stimmen noch";
  const needsCorrection = c.payableDiff !== 0 || c.lines.some((l) => l.diff !== 0);
  return `${label}: ${what}.${needsCorrection ? " Korrigierte Voranmeldung nötig." : ""}`;
}

/** Liegt ein Datum (JJJJ-MM-TT) in einem gemeldeten Zeitraum? Liefert die Bezeichnung des Zeitraums. */
export function filedPeriodOf(date: string | null | undefined, filings: { from: string; to: string; label: string }[]): string | null {
  if (!date) return null;
  const d = date.slice(0, 10);
  return filings.find((f) => d >= f.from && d <= f.to)?.label ?? null;
}
