import { describe, expect, it } from "vitest";
import { customerSalutation, salutationFor } from "../address-form";

describe("Anrede aus dem Ansprechpartner", () => {
  it.each([
    ["Frau Erika Muster", "Sehr geehrte Frau Muster,"],
    ["Herr Dr. Max Muster", "Sehr geehrter Herr Dr. Muster,"],
    ["Erika Muster", "Guten Tag Erika Muster,"],
    ["Dr. Erika Muster", "Guten Tag Dr. Erika Muster,"],
    ["Prof. Dr. Erika von Muster", "Guten Tag Prof. Dr. Erika von Muster,"],
    ["Anna-Lena O’Neill", "Guten Tag Anna-Lena O’Neill,"],
    ["", "Sehr geehrte Damen und Herren,"],
    ["Muster", "Sehr geehrte Damen und Herren,"],
    ["Muster GmbH", "Sehr geehrte Damen und Herren,"],
    ["Frau Prof. Dr. Erika Muster", "Sehr geehrte Frau Dr. Muster,"],
    ["Muster, Erika", "Sehr geehrte Damen und Herren,"],
    ["Buchhaltung Berlin", "Sehr geehrte Damen und Herren,"],
    ["Team Rechnungswesen", "Sehr geehrte Damen und Herren,"],
    ["Erika Muster & Max Beispiel", "Sehr geehrte Damen und Herren,"],
  ])("per Sie: „%s“ → %s", (name, expected) => expect(salutationFor(name, "DE", "SIE")).toBe(expected));

  it.each([
    ["Erika Muster", "Hallo Erika,"],
    ["Frau Erika Muster", "Hallo Erika,"],
    ["Dr. Erika Muster", "Hallo Erika,"],
    ["Erika", "Hallo Erika,"],
    ["Herr Muster", "Hallo,"],
    ["Herr Prof. Muster", "Hallo,"],
    ["Frau Prof. Dr. Erika Muster", "Hallo Erika,"],
    ["Herr von Muster", "Hallo,"],
    ["Familie Muster", "Hallo,"],
    ["Erika und Max Muster", "Hallo,"],
    ["Buchhaltung Berlin", "Hallo,"],
    ["", "Hallo,"],
  ])("per Du: „%s“ → %s", (name, expected) => expect(salutationFor(name, "DE", "DU")).toBe(expected));

  it("früher festgeschriebene Dokumente behalten ihre Anrede", () => {
    expect(salutationFor("Erika Muster", "DE", "ALT")).toBe("Sehr geehrte Damen und Herren,");
    expect(salutationFor("Frau Erika Muster", "DE", "ALT")).toBe("Sehr geehrte Frau Muster,");
  });

  it("englisch", () => {
    expect(salutationFor("Erika Muster", "EN", "SIE")).toBe("Dear Erika Muster,");
    expect(salutationFor("Ms Erika Muster", "EN", "SIE")).toBe("Dear Ms Muster,");
    expect(salutationFor("Erika Muster", "EN", "DU")).toBe("Hello Erika,");
  });

  it("eigene Anrede des Kunden geht vor; Firmen ohne eigene leiten sie im Dokument ab", () => {
    const c = { type: "COMPANY", contactName: "Erika Muster", addressForm: "DU", salutation: null };
    expect(customerSalutation(c, "DE")).toBe("");
    expect(customerSalutation({ ...c, salutation: "Liebe Erika," }, "DE")).toBe("Liebe Erika,");
    expect(customerSalutation({ ...c, type: "PERSON" }, "DE")).toBe("Hallo Erika,");
  });
});
