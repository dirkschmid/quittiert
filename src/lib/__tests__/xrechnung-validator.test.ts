import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateXRechnung, type XRechnungInput } from "../xrechnung";
import { validateXRechnungXml } from "../xrechnung-validator";
import { createZip, crc32 } from "../zip";

const seller: XRechnungInput["seller"] = {
  name: "Muster Digital GmbH", street: "Friedrichstraße 123", zip: "10117", city: "Berlin", countryCode: "DE",
  vatId: "DE123456789", taxNumber: "30/123/45678", email: "rechnung@muster-digital.example", phone: "+49 30 1234567",
  contactName: "Max Mustermann", iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX", accountHolder: "Muster Digital GmbH",
};
const input: XRechnungInput = {
  number: "RE-ABC-261112-001", issueDate: "2026-11-12", dueDate: "2026-11-26", serviceDateStart: "2026-11-01",
  seller,
  buyer: { name: "Stadtverwaltung Musterstadt", street: "Rathausplatz 1", zip: "12345", city: "Musterstadt", countryCode: "DE", leitwegId: "14713000-12345-84", email: "einkauf@leipzig.de" },
  items: [
    { title: "Workshop", quantity: 8, unitCode: "HUR", unitPrice: 120, discountPercent: 0, taxRate: 19, taxCategory: "S" },
    { title: "Webdesign", quantity: 1, unitCode: "C62", unitPrice: 3200, discountPercent: 10, taxRate: 19, taxCategory: "S" },
    { title: "Kaffee", quantity: 2.5, unitCode: "KGM", unitPrice: 18.333, discountPercent: 3, taxRate: 7, taxCategory: "S" },
  ],
};
const rules = (xml: string, opts = {}) => validateXRechnungXml(xml, opts).issues.filter((i) => i.level === "error").map((i) => i.rule);

describe("XRechnung-Validator (fertige XML)", () => {
  it("eigene XRechnung besteht ohne Fehler", () => {
    const r = validateXRechnungXml(generateXRechnung(input));
    assert.deepEqual(r.issues.filter((i) => i.level === "error"), []);
    assert.ok(r.checked > 30);
  });
  it("Kleinunternehmer: Kategorie E, 0 € USt, Hinweis auf § 19", () => {
    const xml = generateXRechnung({ ...input, seller: { ...seller, isSmallBusiness: true } });
    assert.deepEqual(rules(xml, { smallBusiness: true }), []);
    assert.ok(rules(generateXRechnung(input), { smallBusiness: true }).includes("§ 19 UStG"), "regelbesteuerte XML fällt im KU-Modus durch");
  });
  it("erkennt ungültige IBAN-Prüfsumme", () => {
    assert.ok(rules(generateXRechnung({ ...input, seller: { ...seller, iban: "DE89370400440532013001" } })).includes("BR-DE-19"));
  });
  it("erkennt falsche Leitweg-Prüfziffer und fehlende Kontaktdaten", () => {
    const xml = generateXRechnung({ ...input, buyer: { ...input.buyer, leitwegId: "14713000-12345-85" }, seller: { ...seller, phone: "" } });
    const r = rules(xml);
    assert.ok(r.includes("Leitweg-ID"));
    assert.ok(r.includes("BR-DE-6"));
  });
  it("erkennt ungültige Einheiten und manipulierte Summen", () => {
    const xml = generateXRechnung(input).replace('unitCode="HUR"', 'unitCode="stunde"').replace(/(<cbc:PayableAmount[^>]*>)[\d.]+/, "$11.00");
    const r = rules(xml);
    assert.ok(r.includes("BR-CL-23"));
    assert.ok(r.includes("BR-CO-16"));
  });
});

describe("ZIP", () => {
  it("CRC-32 nach Standard", () => {
    assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  });
  it.skipIf(!hasUnzip())("erzeugt ein gültiges Archiv mit UTF-8-Namen (unzip)", () => {
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    const file = join(dir, "paket.zip");
    writeFileSync(file, createZip([{ name: "RE-ÄBC-001.pdf", data: new TextEncoder().encode("%PDF-1.7 Test") }, { name: "RE-ÄBC-001.xml", data: new TextEncoder().encode("<Invoice/>") }]));
    const out = execFileSync("unzip", ["-t", file]).toString();
    assert.match(out, /No errors detected/);
  });
});

function hasUnzip() {
  try {
    execFileSync("unzip", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
