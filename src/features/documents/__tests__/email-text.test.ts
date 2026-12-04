import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { buildEmail, type EmailInput } from "../email-text";

const base: EmailInput = {
  type: "INVOICE", number: "RE-ABC-261112-001", salutation: "Sehr geehrte Frau Dr. Lumen,", subject: "Website-Relaunch", gross: 1190, open: 1190,
  dueDate: "2026-11-26", validUntil: null, iban: "DE89370400440532013000", sourceNumber: null, withXml: true, senderName: "Erika Muster", companyName: "Muster Digital GmbH",
};

describe("E-Mail-Text", () => {
  it("Rechnung: Nummer, Betrag, Fälligkeit, IBAN, XRechnung-Hinweis", () => {
    const m = buildEmail(base);
    assert.equal(m.subject, "Rechnung RE-ABC-261112-001 von Muster Digital GmbH");
    assert.match(m.body, /^Sehr geehrte Frau Dr\. Lumen,\n\nanbei sende ich Ihnen meine Rechnung RE-ABC-261112-001 für „Website-Relaunch“ über 1\.190,00\s€\./);
    assert.match(m.body, /bis zum 26\.11\.2026 auf folgendes Konto:\nIBAN: DE89 3704 0044 0532 0130 00\nVerwendungszweck: RE-ABC-261112-001/);
    assert.match(m.body, /XRechnung, XML/);
    assert.match(m.body, /Mit freundlichen Grüßen\nErika Muster\nMuster Digital GmbH$/);
  });
  it("Teilzahlung nennt den Restbetrag, bezahlt bedankt sich", () => {
    assert.match(buildEmail({ ...base, open: 190 }).body, /den offenen Betrag von 190,00\s€/);
    assert.match(buildEmail({ ...base, open: 0 }).body, /bereits beglichen/);
  });
  it("Stornorechnung ohne Zahlungsaufforderung", () => {
    const m = buildEmail({ ...base, type: "CANCELLATION", number: "ST-ABC-261112-001", gross: -1190, sourceNumber: "RE-ABC-261112-001" });
    assert.equal(m.subject, "Stornorechnung ST-ABC-261112-001 zu Rechnung RE-ABC-261112-001");
    assert.doesNotMatch(m.body, /IBAN/);
  });
  it("ZUGFeRD: die PDF ist die E-Rechnung, XRechnung nur zusätzlich für Behörden", () => {
    const zf = buildEmail({ ...base, withXml: false, zugferd: true }).body;
    assert.match(zf, /Die Rechnung liegt als PDF bei\. Sie ist zugleich eine elektronische Rechnung \(ZUGFeRD\)/);
    assert.doesNotMatch(zf, /XRechnung/);
    assert.match(buildEmail({ ...base, withXml: true, zugferd: true }).body, /PDF mit eingebetteter elektronischer Rechnung \(ZUGFeRD\) und zusätzlich als XRechnung \(XML\)/);
    assert.match(buildEmail({ ...base, withXml: false, zugferd: true, language: "EN" }).body, /electronic invoice \(ZUGFeRD\/Factur-X\)/);
  });
});
