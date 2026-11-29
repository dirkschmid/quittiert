import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { suggestMatches, type OpenInvoice } from "../payment-matching";
import { paymentState } from "../payments";

describe("paymentState", () => {
  it("offen → teilbezahlt → bezahlt", () => {
    assert.equal(paymentState(1000, []).status, "OPEN");
    const part = paymentState(1000, [{ amount: 400, paymentDate: "2026-11-01" }]);
    assert.deepEqual([part.status, part.paid, part.open, part.progress], ["PARTIALLY_PAID", 400, 600, 0.4]);
    const full = paymentState(1000, [
      { amount: 400, paymentDate: "2026-11-01" },
      { amount: 600, paymentDate: "2026-11-10" },
    ]);
    assert.equal(full.status, "PAID");
    assert.equal(full.open, 0);
    assert.equal(full.paidAt?.toISOString().slice(0, 10), "2026-11-10");
  });

  it("cent-genau (keine Gleitkommafehler) und Überzahlung", () => {
    const s = paymentState("0.30", [{ amount: "0.1", paymentDate: "2026-11-01" }, { amount: "0.2", paymentDate: "2026-11-02" }]);
    assert.equal(s.status, "PAID");
    const over = paymentState(100, [{ amount: 120, paymentDate: "2026-11-01" }]);
    assert.deepEqual([over.status, over.open, over.overpaid], ["PAID", 0, 20]);
  });

  it("bezahlt-am = Datum der Zahlung, mit der die Summe erreicht wurde (unabhängig von Reihenfolge)", () => {
    const s = paymentState(100, [
      { amount: 50, paymentDate: "2026-11-20" },
      { amount: 60, paymentDate: "2026-11-05" },
      { amount: 10, paymentDate: "2026-11-01" },
    ]);
    assert.equal(s.paidAt?.toISOString().slice(0, 10), "2026-11-20");
  });
});

describe("suggestMatches", () => {
  const invoices: OpenInvoice[] = [
    { id: "a", number: "RE-NM-261103-001", buyerName: "Nordlicht Medien GmbH", gross: 4760, open: 4760, issueDate: "2026-11-03" },
    { id: "b", number: "RE-2026-0029", buyerName: "Stadtverwaltung Musterstadt", gross: 8925, open: 5925, issueDate: "2026-10-20" },
    { id: "c", number: "RE-2026-0030", buyerName: "Bergmann & Söhne KG", gross: 1245.93, open: 1245.93, issueDate: "2026-11-07" },
  ];

  it("Volltilgung über Nummer + Betrag", () => {
    const [m] = suggestMatches({ amount: 4760, date: "2026-11-10", purpose: "Rechnung RENM261103001 vielen Dank", counterpartyName: "NORDLICHT MEDIEN" }, invoices);
    assert.equal(m.invoiceId, "a");
    assert.equal(m.kind, "FULL");
    assert.ok(m.score >= 90);
  });

  it("Teilzahlung wird erkannt, wenn Nummer oder Name passen", () => {
    const [m] = suggestMatches({ amount: 2000, date: "2026-11-10", purpose: "Abschlag RE-2026-0029", counterpartyName: "Stadt Musterstadt Stadtkasse" }, invoices);
    assert.equal(m.invoiceId, "b");
    assert.equal(m.kind, "PARTIAL");
    assert.equal(m.remaining, 3925);
  });

  it("Teilbetrag ohne Bezug wird NICHT vorgeschlagen", () => {
    assert.deepEqual(suggestMatches({ amount: 500, date: "2026-11-10", purpose: "Miete November", counterpartyName: "Paul Schneider" }, invoices), []);
  });

  it("Betragstreffer ohne Nummer, aber mit Name", () => {
    const [m] = suggestMatches({ amount: 1245.93, date: "2026-11-12", purpose: "Zahlung", counterpartyName: "Bergmann und Soehne" }, invoices);
    assert.equal(m.invoiceId, "c");
    assert.equal(m.kind, "FULL");
  });

  it("Überzahlung wird markiert", () => {
    const [m] = suggestMatches({ amount: 5000, date: "2026-11-10", purpose: "RE-NM-261103-001", counterpartyName: "" }, invoices);
    assert.equal(m.kind, "OVERPAY");
  });
});
