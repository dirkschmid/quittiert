/**
 * Zuordnung von Bankumsätzen zu offenen Rechnungen (Eingänge, amount > 0) und
 * offenen Ausgabenbelegen (Ausgänge, amount < 0).
 *
 * Trefferstufen (confidence):
 *   100  Rechnungs-/Belegnummer im Verwendungszweck UND Betrag = offener Betrag
 *    80  Betrag = offener Betrag UND Name des Auftraggebers/Empfängers ähnelt Kunde/Lieferant
 *    70  Nummer im Verwendungszweck, Betrag kleiner → Teilzahlung (nur Rechnungen)
 *    60  Nummer im Verwendungszweck, Betrag größer → Überzahlung / Betrag weicht ab
 *    50  Name ähnlich, Betrag kleiner → Teilzahlung (nur Rechnungen)
 *    40  nur der Betrag passt
 * Rein fachlich, ohne Datenbankzugriff – testbar und unabhängig vom Import.
 */

export type IncomingTransaction = {
  amount: number; // + Eingang, − Ausgang
  date: string; // YYYY-MM-DD
  purpose: string;
  counterpartyName?: string | null;
  counterpartyIban?: string | null;
};

export type MatchTarget = {
  type: "INVOICE" | "RECEIPT";
  id: string;
  number: string | null; // Rechnungs- bzw. Belegnummer
  name: string; // Kunde bzw. Lieferant
  gross: number;
  open: number; // noch offener Betrag (positiv)
  date: string; // Rechnungs-/Belegdatum
  /** IBAN des Lieferanten (aus einer E-Rechnung) – zählt wie ein Namenstreffer */
  iban?: string | null;
};

/** Rückwärtskompatibel (Phase 8): offene Rechnung */
export type OpenInvoice = { id: string; number: string; buyerName: string; gross: number; open: number; issueDate: string };

export type MatchKind = "FULL" | "PARTIAL" | "OVERPAY";

export type MatchSuggestion = {
  target: MatchTarget;
  /** Abwärtskompatible Kurzfelder */
  invoiceId: string;
  number: string;
  kind: MatchKind;
  confidence: number;
  /** = confidence (Phase-8-API) */
  score: number;
  amount: number; // Buchungsbetrag (positiv)
  remaining: number; // offener Rest nach Verbuchung
  reasons: string[];
  /** Weitere Vorschläge mit gleicher Trefferstufe → nicht automatisch bestätigen */
  ambiguous: boolean;
};

const fold = (s: string) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFD").replace(/[̀-ͯ]/g, "");
const compact = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");

const LEGAL = /\b(gmbh|ag|kg|ug|mbh|ohg|gbr|ek|e\s?k|se|co|partg|ltd|inc|haftungsbeschraenkt|und)\b/g;
/** Zu allgemeine Wörter erzeugen Scheintreffer beim Namensabgleich */
const GENERIC = new Set(["laden", "shop", "store", "service", "services", "handel", "gruppe", "group", "deutschland", "germany", "europe", "online", "sumup", "paypal", "zahlung", "rechnung"]);
export const nameTokens = (s: string) =>
  fold(s)
    .replace(LEGAL, " ")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !GENERIC.has(t));

/** Namensähnlichkeit 0..1: Anteil gemeinsamer Wortteile bezogen auf den kürzeren Namen; Teilstring-Treffer = 1. */
export function nameSimilarity(a: string | null | undefined, b: string | null | undefined): number {
  if (!a || !b) return 0;
  const ca = compact(a.replace(LEGAL, ""));
  const cb = compact(b.replace(LEGAL, ""));
  if (ca.length >= 5 && cb.length >= 5 && (ca.includes(cb) || cb.includes(ca))) return 1;
  const ta = new Set(nameTokens(a));
  const tb = new Set(nameTokens(b));
  if (!ta.size || !tb.size) return 0;
  const common = [...ta].filter((t) => tb.has(t) || [...tb].some((u) => u.length >= 5 && t.length >= 5 && (u.startsWith(t) || t.startsWith(u)))).length;
  return common / Math.min(ta.size, tb.size);
}

/** Nummer im Verwendungszweck – robust gegen Leer-/Bindestriche, kurze Nummern nur als ganzes Wort. */
export function numberInPurpose(number: string | null | undefined, purpose: string): boolean {
  if (!number) return false;
  const n = compact(number);
  if (n.length < 4) return false;
  if (n.length >= 6) return compact(purpose).includes(n);
  const escaped = number.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^A-Za-z0-9])${escaped}($|[^A-Za-z0-9])`, "i").test(purpose);
}

const cents = (v: number) => Math.round(v * 100);
const SIMILAR = 0.5;

export function suggestMatches(tx: IncomingTransaction, targets: (MatchTarget | OpenInvoice)[], limit = 5): MatchSuggestion[] {
  if (!tx.amount) return [];
  const incoming = tx.amount > 0;
  const abs = Math.abs(tx.amount);
  const out: Omit<MatchSuggestion, "ambiguous">[] = [];

  for (const raw of targets) {
    const t: MatchTarget = "type" in raw ? raw : { type: "INVOICE", id: raw.id, number: raw.number, name: raw.buyerName, gross: raw.gross, open: raw.open, date: raw.issueDate };
    if (t.open <= 0) continue;
    if (incoming !== (t.type === "INVOICE")) continue; // Eingänge ↔ Rechnungen, Ausgänge ↔ Belege

    const numberHit = numberInPurpose(t.number, tx.purpose);
    const diff = cents(abs) - cents(t.open);
    const amountEqual = Math.abs(diff) <= 1;
    const similarity = Math.max(nameSimilarity(tx.counterpartyName, t.name), tx.counterpartyName ? 0 : nameSimilarity(tx.purpose, t.name));
    const ibanHit = !!t.iban && !!tx.counterpartyIban && t.iban.replace(/\s/g, "").toUpperCase() === tx.counterpartyIban.replace(/\s/g, "").toUpperCase();
    const nameHit = similarity >= SIMILAR || ibanHit;
    const label = t.type === "INVOICE" ? "Rechnungsnummer" : "Belegnummer";
    const reasons: string[] = [];
    if (numberHit) reasons.push(`${label} ${t.number} im Verwendungszweck`);
    if (amountEqual) reasons.push(t.open === t.gross ? "Betrag stimmt exakt" : "Betrag = offener Restbetrag");
    if (ibanHit) reasons.push("IBAN stimmt mit der E-Rechnung überein");
    else if (nameHit) reasons.push(`${incoming ? "Auftraggeber" : "Empfänger"} ähnelt „${t.name}“`);

    let confidence = 0;
    let kind: MatchKind = "FULL";
    if (numberHit && amountEqual) confidence = 100;
    else if (amountEqual && nameHit) confidence = 80;
    else if (numberHit && diff < 0 && t.type === "INVOICE") {
      confidence = 70;
      kind = "PARTIAL";
    } else if (numberHit && diff > 0) {
      confidence = 60;
      kind = "OVERPAY";
      reasons.push(t.type === "INVOICE" ? "Betrag übersteigt den offenen Rest" : "Betrag weicht vom Beleg ab");
    } else if (nameHit && diff < 0 && t.type === "INVOICE") {
      confidence = 50;
      kind = "PARTIAL";
    } else if (amountEqual) confidence = 40;
    if (!confidence) continue;
    if (kind === "PARTIAL") reasons.push(`Teilzahlung – offen bleiben ${((cents(t.open) - cents(abs)) / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`);

    // Zahlungseingang deutlich vor dem Rechnungsdatum ist unplausibel (bei Belegen üblich: Kartenzahlung vor Rechnung)
    if (t.type === "INVOICE" && tx.date < shift(t.date, -3)) {
      confidence -= 20;
      reasons.push("Zahlung liegt vor dem Rechnungsdatum");
    }

    out.push({
      target: t,
      invoiceId: t.id,
      number: t.number ?? "",
      kind,
      confidence,
      score: confidence,
      amount: abs,
      remaining: Math.max(0, (cents(t.open) - cents(abs)) / 100),
      reasons,
    });
  }

  const sorted = out.sort((a, b) => b.confidence - a.confidence);
  return sorted.slice(0, limit).map((s, i) => ({
    ...s,
    ambiguous: sorted.some((o, j) => j !== i && o.confidence === s.confidence),
  }));
}

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
