import { describe, expect, it } from "vitest";
import { REVERSE_CHARGE, entertainmentProblems, receiptHints, type ReceiptHintInput } from "../receipt-hints";

const base: ReceiptHintInput = { account: "", cost: 50, supplier: "", text: "", hasTrips: false };
const ids = (i: Partial<ReceiptHintInput>) => receiptHints({ ...base, ...i }).map((h) => h.id);

describe("Hinweise beim Zuordnen", () => {
  it("ohne Besonderheiten keine Hinweise", () => {
    expect(ids({ account: "4930", supplier: "Büromarkt" })).toEqual([]);
  });

  it("GWG über 800 €: Abschreibung nötig", () => {
    expect(ids({ account: "0480", cost: 1899 })).toEqual(["gwg-over-limit"]);
    expect(ids({ account: "0480", cost: 799 })).toEqual([]);
  });

  it("über 800 €: Link „Als Anlage erfassen“ am gespeicherten Beleg; erfasste Anlage als Info mit Link", () => {
    const warn = receiptHints({ ...base, account: "0480", cost: 1899, receiptId: "r1" })[0];
    expect(warn).toMatchObject({ tone: "warn", link: { label: "Als Anlage erfassen", href: "/anlagen?beleg=r1" } });
    const done = receiptHints({ ...base, account: "0480", cost: 1899, receiptId: "r1", asset: { id: "a1", name: "MacBook" } })[0];
    expect(done).toMatchObject({ tone: "info", title: "Als Anlage erfasst: MacBook", link: { href: "/anlagen#a1" } });
  });

  it("Tanken: mit Fahrten Warnung vor Doppelabzug, sonst Tipp zur Kilometerpauschale", () => {
    expect(ids({ supplier: "Aral Station", hasTrips: true })).toEqual(["fuel-with-trips"]);
    expect(ids({ account: "4530", hasTrips: false })).toEqual(["fuel-private-car"]);
    expect(receiptHints({ ...base, account: "4530", hasTrips: true })[0].tone).toBe("warn");
  });

  it("Versicherung: private Policen werden markiert", () => {
    expect(ids({ account: "4360", text: "Private Krankenversicherung Beitrag Januar" })).toEqual(["private-insurance"]);
    expect(ids({ account: "4360", text: "Berufshaftpflicht" })).toEqual(["insurance"]);
  });

  it("Reverse Charge wird auf deutsch und englisch erkannt", () => {
    for (const t of ["Reverse Charge", "Steuerschuldnerschaft des Leistungsempfängers", "VAT reverse charged", "Tax to be paid by the recipient", "Autoliquidation", "§ 13b UStG"]) expect(REVERSE_CHARGE.test(t), t).toBe(true);
    expect(ids({ account: "4964", supplier: "Adobe Systems Software Ireland", text: "Reverse charge applies" })).toEqual(["reverse-charge"]);
    const rc = (i: Partial<ReceiptHintInput>) => receiptHints({ ...base, account: "4964", text: "Reverse charge applies", ...i })[0];
    expect(rc({ zeroRate: true }).tone).toBe("warn");
    expect(rc({ zeroRate: true, reverseCharge: "EU" }).tone).toBe("info");
    expect(rc({ zeroRate: true, reverseCharge: "NONE" })).toBeUndefined();
    expect(rc({ smallBusiness: true, zeroRate: true }).title).toMatch(/fällt bei dir an/);
    expect(REVERSE_CHARGE.test("inkl. 19 % MwSt")).toBe(false);
  });

  it("Telefon und Internet: Hinweis auf betrieblichen Anteil (auch für altes Konto 4925)", () => {
    expect(ids({ account: "4920" })).toEqual(["private-share"]);
    expect(ids({ account: "4925" })).toEqual(["private-share"]);
  });

  it("Bewirtung: Hinweis und Pflichtfelder Anlass und Gäste", () => {
    expect(ids({ account: "4650" })).toEqual(["entertainment"]);
    expect(Object.keys(entertainmentProblems("4650", "", ""))).toEqual(["entertainmentOccasion", "entertainmentGuests"]);
    expect(entertainmentProblems("4650", "Projektbesprechung", "Anna Muster")).toEqual({});
    expect(entertainmentProblems("4930", "", "")).toEqual({});
  });

  it("Geschenke: bis 50 € Hinweis auf den Empfänger, darüber Warnung je Person", () => {
    const small = receiptHints({ ...base, account: "4630", cost: 50 });
    expect(small).toMatchObject([{ id: "gift", tone: "info", help: "geschenke" }]);
    expect(small[0].text).toContain("Empfänger");
    expect(receiptHints({ ...base, account: "4630", cost: 50.01 })).toMatchObject([{ id: "gift", tone: "warn", title: "Über 50 €: je Person prüfen" }]);
  });
});
