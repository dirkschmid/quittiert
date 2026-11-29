import { calculate } from "./calc";
import { UNIT_CODES } from "./units";
import { isLeitwegChecksumValid, isLeitwegFormat, isValidIban, isValidVatId } from "./validation";
import { buyerReferenceOf, type XRechnungInput } from "./xrechnung";

/**
 * Vorab-Prüfung vor dem XRechnung-Export – deckt die häufigsten Ablehnungsgründe ab
 * (EN 16931 Kernregeln + XRechnung-Regeln BR-DE-*). Ersetzt keine vollständige
 * Schematron-Validierung durch den KoSIT-Validator, verhindert aber typische Fehler.
 */

export type CheckLevel = "error" | "warning";

export type CheckResult = {
  id: string;
  label: string;
  ok: boolean;
  level: CheckLevel;
  hint?: string;
  ref?: string;
  /** Wo der Nutzer das beheben kann */
  fix?: "settings" | "customer" | "einvoice" | "items" | "dates";
};

/** Eingabe darf unvollständig sein (Entwurf). */
export type CheckInput = Omit<XRechnungInput, "number"> & { number?: string | null };

export function checkXRechnung(i: CheckInput): CheckResult[] {
  const s = i.seller;
  const b = i.buyer;
  const results: CheckResult[] = [];
  const calc = calculate(i.items, { smallBusiness: s.isSmallBusiness });
  const add = (r: Omit<CheckResult, "level"> & { level?: CheckLevel }) => results.push({ level: "error", ...r });

  // ── Verkäufer ──
  add({
    id: "seller-address",
    label: "Anschrift des Verkäufers vollständig",
    ok: !!(s.name && s.street && s.zip && s.city && s.countryCode),
    ref: "BT-27, BT-35–BT-40",
    hint: "Firmenname, Straße, PLZ und Ort in den Einstellungen ergänzen.",
    fix: "settings",
  });
  const hasVat = !!s.vatId && isValidVatId(s.vatId);
  add({
    id: "seller-vat",
    label: hasVat ? "USt-IdNr. des Verkäufers vorhanden" : s.taxNumber ? "Steuernummer des Verkäufers vorhanden" : "USt-IdNr. oder Steuernummer des Verkäufers",
    ok: hasVat || !!s.taxNumber,
    level: "error",
    ref: "BT-31 / BT-32 · BR-S-02",
    hint: "Mindestens USt-IdNr. oder Steuernummer in den Einstellungen hinterlegen.",
    fix: "settings",
  });
  add({
    id: "seller-contact",
    label: "Kontakt des Verkäufers (Name, Telefon, E-Mail)",
    ok: !!(s.email && s.phone && (s.contactName || s.name)),
    ref: "BG-6 · BR-DE-2, BR-DE-6, BR-DE-7",
    hint: "Telefon und E-Mail sind in der XRechnung Pflicht.",
    fix: "settings",
  });
  add({
    id: "seller-endpoint",
    label: "Elektronische Adresse des Verkäufers",
    ok: !!s.email,
    ref: "BT-34",
    hint: "E-Mail-Adresse in den Einstellungen hinterlegen.",
    fix: "settings",
  });
  const sepa = (i.paymentMeansCode || "58") === "58";
  add({
    id: "seller-iban",
    label: "IBAN hinterlegt und gültig",
    ok: !sepa || (!!s.iban && isValidIban(s.iban)),
    ref: "BT-84 · BR-DE-19",
    hint: "Für SEPA-Überweisung (Code 58) ist die IBAN Pflicht.",
    fix: "settings",
  });

  // ── Käufer ──
  add({
    id: "buyer-address",
    label: "Name und Anschrift des Käufers vollständig",
    ok: !!(b.name && b.city && b.zip && b.countryCode),
    ref: "BT-44, BT-52, BT-53, BT-55 · BR-DE-8, BR-DE-9",
    hint: "Kunde auswählen oder Anschrift ergänzen.",
    fix: "customer",
  });
  const buyerRef = buyerReferenceOf(i);
  const auto: Partial<Record<typeof buyerRef.source, string>> = { order: "Bestellnummer", customer: "Kundennummer", number: "Rechnungsnummer" };
  add({
    id: "buyer-reference",
    label: auto[buyerRef.source] ? `Käuferreferenz automatisch aus der ${auto[buyerRef.source]}` : "Käuferreferenz / Leitweg-ID ausgefüllt",
    // Im Entwurf gibt es noch keine Nummer: sie kommt beim Festschreiben und dient dann als Käuferreferenz
    ok: !!buyerRef.value || buyerRef.source === "number",
    ref: "BT-10 · BR-DE-15",
    hint: "Bei Behörden die Leitweg-ID, sonst eine Referenz des Kunden (z. B. Bestellnummer, Kostenstelle).",
    fix: "einvoice",
  });
  if (b.leitwegId) {
    const fmt = isLeitwegFormat(b.leitwegId);
    add({
      id: "leitweg-format",
      label: fmt && isLeitwegChecksumValid(b.leitwegId) ? "Leitweg-ID formal gültig" : fmt ? "Leitweg-ID: Prüfziffer prüfen" : "Leitweg-ID: Format ungültig",
      ok: fmt && isLeitwegChecksumValid(b.leitwegId),
      level: fmt ? "warning" : "error",
      ref: "KoSIT Leitweg-ID",
      hint: "Format: Grobadressierung-Feinadressierung-Prüfziffer, z. B. 04011000-12345-03.",
      fix: "einvoice",
    });
  }
  add({
    id: "buyer-endpoint",
    label: "Elektronische Adresse des Käufers",
    ok: !!(b.leitwegId || b.email),
    ref: "BT-49",
    hint: "Leitweg-ID oder E-Mail-Adresse des Kunden hinterlegen.",
    fix: "customer",
  });

  // ── Positionen ──
  const validUnits = i.items.every((it) => it.unitCode in UNIT_CODES);
  add({
    id: "items-present",
    label: "Mindestens eine Position mit Bezeichnung",
    ok: i.items.length > 0 && i.items.every((it) => it.title.trim()),
    ref: "BG-25 · BR-16, BR-25",
    fix: "items",
  });
  add({
    id: "units",
    label: "Gültige ISO-Einheitencodes verwendet",
    ok: validUnits,
    ref: "BT-130 · UN/ECE Rec. 20",
    fix: "items",
  });
  const correction = i.typeCode === "384";
  add({
    id: "prices",
    label: correction ? "Preise positiv, Mengen negiert (Storno)" : "Keine negativen Preise oder Mengen",
    ok: i.items.every((it) => it.unitPrice >= 0 && (correction ? it.quantity !== 0 : it.quantity > 0)),
    ref: "BR-27",
    fix: "items",
  });
  if (correction) {
    add({
      id: "preceding-invoice",
      label: "Bezug zur stornierten Rechnung (Nummer & Datum)",
      ok: !!(i.precedingInvoice?.number && i.precedingInvoice.issueDate),
      ref: "BG-3 · BT-25, BT-26",
    });
  }

  // ── Steuern ──
  const cats = new Set(calc.lines.map((l) => l.taxCategory));
  if (cats.has("E") && !s.isSmallBusiness) {
    add({
      id: "exemption-reason",
      label: "Befreiungsgrund für steuerfreie Positionen",
      ok: !!i.taxExemptionReason?.trim(),
      ref: "BT-120 · BR-E-10",
      hint: "z. B. „Steuerfrei nach § 4 Nr. 21 UStG“.",
      fix: "einvoice",
    });
  }
  if (cats.has("AE") || cats.has("K")) {
    // BR-AE-02 / BR-IC-02: Bei Reverse Charge muss auch die USt-IdNr. des Verkäufers (BT-31) auf der Rechnung stehen
    add({
      id: "seller-vat-rc",
      label: "Eigene USt-IdNr. (Reverse Charge / innergem. Lieferung)",
      ok: hasVat,
      ref: "BT-31 · BR-AE-02, BR-IC-02",
      hint: "Beim Bundeszentralamt für Steuern beantragen und in den Einstellungen eintragen – auch als Kleinunternehmer.",
      fix: "settings",
    });
    add({
      id: "buyer-vat",
      label: "USt-IdNr. des Käufers (Reverse Charge / innergem. Lieferung)",
      ok: !!b.vatId && isValidVatId(b.vatId),
      ref: "BT-48 · BR-AE-02, BR-IC-02",
      fix: "customer",
    });
  }

  // ── Daten ──
  add({
    id: "due-or-terms",
    label: "Fälligkeitsdatum oder Zahlungsbedingungen",
    // BR-CO-25 gilt nur bei positivem Zahlbetrag – bei Storno/Gutschrift entfällt die Pflicht
    ok: !!(i.dueDate || i.paymentTermsText?.trim()) || calc.gross <= 0,
    ref: "BT-9 / BT-20 · BR-CO-25",
    fix: "dates",
  });
  add({
    id: "service-date",
    label: "Leistungsdatum / -zeitraum angegeben",
    ok: !!i.serviceDateStart,
    level: "warning",
    ref: "BT-72 / BG-14 · § 14 Abs. 4 Nr. 6 UStG",
    hint: "Ohne Angabe gilt das Rechnungsdatum als Leistungsdatum – besser explizit angeben.",
    fix: "dates",
  });
  add({
    id: "totals",
    label: "Summen und Steuerbeträge rechnerisch konsistent",
    // Rechnung: Betrag ≥ 0 · Storno/Korrektur (384): Betrag ≤ 0
    ok: correction ? calc.gross <= 0 : calc.gross >= 0,
    ref: "BR-CO-10, BR-CO-13–15",
  });

  return results;
}

export const hasBlockingErrors = (r: CheckResult[]) => r.some((c) => !c.ok && c.level === "error");
