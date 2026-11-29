import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { leitwegCheckDigits } from "@/lib/validation";
import { customerSchema } from "../schema";

const errs = (input: Record<string, unknown>) => {
  const r = customerSchema.safeParse({ type: "COMPANY", companyName: "Kunde AG", countryCode: "DE", ...input });
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("Kunde anlegen", () => {
  it("Name je nach Typ", () => {
    assert.deepEqual(errs({ companyName: "" }), ["companyName"]);
    assert.deepEqual(errs({ type: "PERSON", companyName: "", contactName: "" }), ["contactName"]);
    assert.deepEqual(errs({}), []);
  });
  it("Anschrift vollständig oder gar nicht", () => {
    assert.deepEqual(errs({ street: "Weg 1", zip: "20095", city: "Hamburg" }), []);
    assert.deepEqual(errs({ street: "Weg 1" }).sort(), ["city", "zip"]);
  });
  it("deutsche PLZ mit 5 Ziffern, ausländische frei", () => {
    assert.deepEqual(errs({ street: "Weg 1", zip: "2009", city: "Hamburg" }), ["zip"]);
    assert.deepEqual(errs({ street: "Gasse 1", zip: "1010", city: "Wien", countryCode: "AT" }), []);
  });
  it("USt-IdNr., E-Mail und Telefon", () => {
    assert.deepEqual(errs({ vatId: "DE 123 456 789" }), []);
    assert.deepEqual(errs({ vatId: "DE12345" }), ["vatId"]);
    assert.deepEqual(errs({ email: "kein-at" }), ["email"]);
    assert.deepEqual(errs({ phone: "+49 (30) 123-456" }), []);
    assert.deepEqual(errs({ phone: "ruf mich an" }), ["phone"]);
  });
  it("Leitweg-ID mit Prüfziffer, nur für Deutschland", () => {
    const valid = `991-12345-${leitwegCheckDigits("991-12345")}`;
    assert.deepEqual(errs({ leitwegId: valid }), []);
    assert.deepEqual(errs({ leitwegId: "991-12345-00" === valid ? "991-12345-01" : "991-12345-00" }), ["leitwegId"]);
    assert.deepEqual(errs({ leitwegId: valid, countryCode: "AT" }), ["leitwegId"]);
    assert.deepEqual(errs({ leitwegId: "14713000-12345-84" }), [], "Demo-Behörde muss gültig bleiben");
  });
});
