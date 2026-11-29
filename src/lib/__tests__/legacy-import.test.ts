import { describe, expect, it } from "vitest";
import { checkLegacyPdf, parseLegacyItems, validateLegacy, type LegacyInput } from "../legacy-import";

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
  itemsText: "",
  bankOnOriginal: true,
};
const TODAY = "2026-11-15";

describe("Altbeleg: Positionen", () => {
  it("liest die Rechnung 20260901-2 (2 h × 100 €)", () => {
    const r = parseLegacyItems("Webentwicklung: Wiederherstellung der Website | 2 | h | 100,00 | Fehleranalyse nach PHP-Umstellung", false);
    expect(r.errors).toEqual([]);
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({
      title: "Webentwicklung: Wiederherstellung der Website",
      quantity: "2",
      unitCode: "HUR",
      unitPrice: "100",
      estimate: false,
      quantityMax: "",
    });
    expect(r.items[0].description).toBe("Fehleranalyse nach PHP-Umstellung");
  });

  it("Optionen und Richtwerte eines Angebots sind unverbindlich, Spannen erlaubt", () => {
    const r = parseLegacyItems(
      "A1 Vorbereitung | 35 | h | 80\n~O1 Mobiltaugliche Darstellung | 6 | h | 100\n~B2 Umsetzung | 11-17 | h | 100",
      true,
    );
    expect(r.errors).toEqual([]);
    expect(r.items.map((i) => i.estimate)).toEqual([false, true, true]);
    expect(r.items[2]).toMatchObject({ quantity: "11", quantityMax: "17" });
  });

  it("Tagessatz, deutsche Zahlen und Leerzeilen", () => {
    const r = parseLegacyItems("\nEinsatztag | 1 | Tag | 800,00\n\nAnreise | 0,5 | Tag | 800\n", true);
    expect(r.errors).toEqual([]);
    expect(r.items.map((i) => [i.quantity, i.unitCode, i.unitPrice])).toEqual([
      ["1", "DAY", "800"],
      ["0.5", "DAY", "800"],
    ]);
  });

  it("meldet Fehler zeilengenau", () => {
    const r = parseLegacyItems("nur Titel\nX | 0 | h | 10\nY | 1 | km? | 10\nZ | 1 | h | 0\n~W | 1 | h | 5", false);
    expect(r.errors).toHaveLength(5);
    expect(r.errors[0]).toContain("Zeile 1");
    expect(r.errors[1]).toContain("Menge");
    expect(r.errors[2]).toContain("Einheit");
    expect(r.errors[3]).toContain("Einzelpreis");
    expect(r.errors[4]).toContain("nur bei Angeboten");
  });

  it("Spanne ohne ~ und Spanne mit falscher Reihenfolge werden abgelehnt", () => {
    expect(parseLegacyItems("X | 5-7 | h | 100", true).errors[0]).toContain("spannen");
    expect(parseLegacyItems("~X | 7-5 | h | 100", true).errors[0]).toContain("Obergrenze");
  });

  it("leere Eingabe verlangt eine Position", () => {
    expect(parseLegacyItems("  \n ", false).errors).toEqual(["Mindestens eine Position angeben"]);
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
