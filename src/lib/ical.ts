import { APP_NAME } from "@/lib/brand";

/**
 * Kalender im iCalendar-Format (RFC 5545) für ein Abo in Kalender-Apps. Nur ganztägige Termine, optional mit
 * Erinnerung. Rein und testbar: keine Datenbank, keine Uhrzeit außer `now`.
 */

export type CalendarEvent = {
  /** Stabil über alle Abrufe, damit Kalender-Apps Termine aktualisieren statt doppelt anzulegen */
  uid: string;
  /** Ganztägig, YYYY-MM-DD */
  date: string;
  summary: string;
  description?: string;
  url?: string;
  /** Erinnerung so viele Tage vorher um 9 Uhr; ohne Angabe keine */
  remindDaysBefore?: number;
};

/** Text-Werte: Backslash, Semikolon, Komma und Zeilenumbruch maskieren (RFC 5545, 3.3.11) */
export const escapeText = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Zeilen über 75 Byte falten (RFC 5545, 3.1), ohne ein UTF-8-Zeichen zu zerschneiden */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    // erste Zeile 75 Byte, Folgezeilen 74 (plus das führende Leerzeichen)
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compactDate = (iso: string) => iso.slice(0, 10).replace(/-/g, "");
function nextDay(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function buildCalendar({ name, events, now = new Date() }: { name: string; events: CalendarEvent[]; now?: Date }): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${APP_NAME}//Buchhaltung//DE`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-WR-TIMEZONE:Europe/Berlin",
    // Kalender-Apps fragen damit etwa alle 6 Stunden neu an
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeText(e.uid)}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${compactDate(e.date)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(e.date))}`,
      `SUMMARY:${escapeText(e.summary)}`,
      "TRANSP:TRANSPARENT",
    );
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    if (e.remindDaysBefore != null) {
      // Ganztägig beginnt um 0 Uhr: -P{n}DT15H heißt am Vortag um 9 Uhr (bei n = 1)
      const days = Math.max(0, e.remindDaysBefore - 1);
      lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(e.summary)}`, `TRIGGER:-P${days}DT15H`, "END:VALARM");
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
