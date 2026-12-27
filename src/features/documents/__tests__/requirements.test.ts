import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { finalizeRequirements, SMALL_INVOICE_LIMIT, type SellerFacts } from "../requirements";
import { documentDraftSchema } from "../schema";
import type { DocumentDraft, DraftItem } from "../types";

const seller: NonNullable<SellerFacts> = { companyName: "Muster GmbH", street: "Hauptstr. 1", zip: "10115", city: "Berlin", vatId: "DE123456789", taxNumber: null, isSmallBusiness: false };
const item = (p: Partial<DraftItem> = {}): DraftItem => ({ key: "1", articleNumber: "", title: "Beratung", description: "", quantity: "10", unitCode: "HUR", unitPrice: "100", discountPercent: "", taxRate: "19", taxCategory: "S", section: "", estimate: false, quantityMax: "", ...p });
const invoice = (p: Partial<DocumentDraft> = {}): DocumentDraft => ({
  type: "INVOICE",
  customerId: null,
  buyer: { name: "Kunde AG", contact: "", street: "Weg 2", zip: "20095", city: "Hamburg", countryCode: "DE", vatId: "", email: "", customerNumber: "" },
  templateId: null,
  issueDate: "2026-11-12",
  serviceDateStart: "2026-11-01",
  serviceDateEnd: "",
  dueDate: "2026-11-26",
  validUntil: "",
  subject: "",
  introText: "",
  closingText: "",
  items: [item()],
  leitwegId: "",
  buyerReference: "",
  purchaseOrderReference: "",
  salesOrderReference: "",
  contractReference: "",
  paymentTermsText: "",
  paymentMeansCode: "58",
  paymentReference: "",
  taxExemptionReason: "",
  structure: null,
  language: "DE",
  addressForm: "SIE",
  ...p,
});
const fields = (d: DocumentDraft, s: SellerFacts = seller) => finalizeRequirements(d, s).map((r) => r.field);

describe("Pflichtangaben Rechnung (§ 14 Abs. 4 UStG)", () => {
  it("vollständige Rechnung hat keine offenen Punkte", () => {
    assert.deepEqual(finalizeRequirements(invoice(), seller), []);
  });
  it("Leistungsdatum ist Pflicht (Nr. 6)", () => {
    const r = finalizeRequirements(invoice({ serviceDateStart: "" }), seller);
    assert.equal(r[0].field, "serviceDateStart");
    assert.match(r[0].ref!, /Nr\. 6/);
  });
  it("Steuernummer oder USt-IdNr. ist Pflicht, auch für Kleinunternehmer (Nr. 2)", () => {
    assert.ok(fields(invoice(), { ...seller, vatId: null, isSmallBusiness: true }).includes("seller"));
    assert.deepEqual(fields(invoice(), { ...seller, vatId: null, taxNumber: "30/123/45678" }), []);
  });
  it("Anschrift von Aussteller und Empfänger (Nr. 1)", () => {
    assert.ok(fields(invoice(), { ...seller, city: "" }).includes("seller"));
    assert.ok(fields(invoice({ buyer: { ...invoice().buyer, zip: "" } })).includes("buyer"));
    assert.ok(fields(invoice(), null).includes("seller"));
  });
  it("Menge und Art der Leistung (Nr. 5)", () => {
    assert.ok(fields(invoice({ items: [] })).includes("items"));
    assert.ok(fields(invoice({ items: [item({ title: " " })] })).includes("items"));
    assert.ok(fields(invoice({ items: [item({ quantity: "0" })] })).includes("items"));
  });
  it("Steuerbefreiung braucht einen Hinweis (Nr. 8), Kleinunternehmer nicht", () => {
    const exempt = invoice({ items: [item({ taxRate: "0", taxCategory: "E" })] });
    assert.ok(fields(exempt).includes("taxExemptionReason"));
    assert.deepEqual(fields({ ...exempt, taxExemptionReason: "Steuerfrei nach § 4 Nr. 21 UStG" }), []);
    assert.ok(!fields(invoice(), { ...seller, isSmallBusiness: true }).includes("taxExemptionReason"));
  });
  it("Reverse Charge braucht beide USt-IdNrn. (§ 14a)", () => {
    const rc = invoice({ items: [item({ taxRate: "0", taxCategory: "AE" })], buyer: { ...invoice().buyer, countryCode: "AT" } });
    assert.ok(fields(rc).includes("buyer"));
    assert.ok(fields({ ...rc, buyer: { ...rc.buyer, vatId: "ATU12345678" } }, { ...seller, vatId: null, taxNumber: "30/123/45678" }).includes("seller"));
    assert.deepEqual(fields({ ...rc, buyer: { ...rc.buyer, vatId: "ATU12345678" } }), []);
  });
  it("Rechnungsbetrag muss positiv sein", () => {
    assert.ok(fields(invoice({ items: [item({ unitPrice: "0" })] })).includes("total"));
  });
  it(`Kleinbetragsrechnung bis ${SMALL_INVOICE_LIMIT} € (§ 33 UStDV): ohne Empfängeranschrift, Steuernummer und Leistungsdatum`, () => {
    const small = invoice({ items: [item({ quantity: "1", unitPrice: "50" })], serviceDateStart: "", buyer: { ...invoice().buyer, street: "", zip: "", city: "" } });
    assert.deepEqual(fields(small, { ...seller, vatId: null }), []);
    const big = { ...small, items: [item({ quantity: "3", unitPrice: "100" })] };
    assert.ok(fields(big).includes("buyer") && fields(big).includes("serviceDateStart"));
  });
});

describe("Angebot", () => {
  it("braucht Empfänger und Positionen, aber kein Leistungsdatum oder Fälligkeit", () => {
    const quote = invoice({ type: "QUOTE", serviceDateStart: "", dueDate: "", buyer: { ...invoice().buyer, street: "", zip: "", city: "" } });
    assert.deepEqual(fields(quote), []);
    assert.ok(fields({ ...quote, buyer: { ...quote.buyer, name: "" } }).includes("buyer"));
  });
});

describe("Entwurf speichern: Konsistenz", () => {
  const errs = (d: DocumentDraft) => {
    const r = documentDraftSchema.safeParse(d);
    return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
  };
  it("akzeptiert einen gültigen Entwurf, auch unvollständig", () => {
    assert.deepEqual(errs(invoice({ buyer: { ...invoice().buyer, name: "" }, serviceDateStart: "" })), []);
  });
  it("prüft Datumsreihenfolge", () => {
    assert.deepEqual(errs(invoice({ dueDate: "2026-11-01" })), ["dueDate"]);
    assert.deepEqual(errs(invoice({ serviceDateEnd: "2026-10-01" })), ["serviceDateEnd"]);
  });
  it("prüft Steuerkategorie gegen Satz und Rabatt", () => {
    assert.deepEqual(errs(invoice({ items: [item({ taxCategory: "E" })] })), ["items.0.taxRate"]);
    assert.deepEqual(errs(invoice({ items: [item({ taxRate: "0" })] })), ["items.0.taxCategory"]);
    assert.deepEqual(errs(invoice({ items: [item({ discountPercent: "120" })] })), ["items.0.discountPercent"]);
  });
  it("prüft USt-IdNr. des Empfängers", () => {
    assert.deepEqual(errs(invoice({ buyer: { ...invoice().buyer, vatId: "DE12" } })), ["buyer"]);
  });
});
