import { describe, expect, it } from "vitest";
import { DEFAULT_NUMBER_TEMPLATES as T, isCompanyCode, numberPattern, numberStem, renderNumber, suggestCompanyCode, validateNumberTemplate } from "../number-format";
import { numberInPurpose, suggestMatches } from "../payment-matching";

const d = new Date(2026, 10, 12, 12);

describe("Nummernvorlagen", () => {
  it("numberPattern erkennt Nummern einer Vorlage und liest den Zähler", () => {
    const p = numberPattern(T.INVOICE);
    expect(p.exec("EM-R-20261113-0042")?.groups?.seq).toBe("0042");
    expect(p.exec("EM-R-20261113-12345")?.groups?.seq).toBe("12345");
    expect(p.test("EM-A-20261113-0042")).toBe(false);
    expect(p.test("RE-2026-0001")).toBe(false);
    expect(numberPattern("RE.YYYY/{SEQ3}").exec("RE.2026/007")?.groups?.seq).toBe("007");
    expect(numberPattern("RE.YYYY/{SEQ3}").test("REX2026/007")).toBe(false);
  });

  it("Standardvorlagen ergeben das Zielformat", () => {
    expect(renderNumber(T.INVOICE, { company: "ABC", date: d }, 1)).toBe("ABC-R-20261112-0001");
    expect(renderNumber(T.QUOTE, { company: "ABC", date: d }, 17)).toBe("ABC-A-20261112-0017");
    expect(renderNumber(T.CANCELLATION, { company: "ABC", date: d }, 9999)).toBe("ABC-S-20261112-9999");
  });
  it("ersetzt in einem Durchgang: Kürzel „MM“ oder „DD“ bleibt erhalten", () => {
    expect(renderNumber(T.INVOICE, { company: "MMDD", date: d }, 1)).toBe("MMDD-R-20261112-0001");
  });
  it("Stamm = alles außer dem Zähler", () => {
    expect(numberStem(T.INVOICE, { company: "ABC", date: d })).toBe("ABC-R-20261112-####");
  });
  it("validiert Vorlagen", () => {
    expect(validateNumberTemplate(T.INVOICE)).toBeNull();
    expect(validateNumberTemplate("RE-YYYY")).toMatch(/Zähler/);
    expect(validateNumberTemplate("RE-{SEQ4}-{SEQ4}")).toMatch(/Genau ein/);
    expect(validateNumberTemplate("RE-{FOO}-{SEQ4}")).toMatch(/Unbekannter Platzhalter/);
    expect(validateNumberTemplate("re #{SEQ4}")).toMatch(/Großbuchstaben/);
  });
  it("schlägt ein Firmenkürzel aus dem Firmennamen vor", () => {
    expect(suggestCompanyCode("Muster Digital GmbH")).toBe("MD");
    expect(suggestCompanyCode("Erika Muster")).toBe("EM");
    expect(suggestCompanyCode("Hetzner")).toBe("HET");
    expect(suggestCompanyCode("Büro Ölmühle & Söhne KG")).toBe("BOS");
    expect(suggestCompanyCode("")).toBe("FA");
    expect(isCompanyCode("ABC")).toBe(true);
    expect(isCompanyCode("A1")).toBe(false);
    expect(isCompanyCode("ABCD")).toBe(false);
    expect(suggestCompanyCode("Alpha Beta Gamma Delta GmbH")).toBe("ABG");
  });
});

describe("Bankabgleich erkennt das neue Format im Verwendungszweck", () => {
  const n = "ABC-R-20261112-0001";
  it.each([
    "ABC-R-20261112-0001",
    "Rechnung abc-r-20261112-0001 vielen Dank",
    "ABC R 20261112 0001",
    "ABCR202611120001",
    "RE ABC-R-2026 1112-0001 Kd 10004", // Bank hat ein Leerzeichen eingefügt
  ])("„%s“", (purpose) => {
    expect(numberInPurpose(n, purpose)).toBe(true);
  });
  it("keine Verwechslung mit anderen Tagen, Arten oder Zählern", () => {
    expect(numberInPurpose(n, "ABC-R-20261112-0011")).toBe(false);
    expect(numberInPurpose(n, "ABC-S-20261112-0001")).toBe(false);
    expect(numberInPurpose(n, "ABC-R-20261113-0001")).toBe(false);
  });
  it("100-%-Treffer: Nummer im Zweck und Betrag gleich", () => {
    const [m] = suggestMatches({ amount: 1190, date: "2026-11-20", purpose: "abc r 20261112 0001", counterpartyName: "Kunde AG" }, [{ type: "INVOICE", id: "i1", number: n, name: "Kunde AG", gross: 1190, open: 1190, date: "2026-11-12" }]);
    expect(m.confidence).toBe(100);
  });
});
