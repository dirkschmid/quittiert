import { formatDate } from "@/lib/format";
import type { Todo } from "./types";

type Ref = { id: string; label: string };

export type TodoInput = {
  overdue: { count: number; total: number; first: Ref | null };
  drafts: { count: number; total: number; first: Ref | null };
  inboxCount: number;
  /** Belege mit Klärungsbedarf (nicht verbucht) */
  clarifyCount?: number;
  /** Abbuchungen im Bankabgleich ohne zugeordneten Beleg */
  bankWithoutReceipt?: { count: number; total: number };
  /** Gemeldete Voranmeldungen, die heute abweichen */
  corrections?: { message: string; href: string }[];
  /** Angebote, bei denen sich Nachfassen lohnt (läuft bald ab, abgelaufen, lange keine Antwort) */
  followUps?: { count: number; total: number; first: { id: string; label: string; text: string; expired: boolean } | null };
  /** Abschläge laut Zahlungsplan, deren Datum erreicht ist und die noch nicht gestellt sind (Summe netto) */
  downPayments?: { count: number; total: number; first: { id: string; label: string; text: string } | null };
  /** Fällige wiederkehrende Rechnungen (noch nicht erzeugt) */
  recurringDue?: number;
  /** null bei Kleinunternehmern: keine Voranmeldung. `href` öffnet die Voranmeldung genau dieses Zeitraums. */
  vat: { payable: number; period: string; dueDate: string; href?: string } | null;
  /** Wochenlimit abgerechneter Stunden (Nebentätigkeit); null = kein Limit hinterlegt */
  weeklyLimit?: { used: number; limit: number; week: number; level: "ok" | "near" | "over" } | null;
  /** Externe Sicherung fehlt oder ist veraltet; null/fehlt = alles in Ordnung (oder Alarm aus) */
  backup?: { level: "stale" | "never"; ageDays: number | null } | null;
  now: Date;
};

const DAY = 24 * 60 * 60 * 1000;

const detailOf = (first: Ref | null, count: number) => (first ? `${first.label}${count > 1 ? " und weitere" : ""}` : "");
const hrefOf = (first: Ref | null, count: number) => (count === 1 && first ? `/rechnungen/${first.id}` : "/rechnungen");

/**
 * Block „Heute zu tun“: nur, was Handeln verlangt, nach Dringlichkeit sortiert
 * (überfällig, Belege prüfen, fällige Abos, Wochenlimit, Sicherung, Entwürfe festschreiben, USt-Voranmeldung).
 */
export function buildTodos({ overdue, drafts, inboxCount, clarifyCount = 0, recurringDue = 0, followUps, downPayments, corrections = [], bankWithoutReceipt, vat, weeklyLimit, backup, now }: TodoInput): Todo[] {
  const todos: Todo[] = [];

  // Abweichung von einer abgegebenen Voranmeldung: steht ganz oben, weil eine Frist dranhängt
  for (const c of corrections)
    todos.push({ id: "correction", tone: "overdue", title: "Korrigierte Voranmeldung nötig", detail: c.message, amount: null, actionLabel: "Ansehen", href: c.href });

  if (overdue.count > 0)
    todos.push({
      id: "overdue",
      tone: "overdue",
      title: overdue.count === 1 ? "Eine Rechnung ist überfällig" : `${overdue.count} Rechnungen sind überfällig`,
      detail: detailOf(overdue.first, overdue.count),
      amount: overdue.total,
      actionLabel: "Ansehen",
      href: hrefOf(overdue.first, overdue.count),
    });

  if (inboxCount > 0)
    todos.push({
      id: "inbox",
      tone: "open",
      title: inboxCount === 1 ? "Ein Beleg wartet auf Prüfung" : `${inboxCount} Belege warten auf Prüfung`,
      detail: "Erst geprüfte Belege zählen bei Ausgaben und Vorsteuer mit.",
      amount: null,
      actionLabel: "Prüfen",
      href: "/belege?status=inbox",
    });

  if (clarifyCount > 0)
    todos.push({
      id: "clarify",
      tone: "neutral",
      title: clarifyCount === 1 ? "Ein Beleg wartet auf Klärung" : `${clarifyCount} Belege warten auf Klärung`,
      detail: clarifyCount === 1 ? "Zählt erst nach dem Verbuchen in deinen Zahlen." : "Zählen erst nach dem Verbuchen in deinen Zahlen.",
      amount: null,
      actionLabel: "Klären",
      href: "/belege?status=klaerung",
    });

  if (bankWithoutReceipt && bankWithoutReceipt.count > 0)
    todos.push({
      id: "bank",
      tone: "neutral",
      title: bankWithoutReceipt.count === 1 ? "Eine Abbuchung ohne Beleg" : `${bankWithoutReceipt.count} Abbuchungen ohne Beleg`,
      detail: "Beleg hochladen oder als privat ignorieren.",
      amount: bankWithoutReceipt.total,
      actionLabel: "Zum Bankabgleich",
      href: "/bankabgleich",
    });

  if (recurringDue > 0)
    todos.push({
      id: "recurring",
      tone: "open",
      title: recurringDue === 1 ? "Eine Abo-Rechnung ist fällig" : `${recurringDue} Abo-Rechnungen sind fällig`,
      detail: "Erzeugen, prüfen und festschreiben.",
      amount: null,
      actionLabel: "Ansehen",
      href: "/rechnungen/abos",
    });

  if (followUps && followUps.count > 0 && followUps.first) {
    const one = followUps.count === 1;
    todos.push({
      id: "followup",
      tone: followUps.first.expired ? "open" : "neutral",
      title: one ? "Angebot nachfassen" : `${followUps.count} Angebote nachfassen`,
      detail: `${followUps.first.label} · ${followUps.first.text}${one ? "" : " und weitere"}`,
      amount: followUps.total,
      actionLabel: "Nachfassen",
      href: one ? `/angebote/${followUps.first.id}?nachfassen=1` : "/angebote",
    });
  }

  if (downPayments && downPayments.count > 0 && downPayments.first) {
    const one = downPayments.count === 1;
    todos.push({
      id: "downpayment",
      tone: "open",
      title: one ? "Abschlag stellen" : `${downPayments.count} Abschläge stellen`,
      detail: `${downPayments.first.label} · ${downPayments.first.text}${one ? "" : " und weitere"}`,
      amount: downPayments.total,
      actionLabel: "Abschlag stellen",
      href: `/angebote/${downPayments.first.id}#zahlungsplan`,
    });
  }

  // Nur bei Handlungsbedarf: ab 75 % des Wochenlimits, über dem Limit rot
  if (weeklyLimit && weeklyLimit.level !== "ok") {
    const fmt = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 2 });
    todos.push({
      id: "hours",
      tone: weeklyLimit.level === "over" ? "overdue" : "open",
      title: weeklyLimit.level === "over" ? "Wochenlimit überschritten" : "Wochenlimit fast erreicht",
      detail: `${fmt(weeklyLimit.used)} von ${fmt(weeklyLimit.limit)} h abgerechnet in KW ${weeklyLimit.week}`,
      amount: null,
      actionLabel: "Zeiterfassung",
      href: "/zeiterfassung",
    });
  }

  // Alarm: Ohne Kopie außerhalb des Servers sind Rechnungen und Belege bei einem Ausfall weg
  if (backup)
    todos.push({
      id: "backup",
      tone: "overdue",
      title:
        backup.level === "never" ? "Noch keine Sicherung außerhalb des Servers" : `Letzte Sicherung vor ${backup.ageDays ?? "?"} Tagen`,
      detail:
        backup.level === "never"
          ? "Lade eine Sicherung herunter oder lass die automatische Sicherung einrichten."
          : "Die automatische Sicherung läuft nicht. Lade eine Sicherung herunter und sag Bescheid, wer deine App betreut.",
      amount: null,
      actionLabel: "Sicherung",
      href: "/einstellungen/system",
    });

  if (drafts.count > 0)
    todos.push({
      id: "drafts",
      tone: "neutral",
      title:
        drafts.count === 1 ? "Rechnungsentwurf wartet auf Festschreiben" : `${drafts.count} Rechnungsentwürfe warten auf Festschreiben`,
      detail: detailOf(drafts.first, drafts.count),
      amount: drafts.total,
      actionLabel: "Öffnen",
      href: hrefOf(drafts.first, drafts.count),
    });

  if (vat) {
    const daysLeft = (new Date(vat.dueDate).getTime() - now.getTime()) / DAY;
    todos.push({
      id: "vat",
      // Kurz vor der Frist rückt die Voranmeldung optisch auf
      tone: daysLeft <= 7 ? "open" : "neutral",
      title: `USt-Voranmeldung bis ${formatDate(vat.dueDate)}`,
      detail: `${vat.payable < 0 ? "Vorsteuer-Erstattung" : "Zahllast"} ${vat.period}, geschätzt`,
      amount: Math.abs(vat.payable),
      actionLabel: "Zur Voranmeldung",
      href: vat.href ?? "/berichte",
    });
  }

  return todos;
}
