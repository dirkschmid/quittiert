/**
 * Absetzung für Abnutzung (AfA), linear und monatsgenau (§ 7 Abs. 1 EStG). Reine Funktionen, damit EÜR, Dashboard,
 * Rücklage und Exporte dieselben Zahlen bekommen und sich alles testen lässt.
 *
 * - Die AfA beginnt im Monat der Anschaffung bzw. Einlage; dieser Monat zählt voll (§ 7 Abs. 1 Satz 4 EStG).
 * - Jeder Monat bekommt Kosten / Nutzungsdauer in Monaten; gerundet wird auf die aufgelaufene Summe, damit Jahre und
 *   Gesamtsumme auf den Cent stimmen.
 * - Computer, Peripherie und Software: Nutzungsdauer 1 Jahr (BMF-Schreiben vom 22.02.2022); die AfA darf dann im
 *   Anschaffungsjahr voll angesetzt werden (`fullFirstYear`).
 * - Verkauf oder Entnahme: AfA bis einschließlich des Monats des Abgangs, danach nichts mehr.
 */

export type DepreciableAsset = {
  /** Anschaffung bzw. Einlage, YYYY-MM-DD */
  acquiredAt: string;
  /** Bemessungsgrundlage in Euro */
  cost: number;
  usefulLifeMonths: number;
  fullFirstYear?: boolean;
  /** Verkauf oder Entnahme, YYYY-MM-DD */
  disposedAt?: string | null;
};

export type UsefulLifePreset = { key: string; label: string; example: string; years: number; fullFirstYear?: boolean; source: string };

/**
 * Häufige Fälle für Selbstständige. Nutzungsdauern aus der amtlichen AfA-Tabelle für allgemein verwendbare
 * Anlagegüter (AfA-Tabelle AV) bzw. für Computer aus dem BMF-Schreiben. Alles andere: eigene Nutzungsdauer.
 */
export const USEFUL_LIFE_PRESETS: UsefulLifePreset[] = [
  { key: "computer", label: "Computer, Tablet, Monitor, Drucker, Software", example: "Laptop, Desktop, Bildschirm, Drucker, Betriebs- und Anwendersoftware", years: 1, fullFirstYear: true, source: "BMF-Schreiben vom 22.02.2022" },
  { key: "phone", label: "Smartphone, Handy", example: "Mobiltelefon", years: 5, source: "AfA-Tabelle AV" },
  { key: "camera", label: "Foto-, Video- und Audiotechnik", example: "Kamera, Objektiv, Mikrofon, Lautsprecher", years: 7, source: "AfA-Tabelle AV" },
  { key: "furniture", label: "Büromöbel", example: "Schreibtisch, Bürostuhl, Regal", years: 13, source: "AfA-Tabelle AV" },
  { key: "car", label: "Pkw", example: "Auto im Betriebsvermögen", years: 6, source: "AfA-Tabelle AV" },
];

export const presetOf = (key: string | null | undefined) => USEFUL_LIFE_PRESETS.find((p) => p.key === key) ?? null;

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** "YYYY-MM" eines Datums "YYYY-MM-DD" */
export const monthOf = (iso: string) => iso.slice(0, 7);

/** Monate von a bis b (a = b → 0), beides "YYYY-MM" oder "YYYY-MM-DD" */
export function monthsBetween(a: string, b: string) {
  const [ya, ma] = [Number(a.slice(0, 4)), Number(a.slice(5, 7))];
  const [yb, mb] = [Number(b.slice(0, 4)), Number(b.slice(5, 7))];
  return (yb - ya) * 12 + (mb - ma);
}

function addMonths(month: string, n: number) {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** AfA je Monat ("YYYY-MM" → Betrag), ohne Monate mit 0 */
export function monthlySchedule(a: DepreciableAsset): Map<string, number> {
  const out = new Map<string, number>();
  const cost = r2(a.cost);
  if (cost <= 0 || a.usefulLifeMonths <= 0) return out;
  const start = monthOf(a.acquiredAt);
  const last = a.disposedAt ? monthOf(a.disposedAt) : null;
  if (a.fullFirstYear) {
    if (!last || last >= start) out.set(start, cost);
    return out;
  }
  // Aufgelaufene AfA nach i Monaten = Kosten · i / n (gerundet); der Monat bekommt die Differenz. So stimmen auch
  // Jahressummen auf den Cent (1.300 € über 13 Jahre = genau 100 € je volles Jahr), und die Summe ist genau die Kosten.
  const accrued = (i: number) => r2((cost * i) / a.usefulLifeMonths);
  for (let i = 0; i < a.usefulLifeMonths; i++) {
    const m = addMonths(start, i);
    if (last && m > last) break;
    const amount = r2(accrued(i + 1) - accrued(i));
    if (amount > 0) out.set(m, amount);
  }
  return out;
}

/** AfA im Zeitraum (from/to als YYYY-MM-DD, beide einschließlich) */
export function depreciationIn(a: DepreciableAsset, from: string, to: string) {
  const [f, t] = [monthOf(from), monthOf(to)];
  let sum = 0;
  for (const [m, v] of monthlySchedule(a)) if (m >= f && m <= t) sum += v;
  return r2(sum);
}

/** AfA je Kalenderjahr */
export function yearlySchedule(a: DepreciableAsset): { year: number; amount: number; bookValueEnd: number }[] {
  const years = new Map<number, number>();
  for (const [m, v] of monthlySchedule(a)) years.set(Number(m.slice(0, 4)), r2((years.get(Number(m.slice(0, 4))) ?? 0) + v));
  let rest = r2(a.cost);
  return [...years.entries()]
    .sort(([x], [y]) => x - y)
    .map(([year, amount]) => {
      rest = r2(rest - amount);
      return { year, amount, bookValueEnd: rest };
    });
}

/** Restbuchwert am Ende des Monats von `date` (vor einem Abgang) */
export function bookValueAt(a: DepreciableAsset, date: string) {
  const until = monthOf(date);
  let done = 0;
  for (const [m, v] of monthlySchedule(a)) if (m <= until) done += v;
  return r2(a.cost - done);
}

/**
 * Einlage aus dem Privatvermögen (§ 6 Abs. 1 Nr. 5 EStG): Wurde das Gerät innerhalb der letzten drei Jahre gekauft,
 * gilt höchstens der Kaufpreis abzüglich der AfA, die bis zur Einlage angefallen wäre („fortgeführte Kosten“); ist der
 * heutige Zeitwert niedriger, gilt dieser. Ältere Geräte gehen mit dem Zeitwert ein. Die AfA läuft danach über die
 * restliche Nutzungsdauer.
 */
export function contributionValue(i: { privateCost: number; privateAcquiredAt: string; contributedAt: string; usefulLifeMonths: number; fairValue?: number | null }) {
  const elapsed = Math.max(0, monthsBetween(i.privateAcquiredAt, i.contributedAt));
  const remainingMonths = Math.max(0, i.usefulLifeMonths - elapsed);
  const continued = r2(Math.max(0, i.privateCost - (i.privateCost * Math.min(elapsed, i.usefulLifeMonths)) / i.usefulLifeMonths));
  const withinThreeYears = elapsed < 36;
  const fair = i.fairValue != null && i.fairValue >= 0 ? r2(i.fairValue) : null;
  const value = withinThreeYears ? (fair != null ? Math.min(fair, continued) : continued) : (fair ?? 0);
  return { value: remainingMonths > 0 ? value : 0, continued, remainingMonths, elapsedMonths: elapsed, withinThreeYears, needsFairValue: !withinThreeYears && fair == null };
}

/**
 * Zeile des Anlagenverzeichnisses für einen Zeitraum (Anlage AVEÜR): Wert am Anfang, Zugang, AfA, Abgang (Restbuchwert)
 * und Wert am Ende. null, wenn die Anlage im Zeitraum nicht existiert (später angeschafft oder vorher abgegangen).
 */
export function registerRow(a: DepreciableAsset, from: string, to: string) {
  if (a.acquiredAt > to) return null;
  if (a.disposedAt && a.disposedAt < from) return null;
  const before = (date: string) => {
    // Wert vor `from`: Kosten minus AfA aller Monate vor dem Startmonat
    let done = 0;
    for (const [m, v] of monthlySchedule(a)) if (m < monthOf(date)) done += v;
    return r2(a.cost - done);
  };
  const addition = a.acquiredAt >= from ? r2(a.cost) : 0;
  const start = addition ? 0 : before(from);
  const afa = depreciationIn(a, from, to);
  const disposal = a.disposedAt && a.disposedAt <= to ? bookValueAt(a, a.disposedAt) : 0;
  const end = r2(start + addition - afa - disposal);
  return { start, addition, afa, disposal, end };
}
