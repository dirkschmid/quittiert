import { formatCurrency, formatDate } from "@/lib/format";
import { docDate, docMoney, type DocLang } from "@/lib/doc-i18n";

/**
 * Angebote nachfassen: wann ein gesendetes Angebot eine Erinnerung verdient, der Nachfass-Text (Sie-Form, DE/EN),
 * Absagegründe und die Annahmequote. Rein und testbar, ohne Datenbank.
 */

/** Erinnerung ab so vielen Tagen vor „gültig bis“ */
export const FOLLOW_UP_BEFORE_DAYS = 5;
/** Ohne „gültig bis“: Erinnerung so viele Tage nach dem Versand */
export const FOLLOW_UP_AFTER_SENT_DAYS = 14;
/** Nach dem Nachfassen ruht die Erinnerung so lange */
export const FOLLOW_UP_PAUSE_DAYS = 7;

export const REJECTION_REASONS = [
  { key: "PRICE", label: "Preis zu hoch" },
  { key: "TIMING", label: "Zeitpunkt passt nicht" },
  { key: "COMPETITOR", label: "Anderer Anbieter" },
  { key: "SCOPE", label: "Umfang oder Bedarf geändert" },
  { key: "NO_ANSWER", label: "Keine Rückmeldung" },
  { key: "OTHER", label: "Anderer Grund" },
] as const;
export type RejectionReason = (typeof REJECTION_REASONS)[number]["key"];

export function isRejectionReason(v: unknown): v is RejectionReason {
  return REJECTION_REASONS.some((r) => r.key === v);
}
export function rejectionLabel(key: string | null | undefined): string | null {
  return REJECTION_REASONS.find((r) => r.key === key)?.label ?? null;
}

const berlinDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
/** Kalendertag in Berliner Zeit als fortlaufende Zahl */
function dayNumber(value: Date | string): number {
  const [y, m, d] = berlinDay.format(new Date(value)).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

export type FollowUpQuote = {
  status: string;
  validUntil: Date | string | null;
  sentAt: Date | string | null;
  issueDate: Date | string;
  followedUpAt: Date | string | null;
};

export type FollowUpState =
  | { due: false }
  | {
      due: true;
      /** expiring = läuft bald ab, expired = abgelaufen, silent = ohne Frist seit dem Versand keine Antwort */
      reason: "expiring" | "expired" | "silent";
      /** Tage bis zum Ablauf (negativ = abgelaufen) bzw. Tage seit dem Versand */
      days: number;
      text: string;
    };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Braucht ein Angebot eine Erinnerung? Nur gesendete (offene) Angebote; nach dem Nachfassen ruht sie
 * {@link FOLLOW_UP_PAUSE_DAYS} Tage. Mit „gültig bis“ ab {@link FOLLOW_UP_BEFORE_DAYS} Tagen davor (auch danach,
 * bis du es als angenommen oder abgelehnt markierst), sonst {@link FOLLOW_UP_AFTER_SENT_DAYS} Tage nach dem Versand.
 */
export function followUpState(q: FollowUpQuote, now = new Date()): FollowUpState {
  if (q.status !== "OPEN") return { due: false };
  const today = dayNumber(now);
  if (q.followedUpAt && today - dayNumber(q.followedUpAt) < FOLLOW_UP_PAUSE_DAYS) return { due: false };
  if (q.validUntil) {
    const days = dayNumber(q.validUntil) - today;
    if (days > FOLLOW_UP_BEFORE_DAYS) return { due: false };
    if (days < 0) return { due: true, reason: "expired", days, text: `seit ${plural(-days, "Tag", "Tagen")} abgelaufen` };
    return { due: true, reason: "expiring", days, text: days === 0 ? "läuft heute ab" : days === 1 ? "läuft morgen ab" : `läuft in ${days} Tagen ab` };
  }
  const days = today - dayNumber(q.sentAt ?? q.issueDate);
  if (days < FOLLOW_UP_AFTER_SENT_DAYS) return { due: false };
  return { due: true, reason: "silent", days, text: `vor ${plural(days, "Tag", "Tagen")} gesendet` };
}

export type FollowUpEmailInput = {
  number: string;
  subject: string;
  /** Anrede aus dem Render-Modell, z. B. „Sehr geehrte Frau Dr. Lumen,“ */
  salutation: string;
  issueDate: string;
  validUntil: string | null;
  gross: number;
  senderName: string;
  companyName: string;
  language?: DocLang;
  now?: Date;
  /** Ich-Form (Standard) oder Wir-Form, siehe usesFirstPerson */
  firstPerson?: boolean;
  /** Per Du statt per Sie (Ansprache des Dokuments) */
  informal?: boolean;
};

/** Freundliche Nachfrage per Sie oder Du, Ich- oder Wir-Form. Abgelaufene Angebote bekommen das Angebot zur Verlängerung. */
export function buildFollowUpEmail(i: FollowUpEmailInput): { subject: string; body: string } {
  const now = i.now ?? new Date();
  const me = i.firstPerson !== false;
  const expired = !!i.validUntil && dayNumber(i.validUntil) < dayNumber(now);
  if (i.language === "EN") {
    const what = i.subject.trim() ? ` for “${i.subject.trim()}”` : "";
    const lines = [i.salutation.trim() || "Dear Sir or Madam,", ""];
    lines.push(`${me ? "I hope you are well." : "We hope you are well."} On ${docDate("EN", i.issueDate)} ${me ? "I sent you my" : "we sent you our"} quote ${i.number}${what} amounting to ${docMoney("EN", i.gross)}, and ${me ? "I" : "we"} wanted to follow up briefly.`);
    if (i.validUntil)
      lines.push(
        expired
          ? `The quote was valid until ${docDate("EN", i.validUntil)}. If you are still interested, ${me ? "I" : "we"} will be happy to extend it or adjust it to your current needs.`
          : `The quote is valid until ${docDate("EN", i.validUntil)}.`,
      );
    lines.push("", me ? "Do you have any questions, or is there anything I should adjust? I would be glad to discuss it in a short call." : "Do you have any questions, or is there anything we should adjust? We would be glad to discuss it in a short call.", "", "Kind regards", i.senderName);
    if (i.companyName && i.companyName !== i.senderName) lines.push(i.companyName);
    return { subject: `Follow-up: Quote ${i.number}${i.subject.trim() ? ` – ${i.subject.trim()}` : ""}`, body: lines.join("\n") };
  }
  const du = !!i.informal;
  const you = du ? "dir" : "Ihnen";
  const what = i.subject.trim() ? ` für „${i.subject.trim()}“` : "";
  const lines = [i.salutation.trim() || "Guten Tag,", ""];
  lines.push(
    me
      ? `am ${formatDate(i.issueDate)} habe ich ${you} mein Angebot ${i.number}${what} über ${formatCurrency(i.gross)} geschickt. Ich wollte kurz nachfragen, wie es bei ${you} aussieht.`
      : `am ${formatDate(i.issueDate)} haben wir ${you} unser Angebot ${i.number}${what} über ${formatCurrency(i.gross)} geschickt. Wir wollten kurz nachfragen, wie es bei ${you} aussieht.`,
  );
  if (i.validUntil)
    lines.push(
      expired
        ? `Das Angebot galt bis zum ${formatDate(i.validUntil)}. Wenn ${du ? "du weiterhin Interesse hast" : "Sie weiterhin Interesse haben"}, ${me ? "verlängere ich es gerne oder passe" : "verlängern wir es gerne oder passen"} es an ${du ? "deinen" : "Ihren"} aktuellen Bedarf an.`
        : `Das Angebot gilt noch bis zum ${formatDate(i.validUntil)}.`,
    );
  lines.push("", `${du ? "Hast du" : "Haben Sie"} Fragen dazu, oder ${me ? "soll ich etwas anpassen? Gerne bespreche ich das" : "sollen wir etwas anpassen? Gerne besprechen wir das"} auch kurz telefonisch.`, "", du ? "Viele Grüße" : "Mit freundlichen Grüßen", i.senderName);
  if (i.companyName && i.companyName !== i.senderName) lines.push(i.companyName);
  return { subject: `Nachfrage zu ${me ? "meinem" : "unserem"} Angebot ${i.number}${i.subject.trim() ? ` – ${i.subject.trim()}` : ""}`, body: lines.join("\n") };
}

export type QuoteStatsInput = {
  status: string;
  issueDate: Date | string;
  gross: number;
  rejectionReason: string | null;
};

export type QuoteStats = {
  year: number;
  /** angenommen + abgelehnt */
  decided: number;
  accepted: number;
  rejected: number;
  /** noch ohne Antwort (gesendet, offen) */
  open: number;
  /** durch eine neuere Fassung ersetzt: zählen weder als offen noch als entschieden */
  superseded: number;
  /** Annahmequote unter den entschiedenen Angeboten, null ohne Entscheidung */
  rate: number | null;
  acceptedVolume: number;
  openVolume: number;
  /** Absagegründe, häufigster zuerst; „ohne Angabe“ als key null */
  reasons: { key: RejectionReason | null; label: string; count: number }[];
};

/**
 * Annahmequote eines Jahres (nach Angebotsdatum): angenommen geteilt durch entschieden. Offene Angebote zählen nicht
 * in die Quote, stehen aber daneben. Entwürfe und ersetzte Fassungen zählen gar nicht: Ein Vorgang mit mehreren
 * Fassungen zählt nur mit seiner letzten.
 */
export function quoteStats(quotes: QuoteStatsInput[], year: number): QuoteStats {
  const inYear = quotes.filter((q) => q.status !== "DRAFT" && new Date(q.issueDate).getFullYear() === year);
  const accepted = inYear.filter((q) => q.status === "ACCEPTED");
  const rejected = inYear.filter((q) => q.status === "REJECTED");
  const open = inYear.filter((q) => q.status === "OPEN");
  const decided = accepted.length + rejected.length;
  const counts = new Map<RejectionReason | null, number>();
  for (const q of rejected) {
    const key = isRejectionReason(q.rejectionReason) ? q.rejectionReason : null;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const sum = (list: QuoteStatsInput[]) => Math.round(list.reduce((s, q) => s + q.gross, 0) * 100) / 100;
  return {
    year,
    decided,
    accepted: accepted.length,
    rejected: rejected.length,
    open: open.length,
    superseded: inYear.filter((q) => q.status === "SUPERSEDED").length,
    rate: decided ? accepted.length / decided : null,
    acceptedVolume: sum(accepted),
    openVolume: sum(open),
    reasons: [...counts.entries()]
      .map(([key, count]) => ({ key, label: key ? rejectionLabel(key)! : "Kein Grund angegeben", count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
  };
}
