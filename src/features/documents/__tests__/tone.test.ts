import { describe, expect, it } from "vitest";
import { dunningEmail, dunningLetter } from "@/lib/dunning";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";
import { buildEmail } from "../email-text";

/** DESIGN_PRINCIPLES §6: Kundentexte per Sie in der Ich-Form – kein „wir“, „uns“, „unser“. */
const WIR = /\b(wir|uns|unser\w*)\b/i;

describe("Ich-Form in allen Kundentexten", () => {
  const email = { number: "EM-R-20261113-0001", salutation: "Sehr geehrte Frau Muster,", subject: "Workshop", gross: 1190, open: 1190, dueDate: "2026-11-27", validUntil: "2026-12-13", iban: "DE89370400440532013000", sourceNumber: "EM-R-20260901-0001", withXml: true, senderName: "Erika Muster", companyName: "Erika Muster" };

  it("Vorlagen-Standardtexte", () => {
    for (const text of [TEMPLATE_DEFAULTS.quoteIntroText, TEMPLATE_DEFAULTS.quoteClosingText, TEMPLATE_DEFAULTS.invoiceIntroText, TEMPLATE_DEFAULTS.invoiceClosingText]) expect(text).not.toMatch(WIR);
    expect(TEMPLATE_DEFAULTS.quoteIntroText).toBe("gerne unterbreite ich Ihnen folgendes Angebot:");
  });

  it("E-Mail-Texte für Angebot, Rechnung und Storno", () => {
    for (const type of ["QUOTE", "INVOICE", "CANCELLATION"] as const) {
      const m = buildEmail({ ...email, type });
      expect(m.body, type).not.toMatch(WIR);
      expect(m.body).toContain("Bei Fragen stehe ich Ihnen gerne zur Verfügung.");
    }
    expect(buildEmail({ ...email, type: "QUOTE" }).body).toContain("Anbei sende ich Ihnen mein Angebot");
  });

  it("Mahntexte aller drei Stufen", () => {
    const base = { invoiceNumber: "EM-R-20261001-0001", invoiceDate: "2026-10-01", originalDueDate: "2026-10-15", gross: 1190, paid: 0, open: 1190, fee: 0, earlierFees: 0, totalDue: 1190, dueDate: "2026-11-20" };
    for (const level of [1, 2, 3] as const) {
      const l = dunningLetter({ ...base, level });
      expect(`${l.intro} ${l.closing}`, `Stufe ${level}`).not.toMatch(WIR);
      expect(dunningEmail({ ...base, level, salutation: "Guten Tag,", iban: "DE89370400440532013000", senderName: "Erika Muster", companyName: "Erika Muster" }).body).not.toMatch(WIR);
    }
    expect(dunningLetter({ ...base, level: 3 }).closing).toMatch(/^Ich fordere Sie hiermit letztmalig auf/);
  });
});
