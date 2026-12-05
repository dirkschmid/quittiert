import { describe, expect, it } from "vitest";
import { formatCurrency } from "@/lib/format";
import { buildFollowUpEmail, followUpState, quoteStats } from "../follow-up";

const NOW = new Date("2026-11-22T10:00:00+01:00");
const base = { status: "OPEN", validUntil: null, sentAt: "2026-11-01T09:00:00Z", issueDate: "2026-11-01T09:00:00Z", followedUpAt: null };

describe("followUpState", () => {
  it("nur gesendete Angebote", () => {
    for (const status of ["DRAFT", "ACCEPTED", "REJECTED"]) expect(followUpState({ ...base, status, validUntil: "2026-11-23" }, NOW).due).toBe(false);
  });

  it("ab 5 Tagen vor „gültig bis“, bis zum Ablauf und danach", () => {
    expect(followUpState({ ...base, validUntil: "2026-11-28" }, NOW).due).toBe(false);
    expect(followUpState({ ...base, validUntil: "2026-11-27" }, NOW)).toMatchObject({ due: true, reason: "expiring", days: 5, text: "läuft in 5 Tagen ab" });
    expect(followUpState({ ...base, validUntil: "2026-11-23" }, NOW)).toMatchObject({ text: "läuft morgen ab" });
    expect(followUpState({ ...base, validUntil: "2026-11-22" }, NOW)).toMatchObject({ days: 0, text: "läuft heute ab" });
    expect(followUpState({ ...base, validUntil: "2026-11-21" }, NOW)).toMatchObject({ reason: "expired", days: -1, text: "seit 1 Tag abgelaufen" });
    expect(followUpState({ ...base, validUntil: "2026-11-10" }, NOW)).toMatchObject({ reason: "expired", text: "seit 12 Tagen abgelaufen" });
  });

  it("ohne „gültig bis“: 14 Tage nach dem Versand", () => {
    expect(followUpState({ ...base, sentAt: "2026-11-09T09:00:00Z" }, NOW).due).toBe(false);
    expect(followUpState({ ...base, sentAt: "2026-11-08T09:00:00Z" }, NOW)).toMatchObject({ due: true, reason: "silent", days: 14, text: "vor 14 Tagen gesendet" });
    // Ohne Versanddatum zählt das Angebotsdatum
    expect(followUpState({ ...base, sentAt: null, issueDate: "2026-10-01" }, NOW)).toMatchObject({ reason: "silent" });
  });

  it("nach dem Nachfassen ruht die Erinnerung eine Woche", () => {
    const q = { ...base, validUntil: "2026-11-24" };
    expect(followUpState({ ...q, followedUpAt: "2026-11-16T09:00:00Z" }, NOW).due).toBe(false);
    expect(followUpState({ ...q, followedUpAt: "2026-11-15T09:00:00Z" }, NOW).due).toBe(true);
  });
});

describe("buildFollowUpEmail", () => {
  const input = { number: "MD-A-0001", subject: "Website-Relaunch", salutation: "Sehr geehrte Frau Lumen,", issueDate: "2026-11-01", validUntil: "2026-11-30", gross: 4760, senderName: "Erika Beispiel", companyName: "Muster Digital", now: NOW };

  it("Sie-Form mit Nummer, Datum, Betrag und Gültigkeit", () => {
    const { subject, body } = buildFollowUpEmail(input);
    expect(subject).toBe("Nachfrage zu meinem Angebot MD-A-0001 – Website-Relaunch");
    expect(body).toContain("Sehr geehrte Frau Lumen,");
    expect(body).toContain(`am 01.11.2026 habe ich Ihnen mein Angebot MD-A-0001 für „Website-Relaunch“ über ${formatCurrency(4760)} geschickt.`);
    expect(body).toContain("Das Angebot gilt noch bis zum 30.11.2026.");
    expect(body).toMatch(/Mit freundlichen Grüßen\nErika Beispiel\nMuster Digital$/);
    expect(body).not.toMatch(/\bdu\b|\bdein/i);
  });

  it("abgelaufen: bietet Verlängerung an", () => {
    expect(buildFollowUpEmail({ ...input, validUntil: "2026-11-20" }).body).toContain("Das Angebot galt bis zum 20.11.2026. Wenn Sie weiterhin Interesse haben, verlängere ich es gerne");
  });

  it("auf Englisch für englische Angebote", () => {
    const { subject, body } = buildFollowUpEmail({ ...input, language: "EN", salutation: "" });
    expect(subject).toBe("Follow-up: Quote MD-A-0001 – Website-Relaunch");
    expect(body.startsWith("Dear Sir or Madam,")).toBe(true);
    expect(body).toContain("The quote is valid until");
    expect(body).toContain("Kind regards");
  });
});

describe("quoteStats", () => {
  const q = (status: string, gross: number, rejectionReason: string | null = null, issueDate = "2026-05-01") => ({ status, gross, rejectionReason, issueDate });

  it("Quote unter den entschiedenen, offene daneben, Entwürfe und andere Jahre nicht", () => {
    const s = quoteStats(
      [q("ACCEPTED", 1000), q("ACCEPTED", 2500.5), q("REJECTED", 800, "PRICE"), q("REJECTED", 900, "PRICE"), q("REJECTED", 400), q("OPEN", 3000), q("DRAFT", 99), q("ACCEPTED", 5000, null, "2025-12-01")],
      2026,
    );
    expect(s).toMatchObject({ decided: 5, accepted: 2, rejected: 3, open: 1, rate: 0.4, acceptedVolume: 3500.5, openVolume: 3000 });
    expect(s.reasons).toEqual([
      { key: "PRICE", label: "Preis zu hoch", count: 2 },
      { key: null, label: "Kein Grund angegeben", count: 1 },
    ]);
  });

  it("ohne Entscheidung keine Quote", () => {
    expect(quoteStats([q("OPEN", 100)], 2026)).toMatchObject({ rate: null, decided: 0, open: 1 });
  });

  it("ersetzte Fassungen zählen weder als offen noch als entschieden", () => {
    // Drei Fassungen eines Vorgangs, die letzte angenommen: 100 % statt 33 %
    const s = quoteStats([q("SUPERSEDED", 900, "PRICE"), q("SUPERSEDED", 1000), q("ACCEPTED", 1100)], 2026);
    expect(s).toMatchObject({ rate: 1, decided: 1, accepted: 1, rejected: 0, open: 0, superseded: 2 });
    expect(s.reasons).toEqual([]);
  });
});
