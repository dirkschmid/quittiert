/**
 * Dieselbe Buchung aus Datei und automatischem Abruf: Kennungen und Texte unterscheiden sich, Betrag und Konto nicht, der
 * Tag nur wenig (Zahlung oder Buchung). Jede vorhandene Buchung deckt höchstens eine neue ab, der nächste Tag zuerst,
 * damit zwei gleiche Beträge zwei Buchungen bleiben.
 */
type Entry = { date: string; amount: number; accountIban: string | null };
const MAX_DAYS = 3;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

export function alreadyCovered<T extends Entry>(fresh: T[], known: Entry[]): Set<T> {
  const pairs = fresh
    .flatMap((f) =>
      known
        .filter((k) => Math.round(k.amount * 100) === Math.round(f.amount * 100) && (!k.accountIban || !f.accountIban || k.accountIban === f.accountIban))
        .map((k) => ({ f, k, gap: Math.abs(day(f.date) - day(k.date)) })),
    )
    .filter((p) => p.gap <= MAX_DAYS)
    .sort((a, b) => a.gap - b.gap || a.f.date.localeCompare(b.f.date) || a.k.date.localeCompare(b.k.date));
  const covered = new Set<T>();
  const used = new Set<Entry>();
  for (const { f, k } of pairs) {
    if (covered.has(f) || used.has(k)) continue;
    covered.add(f);
    used.add(k);
  }
  return covered;
}
