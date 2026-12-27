import { describe, expect, it } from "vitest";
import { dunningEmail, dunningLetter } from "@/lib/dunning";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";
import { DE_DEFAULT_TEXTS_WE, templateText, voiceText } from "@/features/templates/default-texts";
import { addressLine, addressText, DEFAULT_CONDITION_BLOCKS, usesFirstPerson, WE_FORM } from "@/features/conditions/blocks";
import { buildEmail } from "../email-text";
import { buildFollowUpEmail } from "../follow-up";

/**
 * DESIGN_PRINCIPLES §6: Kundentexte per Sie. Wer allein ist, schreibt „ich“ (kein „wir“, „uns“, „unser“); Firmen
 * schreiben „wir“ (kein „ich“, „mein“, „mir“). Die Form richtet sich nach der Rechtsform in den Firmendaten.
 */
const WIR = /\b(wir|uns|unser\w*)\b/i;
const ICH = /\b(ich|mein\w*|mir|mich)\b/i;
const WE = /\b(we|us|our)\b/i;
const I = /\b(I|my|me)\b/;

const email = { number: "EM-R-20261113-0001", salutation: "Sehr geehrte Frau Muster,", subject: "Workshop", gross: 1190, open: 1190, dueDate: "2026-11-27", validUntil: "2026-12-13", iban: "DE89370400440532013000", sourceNumber: "EM-R-20260901-0001", withXml: true, senderName: "Erika Muster", companyName: "Erika Muster" };
const dunning = { invoiceNumber: "EM-R-20261001-0001", invoiceDate: "2026-10-01", originalDueDate: "2026-10-15", gross: 1190, paid: 0, open: 1190, fee: 0, earlierFees: 0, totalDue: 1190, dueDate: "2026-11-20" };
const followUp = { number: "EM-A-1", subject: "Workshop", salutation: "Guten Tag,", issueDate: "2026-10-01", validUntil: "2026-10-15", gross: 1190, senderName: "Erika Muster", companyName: "Muster GmbH", now: new Date("2026-11-01") };

/** Alle Kundentexte einer Form, deutsch und englisch getrennt */
function texts(firstPerson: boolean, informal = false) {
  const de: string[] = [];
  const en: string[] = [];
  for (const type of ["QUOTE", "INVOICE", "CANCELLATION"] as const) {
    de.push(buildEmail({ ...email, type, firstPerson, informal }).body);
    en.push(buildEmail({ ...email, type, firstPerson, language: "EN" }).body);
  }
  for (const level of [1, 2, 3] as const) {
    const l = dunningLetter({ ...dunning, level, firstPerson, informal });
    de.push(l.intro, l.closing, dunningEmail({ ...dunning, level, firstPerson, informal, salutation: "Guten Tag,", iban: null, senderName: "Erika Muster", companyName: "Erika Muster" }).body);
  }
  const f = buildFollowUpEmail({ ...followUp, firstPerson, informal });
  de.push(f.subject, f.body);
  en.push(buildFollowUpEmail({ ...followUp, firstPerson, language: "EN" }).body);
  return { de, en };
}

describe("Kundentexte: Ich-Form für Einzelne, Wir-Form für Firmen", () => {
  it("Rechtsform entscheidet: allein „ich“, Firma „wir“", () => {
    for (const f of [null, "", "Einzelunternehmen", "Freiberufler", "e. K.", "e.K.", "eingetragene Kauffrau"]) expect(usesFirstPerson(f), String(f)).toBe(true);
    for (const f of ["GmbH", "UG (haftungsbeschränkt)", "GbR", "AG", "OHG"]) expect(usesFirstPerson(f), f).toBe(false);
  });

  it("Ich-Form enthält kein „wir“", () => {
    const { de, en } = texts(true);
    for (const t of de) expect(t).not.toMatch(WIR);
    for (const t of en) expect(t).not.toMatch(WE);
    expect(buildEmail({ ...email, type: "QUOTE" }).body).toContain("Anbei sende ich Ihnen mein Angebot");
    expect(dunningLetter({ ...dunning, level: 3 }).closing).toMatch(/^Ich fordere Sie hiermit letztmalig auf/);
  });

  it("Wir-Form enthält kein „ich“", () => {
    const { de, en } = texts(false);
    for (const t of de) expect(t).not.toMatch(ICH);
    for (const t of en) expect(t).not.toMatch(I);
    expect(buildEmail({ ...email, type: "INVOICE", firstPerson: false }).body).toContain("anbei senden wir Ihnen unsere Rechnung");
  });

  it("Vorlagentexte: Standard in der Ich-Form, für Firmen in der Wir-Form, eigene Texte bleiben", () => {
    for (const k of ["quoteIntroText", "quoteClosingText", "invoiceIntroText", "invoiceClosingText"] as const) {
      expect(TEMPLATE_DEFAULTS[k] ?? "").not.toMatch(WIR);
      expect(DE_DEFAULT_TEXTS_WE[k]).not.toMatch(ICH);
      expect(voiceText(TEMPLATE_DEFAULTS[k] ?? "", false)).toBe(DE_DEFAULT_TEXTS_WE[k]);
      expect(voiceText(DE_DEFAULT_TEXTS_WE[k], true)).toBe(TEMPLATE_DEFAULTS[k]);
    }
    expect(templateText(TEMPLATE_DEFAULTS, "intro", false, "DE", "GmbH")).toBe("gerne unterbreiten wir Ihnen folgendes Angebot:");
    expect(templateText({ quoteIntroText: "Moin, hier mein Angebot:" }, "intro", false, "DE", "GmbH")).toBe("Moin, hier mein Angebot:");
  });

  it("Konditionen: Grundbestand ohne „wir“, Wir-Fassung ohne „ich“", () => {
    for (const b of DEFAULT_CONDITION_BLOCKS) expect(b.text, b.key).not.toMatch(WIR);
    for (const [key, b] of Object.entries(WE_FORM)) expect(b.text, key).not.toMatch(ICH);
  });

  /** „Sie“ am Satzanfang kann auch „die Rechnung“ meinen; dafür steht nur ein Satz in den Texten */
  const SIE = /\b(Sie|Ihnen|Ihr\w*)\b/;
  const DU = /\b(du|dir|dich|dein\w*)\b/;
  const own = (t: string) => t.replace("Sie ist zugleich eine elektronische Rechnung", "");

  it("Per Du: kein „Sie“ in E-Mails, Mahnungen und Nachfrage, per Sie kein „du“", () => {
    for (const first of [true, false]) {
      for (const t of texts(first, true).de) expect(own(t)).not.toMatch(SIE);
      for (const t of texts(first, false).de) expect(t).not.toMatch(DU);
      const zugferd = buildEmail({ ...email, type: "INVOICE", withXml: false, zugferd: true, firstPerson: first, informal: true }).body;
      expect(own(zugferd)).not.toMatch(SIE);
      expect(zugferd).toContain("Viele Grüße");
      expect(buildEmail({ ...email, type: "INVOICE", open: 500, informal: true }).body).toContain("Bitte überweise den offenen Betrag");
    }
  });

  it("Per Du: Standardtexte und Bausteine wechseln, eigene Texte bleiben", () => {
    for (const form of ["GmbH", null])
      for (const part of ["intro", "closing"] as const)
        for (const invoice of [true, false]) {
          const t = templateText(TEMPLATE_DEFAULTS, part, invoice, "DE", form, true);
          expect(t).not.toMatch(SIE);
          expect(t).not.toMatch(form ? ICH : WIR);
        }
    expect(templateText({ quoteIntroText: "Hier ist Ihr Angebot:" }, "intro", false, "DE", null, true)).toBe("Hier ist Ihr Angebot:");
    for (const { key, text } of [...DEFAULT_CONDITION_BLOCKS, ...Object.entries(WE_FORM).map(([key, b]) => ({ key, text: b.text }))]) {
      expect(addressText(text, true), key).not.toMatch(SIE);
      expect(addressText(addressText(text, true), false), key).toBe(text);
    }
    expect(addressLine("**Termine:** Bitte melden Sie sich.", true)).toBe("**Termine:** Bitte melden Sie sich.");
  });
});
