import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { DEFAULT_CONDITION_BLOCKS, blockLine } from "@/features/conditions/blocks";
import { EMPTY_STRUCTURE } from "../structure";
import { applyAddressForm, applyCustomer, applyLanguage } from "../draft-customer";
import { newDraft } from "../new-draft";
import type { EditorContext, EditorCustomer } from "../queries";

const ctx = { company: { isSmallBusiness: false, paymentTermDays: 14 }, templates: [], projects: [{ id: "p1", customerId: "k1" }], services: [], billableReceipts: [], conditionBlocks: [] } as unknown as EditorContext;
const customer = (p: Partial<EditorCustomer> = {}) =>
  ({ id: "k1", customerNumber: "K-1", type: "COMPANY", companyName: "Muster GmbH", contactName: "Anna Muster", street: "Weg 1", zip: "12345", city: "Berlin", countryCode: "DE", vatId: null, email: "a@example.com", leitwegId: null, buyerReference: null, paymentTermDays: 30, language: "DE", addressForm: "SIE", salutation: null, reverseCharge: false, ...p }) as EditorCustomer;

describe("Kunde in einen Entwurf übernehmen", () => {
  it("trägt Anschrift, Nummer und das Zahlungsziel des Kunden ein", () => {
    const d = applyCustomer(newDraft("INVOICE", ctx), customer(), ctx);
    expect(d.customerId).toBe("k1");
    expect(d.buyer).toMatchObject({ name: "Muster GmbH", contact: "Anna Muster", city: "Berlin", customerNumber: "K-1" });
    expect(d.dueDate).toBe(addDays(d.issueDate, 30));
  });

  it("stellt auf Reverse Charge um und bei einem anderen Kunden wieder zurück", () => {
    const rc = applyCustomer(newDraft("INVOICE", ctx), customer({ reverseCharge: true, language: "EN" }), ctx);
    expect(rc.language).toBe("EN");
    expect(rc.items[0]).toMatchObject({ taxRate: "0", taxCategory: "AE" });
    expect(applyCustomer(rc, customer({ id: "k2" }), ctx).items[0]).toMatchObject({ taxRate: "19", taxCategory: "S" });
  });

  it("behält ein Projekt nur, wenn es zum Kunden gehört", () => {
    const d = { ...newDraft("INVOICE", ctx), projectId: "p1" };
    expect(applyCustomer(d, customer(), ctx).projectId).toBe("p1");
    expect(applyCustomer(d, customer({ id: "k2" }), ctx).projectId).toBeNull();
  });

  it("bringt Ansprache und eigene Anrede mit, beim nächsten Kunden wieder dessen", () => {
    const anna = applyCustomer(newDraft("QUOTE", ctx), customer({ addressForm: "DU", salutation: "Liebe Anna," }), ctx);
    expect(anna).toMatchObject({ addressForm: "DU", structure: { salutation: "Liebe Anna," } });
    const next = applyCustomer(anna, customer({ id: "k2", contactName: "Erik Beispiel" }), ctx);
    expect(next.addressForm).toBe("SIE");
    expect(next.structure?.salutation).toBe("");
  });

  it("behält eine selbst geschriebene Anrede beim selben Kunden", () => {
    const d = applyCustomer(newDraft("INVOICE", ctx), customer(), ctx);
    expect(d.structure).toBeNull();
    const own = { ...d, structure: { ...EMPTY_STRUCTURE, salutation: "Moin Anna," } };
    expect(applyCustomer(own, customer({ salutation: "Liebe Anna," }), ctx).structure?.salutation).toBe("Moin Anna,");
  });

  it("Privatperson: Anrede aus dem Namen, wechselt mit Ansprache und Sprache", () => {
    const d = applyCustomer(newDraft("INVOICE", ctx), customer({ type: "PERSON", companyName: null, contactName: "Erika Muster" }), ctx);
    expect(d.structure?.salutation).toBe("Guten Tag Erika Muster,");
    expect(applyAddressForm(d, "DU").structure?.salutation).toBe("Hallo Erika,");
    expect(applyLanguage(d, "EN", ctx).structure?.salutation).toBe("Dear Erika Muster,");
  });

  it("unveränderte Bausteine wechseln mit, angepasste nicht", () => {
    const line = blockLine(DEFAULT_CONDITION_BLOCKS.find((b) => b.key === "abnahme")!);
    const d = { ...newDraft("QUOTE", ctx), structure: { ...EMPTY_STRUCTURE, conditions: [line, `${line} Ihr Zusatz.`] } };
    const du = applyAddressForm(d, "DU");
    expect(du.structure?.conditions[0]).toContain("prüfst du die Leistung");
    expect(du.structure?.conditions[1]).toBe(`${line} Ihr Zusatz.`);
    expect(applyAddressForm(du, "SIE").structure?.conditions).toEqual(d.structure.conditions);
  });
});
