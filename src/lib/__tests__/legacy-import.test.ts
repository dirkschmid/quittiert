import { describe, expect, it } from "vitest";
import { checkLegacyPdf, type LegacyInput, type LegacyItem, validateLegacy, validateLegacyItems } from "../legacy-import";

const base: LegacyInput = {
  type: "INVOICE",
  number: "20260901-2",
  issueDate: "2026-11-02",
  serviceDate: "2026-11-01",
  dueDate: "2026-11-16",
  status: "PAID",
  paidAt: "2026-11-10",
  subject: "",
  customerId: "c1",
  items: [],
  bankOnOriginal: true,
};
const TODAY = "2026-11-15";

const item = (over: Partial<LegacyItem> = {}): LegacyItem => ({ title: "Website", description: "", quantity: "2", quantityMax: "", unitCode: "HUR", unitPrice: "100,00", taxRate: "19", estimate: false, ...over });

describe("Altbeleg: Positionen", () => {
  it("nimmt deutsche Zahlen, im Angebot auch Unverbindliches mit Spanne", () => {
    expect(validateLegacyItems([item(), item({ quantity: "0,5", unitCode: "DAY", unitPrice: "1.800,00", taxRate: "7" })], false)).toEqual({});
    expect(validateLegacyItems([item({ estimate: true, quantity: "11", quantityMax: "17" })], true)).toEqual({});
  });

  it("nennt Position und Feld", () => {
    const e = validateLegacyItems([item(), item({ title: " ", quantity: "0", unitPrice: "abc", unitCode: "XX", taxRate: "16" })], false);
    expect(Object.keys(e).sort()).toEqual(["items.1.quantity", "items.1.taxRate", "items.1.title", "items.1.unitCode", "items.1.unitPrice"]);
  });

  it("lehnt Spannen ohne „unverbindlich“, verdrehte Spannen und Unverbindliches in Rechnungen ab", () => {
    expect(validateLegacyItems([item({ quantityMax: "7" })], true)).toHaveProperty(["items.0.quantityMax"]);
    expect(validateLegacyItems([item({ estimate: true, quantity: "7", quantityMax: "5" })], true)).toHaveProperty(["items.0.quantityMax"]);
    expect(validateLegacyItems([item({ estimate: true })], false)).toHaveProperty(["items.0.title"]);
  });

  it("verlangt mindestens eine Position", () => {
    expect(validateLegacyItems([], false)).toEqual({ items: "Mindestens eine Position angeben" });
  });
});

describe("Altbeleg: Prüfung", () => {
  it("gültige Eingaben ergeben keine Fehler, auch Nummern in fremden Formaten", () => {
    expect(validateLegacy(base, TODAY)).toEqual({});
    for (const n of ["20260901-1", "ABC-A-20260929-1", "XYZ-A-20260920-1", "RE 2026/17"])
      expect(validateLegacy({ ...base, number: n }, TODAY).number).toBeUndefined();
  });

  it("lehnt unbrauchbare Nummern ab", () => {
    for (const n of ["", " ", "-1", "a", "../x", "x\ny", "x".repeat(80)])
      expect(validateLegacy({ ...base, number: n }, TODAY).number).toBeTruthy();
  });

  it("Datumslogik: Zukunft, Fälligkeit vor Rechnungsdatum, ungültige Tage", () => {
    expect(validateLegacy({ ...base, issueDate: "2026-12-01" }, TODAY).issueDate).toBeTruthy();
    expect(validateLegacy({ ...base, dueDate: "2026-11-01" }, TODAY).dueDate).toBeTruthy();
    expect(validateLegacy({ ...base, issueDate: "2026-02-31" }, TODAY).issueDate).toBeTruthy();
    expect(validateLegacy({ ...base, dueDate: "" }, TODAY).dueDate).toBeTruthy();
  });

  it("bezahlt braucht ein plausibles Zahldatum", () => {
    expect(validateLegacy({ ...base, paidAt: "" }, TODAY).paidAt).toBeTruthy();
    expect(validateLegacy({ ...base, paidAt: "2026-11-01" }, TODAY).paidAt).toBeTruthy();
    expect(validateLegacy({ ...base, paidAt: "2026-11-20" }, TODAY).paidAt).toBeTruthy();
    expect(validateLegacy({ ...base, status: "OPEN", paidAt: "" }, TODAY)).toEqual({});
  });

  it("Status muss zur Dokumentart passen", () => {
    expect(validateLegacy({ ...base, status: "ACCEPTED" }, TODAY).status).toBeTruthy();
    expect(validateLegacy({ ...base, type: "QUOTE", status: "PAID" }, TODAY).status).toBeTruthy();
    expect(validateLegacy({ ...base, type: "QUOTE", status: "OPEN", dueDate: "2026-11-30", issueDate: "2026-10-29" }, TODAY)).toEqual({});
  });

  it("PDF: Magic Bytes und Größe", () => {
    const enc = new TextEncoder();
    expect(checkLegacyPdf(enc.encode("%PDF-1.4 abc"))).toBeNull();
    expect(checkLegacyPdf(enc.encode("PK\u0003\u0004"))).toBe("Das ist keine PDF-Datei");
    expect(checkLegacyPdf(new Uint8Array(0))).toBe("PDF fehlt");
    expect(checkLegacyPdf(new Uint8Array(1_600_000).fill(37))).toBe("PDF ist größer als 1,5 MB");
  });
});
