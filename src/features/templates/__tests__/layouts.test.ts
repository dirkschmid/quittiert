import { describe, expect, it } from "vitest";
import type { CompanySettingsData } from "@/features/settings/queries";
import { firstContentTopMm, INFO_ROW_MM, LEISTE, leisteHeightMm, monogram, qrPath, tint } from "../layouts";
import { buildRenderModel, type RenderInput } from "../render-model";
import { presetOf, TEMPLATE_DEFAULTS, TEMPLATE_PRESETS, type TemplateConfig } from "../types";

const company = {
  companyName: "Erika Muster", ownerName: "Erika Muster", legalForm: null, street: "Musterstraße 1", zip: "12345", city: "Berlin",
  phone: null, email: "mail@example.com", website: null, taxOffice: "Musterstadt", taxNumber: "30/123/45678", vatId: null,
  registerCourt: null, registerNumber: null, bankName: "Musterbank", bic: "COBADEFFXXX", iban: "DE89370400440532013000", accountHolder: "Erika Muster",
  isSmallBusiness: true,
} as unknown as CompanySettingsData;

const doc: RenderInput = {
  kind: "INVOICE", number: "EM-R-20261113-0001", isDraft: false, issueDate: "2026-11-13", serviceDateStart: "2026-11-02", serviceDateEnd: "2026-11-06",
  dueDate: "2026-11-27", validUntil: "",
  buyer: { name: "Beispielkunde GmbH", contact: "", street: "Werkstattweg 3", zip: "12345", city: "Musterstadt", countryCode: "DE", vatId: "", email: "", customerNumber: "K-10001" },
  items: [{ articleNumber: "", title: "Workshop", description: "", quantity: 8, unitCode: "HUR", unitPrice: 100, discountPercent: 0, taxRate: 0, taxCategory: "E" }],
  introText: null, closingText: null, leitwegId: "", purchaseOrderReference: "BE-2207", taxExemptionReason: "",
};
const tpl = (key: keyof typeof TEMPLATE_PRESETS): TemplateConfig => ({ ...TEMPLATE_DEFAULTS, ...TEMPLATE_PRESETS[key].style, primaryColor: "#4F46E5" });

describe("Design-Varianten", () => {
  it("fünf Presets, erkannt an Seitenaufbau und Fußzeile – Farben bleiben", () => {
    expect(Object.values(TEMPLATE_PRESETS).map((p) => p.label)).toEqual(["Studio Clean", "Editorial Mono", "Leiste", "Kopfband", "Akzent"]);
    for (const key of Object.keys(TEMPLATE_PRESETS) as (keyof typeof TEMPLATE_PRESETS)[]) {
      expect(presetOf(tpl(key))).toBe(key);
      expect(TEMPLATE_PRESETS[key].style).not.toHaveProperty("primaryColor");
    }
  });

  it("Leiste: Angaben aus dem Infoblock, SEPA-GiroCode (EPC) nur auf Rechnungen mit IBAN", () => {
    const m = buildRenderModel(tpl("horizon"), company, doc);
    // Die Leiste zeigt die Angaben ohne die Nummer (die steht im Titel); dieselben wie im Infoblock der anderen Layouts
    expect(m.info[0]).toEqual(["Rechnungsnr.", "EM-R-20261113-0001"]);
    expect(m.info.slice(1).map(([k]) => k)).toContain("Rechnungsdatum");
    expect(m.titleLine).toBe("Rechnung Nr. EM-R-20261113-0001");
    expect(m.giroCode?.length).toBeGreaterThan(20);
    expect(qrPath(m.giroCode!)).toMatch(/^M\d+ \d+h1v1h-1z/);
    expect(buildRenderModel(tpl("horizon"), company, { ...doc, kind: "QUOTE" }).giroCode).toBeNull();
    expect(buildRenderModel(tpl("horizon"), { ...company, iban: null } as CompanySettingsData, doc).giroCode).toBeNull();
    expect(buildRenderModel({ ...tpl("horizon"), showGiroCode: false }, company, doc).giroCode).toBeNull();
    expect(buildRenderModel(tpl("studio"), company, doc).giroCode).toBeNull();
  });

  it("Alle Varianten: Schlusstext im Brief, Fußzeile aus den Firmeneinstellungen; § 19 bleibt Pflichthinweis", () => {
    for (const key of ["horizon", "colorHeader", "accentBanner"] as const) {
      const m = buildRenderModel(tpl(key), company, doc);
      expect(m.closing).toContain("Rechnungsbetrag");
      expect(m.footer.join("\n")).toContain("IBAN DE89 3704 0044 0532 0130 00");
      expect(m.footerReserveMm).toBeGreaterThan(20);
      expect(m.notes).toContain("Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.");
      expect(m.totals.some((t) => /USt/.test(t.label))).toBe(false);
    }
  });

  it("Inhaltsbeginn wächst mit dem Angabenblock, damit nichts überlappt", () => {
    const t = tpl("colorHeader");
    expect(firstContentTopMm(t, 3)).toBe(88);
    expect(firstContentTopMm(t, 7)).toBeCloseTo(50 + 7 * INFO_ROW_MM + 6, 5);
    // Leiste: ab sechs Angaben (ohne Nummer) eine zweite Zeile
    const l = tpl("horizon");
    expect(firstContentTopMm(l, 6)).toBeCloseTo(LEISTE.barTop + leisteHeightMm(5) + 5, 5);
    expect(firstContentTopMm(l, 7)).toBeGreaterThan(firstContentTopMm(l, 6));
    expect(buildRenderModel(t, company, doc).firstTopMm).toBe(firstContentTopMm(t, buildRenderModel(t, company, doc).info.length));
    // Klassisch: DIN 5008 Form B (98,4 mm), mehr nur bei langem Angabenblock
    expect(firstContentTopMm({ layout: "CLASSIC", infoBlockPosition: "RIGHT" })).toBe(98.4);
    expect(firstContentTopMm({ layout: "CLASSIC", infoBlockPosition: "RIGHT" }, 9)).toBeGreaterThan(98.4);
  });

  it("Tönung mischt die Primärfarbe auf Weiß", () => {
    expect(tint("#000000", 0.1)).toBe("#e6e6e6");
    expect(tint("#4F46E5", 0)).toBe("#ffffff");
    expect(tint("#4F46E5", 1)).toBe("#4f46e5");
    expect(tint("kaputt", 0.5)).toBe("#f3f4f6");
  });

  it("Monogramm ohne Logo", () => {
    expect(monogram("Erika Muster")).toBe("EM");
    expect(monogram("Muster Digital GmbH")).toBe("MD");
  });
});

describe("Render-Modell ist serialisierbar", () => {
  /** Server-Komponenten reichen das Modell an Client-Komponenten weiter (Galerie, Vorschau) – Funktionen gehen dabei nicht */
  const functionsIn = (v: unknown, path = "model"): string[] =>
    typeof v === "function"
      ? [path]
      : v && typeof v === "object"
        ? Object.entries(v).flatMap(([k, x]) => functionsIn(x, `${path}.${k}`))
        : [];

  it("enthält keine Funktionen – für alle Varianten, Sprachen und mehrteilige Angebote", () => {
    for (const key of Object.keys(TEMPLATE_PRESETS) as (keyof typeof TEMPLATE_PRESETS)[])
      for (const language of ["DE", "EN"] as const) {
        const m = buildRenderModel(tpl(key), company, { ...doc, language });
        expect(functionsIn(m), `${key}/${language}`).toEqual([]);
        expect(() => structuredClone(m)).not.toThrow();
      }
  });
});

describe("Betreff und Konditionen auf einfachen Dokumenten", () => {
  it("Betreff steht im Modell, leer bleibt er weg; Konditionen ohne Gliederung erscheinen unter der Summe", () => {
    const structure = { salutation: "Liebe Anna,", parts: [], costNotes: [], conditions: ["**Mitwirkung:** Zugänge rechtzeitig"], notIncluded: [], notIncludedIntro: "", paymentPlan: null };
    const m = buildRenderModel(tpl("studio"), company, { ...doc, subject: "  Betreuung November  ", structure });
    expect(m.subject).toBe("Betreuung November");
    expect(m.salutation).toBe("Liebe Anna,");
    expect(m.extras.map((e) => e.items)).toEqual([["**Mitwirkung:** Zugänge rechtzeitig"]]);
    expect(m.proposal).toBeNull();
    expect(buildRenderModel(tpl("studio"), company, { ...doc, subject: " " }).subject).toBeNull();
  });
});

describe("Verknüpfung Editor ↔ Vorschau", () => {
  it("Positionszeilen kennen ihre Position im Editor, auch wenn Abschnitte umsortieren", () => {
    const item = (title: string, section: string) => ({ ...doc.items[0], title, section });
    const structure = {
      salutation: "",
      parts: [{ key: "A", title: "Teil", summary: "", period: "", description: "", sections: [{ key: "A1", title: "Erst", period: "", description: "", result: "", notes: [], billing: "", estimate: false, mode: "" as const, option: false, cycle: "" as const, invoiceInterval: "" as const, inAdvance: false, condition: "", sumLabel: "", costTitle: "", amountMax: null }] }],
      costNotes: [], conditions: [], notIncluded: [], notIncludedIntro: "", paymentPlan: null,
    };
    const m = buildRenderModel(tpl("studio"), company, { ...doc, kind: "INVOICE", items: [item("im Abschnitt", "A1"), item("frei", "")], structure });
    const items = m.rows.flatMap((r) => (r.kind === "item" ? [[r.title, r.source]] : []));
    // Freie Positionen stehen vor der Gliederung, behalten aber ihren Index
    expect(items).toEqual([["frei", 1], ["im Abschnitt", 0]]);
  });

  it("Listen unter der Summe tragen ihren Schlüssel", () => {
    const structure = { salutation: "", parts: [], costNotes: ["Reisekosten"], conditions: [], notIncluded: ["Lizenzen"], notIncludedIntro: "", paymentPlan: null };
    const m = buildRenderModel(tpl("studio"), company, { ...doc, structure });
    expect(m.extras.map((e) => e.key)).toEqual(["costNotes", "notIncluded"]);
  });
});

describe("Platzhalter der Textbausteine im Dokument", () => {
  it("Zahlungsziel aus Rechnungs- und Fälligkeitsdatum, Stundensatz aus den Einstellungen", () => {
    const structure = { salutation: "", parts: [], costNotes: [], conditions: ["**Zahlung:** in {zahlungsziel} Tagen", "**Änderungen:** zu {stundensatz}"], notIncluded: [], notIncludedIntro: "", paymentPlan: null };
    const m = buildRenderModel(tpl("studio"), { ...company, defaultHourlyRate: 95 } as typeof company, { ...doc, structure });
    expect(m.extras[0].items[0]).toBe("**Zahlung:** in 14 Tagen");
    expect(m.extras[0].items[1]).toMatch(/^\*\*Änderungen:\*\* zu 95,00\s€$/);
  });
});

describe("Platzhalter auf Englisch", () => {
  it("Betrag und Datum im englischen Format", () => {
    const structure = { salutation: "", parts: [], costNotes: [], conditions: ["**Changes:** at {stundensatz}", "**Validity:** until {gueltig_bis}"], notIncluded: [], notIncludedIntro: "", paymentPlan: null };
    const m = buildRenderModel(tpl("studio"), { ...company, defaultHourlyRate: 95 } as typeof company, { ...doc, kind: "QUOTE", validUntil: "2026-12-21", structure, language: "EN" });
    expect(m.extras[0].items).toEqual(["**Changes:** at €95.00", "**Validity:** until 21/12/2026"]);
  });
});
