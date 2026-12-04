import { describe, expect, it } from "vitest";
import { canBeReplaced, revisionCandidates, revisionProblem, sameCustomer, statusAfterUnlink, type RevisionQuote } from "../revision";

const q = (o: Partial<RevisionQuote> & { id: string }): RevisionQuote => ({ type: "QUOTE", status: "OPEN", customerId: "k1", buyerName: "Kunde", issueDate: "2026-11-01", supersedesId: null, ...o });

describe("Angebotsfassungen", () => {
  it("ersetzen lassen sich nur gesendete und abgelehnte Angebote ohne Nachfolger", () => {
    expect(canBeReplaced({ type: "QUOTE", status: "OPEN", hasSuccessor: false })).toBe(true);
    expect(canBeReplaced({ type: "QUOTE", status: "REJECTED", hasSuccessor: false })).toBe(true);
    expect(canBeReplaced({ type: "QUOTE", status: "ACCEPTED", hasSuccessor: false })).toBe(false);
    expect(canBeReplaced({ type: "QUOTE", status: "DRAFT", hasSuccessor: false })).toBe(false);
    expect(canBeReplaced({ type: "QUOTE", status: "SUPERSEDED", hasSuccessor: false })).toBe(false);
    expect(canBeReplaced({ type: "QUOTE", status: "OPEN", hasSuccessor: true })).toBe(false);
    expect(canBeReplaced({ type: "INVOICE", status: "OPEN", hasSuccessor: false })).toBe(false);
  });

  it("gleicher Kunde über die Kundenkarte, sonst über den Namen", () => {
    expect(sameCustomer({ customerId: "a", buyerName: "X" }, { customerId: "a", buyerName: "Y" })).toBe(true);
    expect(sameCustomer({ customerId: "a", buyerName: "X" }, { customerId: "b", buyerName: "X" })).toBe(false);
    expect(sameCustomer({ customerId: null, buyerName: "X" }, { customerId: "a", buyerName: "X" })).toBe(false);
    expect(sameCustomer({ customerId: null, buyerName: " Muster GmbH" }, { customerId: null, buyerName: "muster gmbh" })).toBe(true);
    expect(sameCustomer({ customerId: null, buyerName: "" }, { customerId: null, buyerName: "" })).toBe(false);
  });

  it("nennt den Grund, warum ein Angebot keine neue Fassung sein kann", () => {
    const old = q({ id: "alt" });
    expect(revisionProblem(old, q({ id: "neu", issueDate: "2026-11-10" }))).toBeNull();
    expect(revisionProblem(old, q({ id: "neu", issueDate: "2026-11-01" }))).toBeNull();
    expect(revisionProblem(old, old)).toMatch(/selbst/);
    expect(revisionProblem(old, q({ id: "neu", status: "DRAFT" }))).toMatch(/Entwurf/);
    expect(revisionProblem(old, q({ id: "neu", supersedesId: "anderes" }))).toMatch(/schon ein anderes/);
    expect(revisionProblem(old, q({ id: "neu", customerId: "k2" }))).toMatch(/denselben Kunden/);
    expect(revisionProblem(old, q({ id: "neu", issueDate: "2026-10-31" }))).toMatch(/neuer/);
    expect(revisionProblem(old, q({ id: "neu", type: "INVOICE" }))).toMatch(/Nur Angebote/);
    // Kreis: eine ältere Fassung des Angebots kann es nicht ersetzen
    expect(revisionProblem(old, q({ id: "vorher" }), new Set(["vorher"]))).toMatch(/ältere Fassung/);
  });

  it("Kandidaten: passende Angebote, neueste zuerst; auch schon ersetzte oder angenommene", () => {
    const old = q({ id: "alt" });
    const list = [
      q({ id: "b", issueDate: "2026-11-05", status: "SUPERSEDED" }),
      q({ id: "c", issueDate: "2026-11-20", status: "ACCEPTED" }),
      q({ id: "fremd", customerId: "k2" }),
      q({ id: "frueher", issueDate: "2026-10-01" }),
      q({ id: "entwurf", status: "DRAFT" }),
    ];
    expect(revisionCandidates(old, list).map((x) => x.id)).toEqual(["c", "b"]);
  });

  it("nach dem Lösen: mit Absagegrund wieder abgelehnt, sonst gesendet", () => {
    expect(statusAfterUnlink("PRICE")).toBe("REJECTED");
    expect(statusAfterUnlink(null)).toBe("OPEN");
  });
});
