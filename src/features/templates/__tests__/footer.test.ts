import { describe, expect, it } from "vitest";
import type { CompanySettingsData } from "@/features/settings/queries";
import { EDITORIAL_LINE_MM, editorialFooter } from "../footer";
import { buildRenderModel } from "../render-model";
import { TEMPLATE_DEFAULTS, TEMPLATE_PRESETS } from "../types";

const company = {
  companyName: "Erika Muster",
  ownerName: "Erika Muster",
  legalForm: null,
  street: "Musterstraße 1",
  zip: "12345",
  city: "Berlin",
  phone: "030 123456",
  email: "mail@example.com",
  website: null,
  taxOffice: "Musterstadt",
  taxNumber: "30/123/45678",
  vatId: null,
  registerCourt: null,
  registerNumber: null,
  bankName: "Musterbank",
  bic: "COBADEFFXXX",
  iban: "DE89370400440532013000",
  accountHolder: "Erika Muster",
} as unknown as CompanySettingsData;

const t = { ...TEMPLATE_DEFAULTS, ...TEMPLATE_PRESETS.editorial.style };

describe("Fußzeile „Editorial Mono“", () => {
  it("Kontakt oben, Finanzamt/Steuer und Bank darunter, je drei Spalten", () => {
    const f = editorialFooter(t, company);
    expect(f.main).toEqual([
      ["Erika Muster", "T 030 123456"],
      ["Musterstraße 1", "M mail@example.com"],
      ["12345 Berlin"],
    ]);
    expect(f.sub).toEqual([["FA Musterstadt", "St.-Nr. 30/123/45678"], ["Musterbank", "BIC COBADEFFXXX"], ["IBAN DE89 3704 0044 0532 0130 00"]]);
  });

  it("leere Angaben entfallen ohne Lücken, die Höhe passt sich an", () => {
    const sparse = { ...company, phone: null, bankName: null, bic: null, iban: null, taxOffice: "Finanzamt Musterstadt" } as unknown as CompanySettingsData;
    const f = editorialFooter(t, sparse);
    expect(f.main[0]).toEqual(["Erika Muster"]);
    expect(f.sub).toEqual([["FA Musterstadt", "St.-Nr. 30/123/45678"], [], []]);
    const full = editorialFooter(t, company);
    expect(full.heightMm - f.heightMm).toBeCloseTo(0, 5); // zwei Zeilen oben, zwei unten – gleich hoch
    const noSub = editorialFooter(t, { ...sparse, taxOffice: null, taxNumber: null } as unknown as CompanySettingsData);
    expect(noSub.sub.every((l) => l.length === 0)).toBe(true);
    expect(f.heightMm - noSub.heightMm).toBeGreaterThan(2 * EDITORIAL_LINE_MM);
  });

  it("Freitext: Zeile 1–2 dunkel, ab Zeile 3 grau", () => {
    const f = editorialFooter({ ...t, footerAutoFill: false, footerColumn1: "Name\nT 123\nFA Mitte\nSt.-Nr. 1", footerColumn2: "Straße", footerColumn3: null }, company);
    expect(f.main).toEqual([["Name", "T 123"], ["Straße"], []]);
    expect(f.sub).toEqual([["FA Mitte", "St.-Nr. 1"], [], []]);
  });

  it("Render-Modell reserviert Platz für die Fußzeile, Spalten-Stil bleibt unverändert", () => {
    const doc = {
      kind: "INVOICE" as const, number: "EM-R-20261113-0001", isDraft: false, issueDate: "2026-11-13", serviceDateStart: "2026-11-13", serviceDateEnd: "", dueDate: "", validUntil: "",
      buyer: { name: "Kunde", contact: "", street: "", zip: "", city: "", countryCode: "DE", vatId: "", email: "", customerNumber: "" },
      items: [], introText: null, closingText: null, leitwegId: "", purchaseOrderReference: "", taxExemptionReason: "",
    };
    const m = buildRenderModel(t, company, doc);
    expect(m.editorialFooter).not.toBeNull();
    expect(m.footerReserveMm).toBeCloseTo(10 + m.editorialFooter!.heightMm + 4, 5);
    expect(buildRenderModel(TEMPLATE_DEFAULTS, company, doc).editorialFooter).toBeNull();
  });
});
