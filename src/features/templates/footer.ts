import type { CompanySettingsData } from "@/features/settings/queries";
import { formatIban } from "@/lib/validation";
import type { TemplateConfig } from "./types";
import { docTexts, type DocLang } from "@/lib/doc-i18n";

const lines = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join("\n");

/** Erzeugt die Fußzeilen-Spalten aus den Firmeneinstellungen (Pflichtangaben § 35a GmbHG / § 14 UStG). */
export function autoFooterColumns(c: CompanySettingsData | null, count: 3 | 4, lang: DocLang = "DE"): string[] {
  const T = docTexts(lang);
  if (!c) return Array(count).fill("Firmendaten in den Einstellungen hinterlegen");

  const address = lines(c.companyName, c.street, `${c.zip} ${c.city}`);
  const contact = lines(c.phone && `${T.phone} ${c.phone}`, c.email, c.website);
  const bank = lines(
    c.bankName,
    c.iban && `IBAN ${formatIban(c.iban)}`,
    c.bic && `BIC ${c.bic}`,
    c.accountHolder && c.accountHolder !== c.companyName && `${T.holder}: ${c.accountHolder}`,
  );
  const legal = lines(
    c.ownerName && (c.legalForm && /GmbH|UG|AG/.test(c.legalForm) ? `${T.manager}: ${c.ownerName}` : lang === "EN" ? `Owner: ${c.ownerName}` : `Inhaber: ${c.ownerName}`),
    c.registerCourt,
    c.registerNumber,
    c.vatId && `${T.vatId} ${c.vatId}`,
    c.taxNumber && `${T.taxNo} ${c.taxNumber}`,
  );

  return count === 3 ? [lines(address, contact), bank, legal] : [address, contact, bank, legal];
}

export function resolveFooterColumns(t: TemplateConfig, c: CompanySettingsData | null, lang: DocLang = "DE"): string[] {
  if (t.footerAutoFill) return autoFooterColumns(c, t.footerColumnCount, lang);
  const manual = [t.footerColumn1, t.footerColumn2, t.footerColumn3, t.footerColumn4];
  return manual.slice(0, t.footerColumnCount).map((v) => v ?? "");
}

/** Fußzeile „Editorial“: Kontakt (dunkel) und Steuer-/Bankdaten (grau) in drei Spalten; leere Angaben entfallen. */
export type EditorialFooter = {
  /** je Spalte die Zeilen in Dunkel: Name · T Telefon | Straße · M E-Mail | PLZ Ort · W Website */
  main: string[][];
  /** je Spalte die Zeilen in Grau: FA · St.-Nr. · USt-IdNr. | Bank · BIC | IBAN */
  sub: string[][];
  /** Höhe des Blocks inkl. Balken in mm (für Seitenumbruch und Position der Seitenzahl) */
  heightMm: number;
};

/** Farben der Fußzeile „Editorial“: Hauptangaben tiefschwarz, Steuer- und Bankdaten dunkelgrau */
export const EDITORIAL_INK = "#0F172A";
export const EDITORIAL_MUTED = "#64748B";
export const EDITORIAL_LINE_MM = 3.45; // 6.5 pt × Zeilenhöhe 1,5
export const EDITORIAL_BAR_MM = 0.7;
export const EDITORIAL_GAP_MM = 2.5;
export const EDITORIAL_SUB_GAP_MM = 1.2;

const compact = (...parts: (string | null | undefined | false)[]) => parts.filter((p): p is string => !!p && !!p.trim());

export function editorialFooter(t: TemplateConfig, c: CompanySettingsData | null, lang: DocLang = "DE"): EditorialFooter {
  const T = docTexts(lang);
  let main: string[][];
  let sub: string[][];
  if (!t.footerAutoFill) {
    // Freitext: je Spalte die ersten beiden Zeilen dunkel, der Rest grau
    const cols = [t.footerColumn1, t.footerColumn2, t.footerColumn3].map((v) => compact(...(v ?? "").split("\n")));
    main = cols.map((l) => l.slice(0, 2));
    sub = cols.map((l) => l.slice(2));
  } else if (!c) {
    main = [["Firmendaten in den Einstellungen hinterlegen"], [], []];
    sub = [[], [], []];
  } else {
    const isCompany = !!c.legalForm && /GmbH|UG|AG|KG|OHG|e\.\s?V/i.test(c.legalForm);
    main = [
      compact(c.companyName, c.phone && `T ${c.phone}`),
      compact(c.street, c.email && `M ${c.email}`),
      compact(`${c.zip ?? ""} ${c.city ?? ""}`, c.website && `W ${c.website.replace(/^https?:\/\//, "")}`),
    ];
    sub = [
      compact(
        c.taxOffice && `${lang === "EN" ? "Tax Office" : "FA"} ${c.taxOffice.replace(/^(FA|Finanzamt)\s+/i, "")}`,
        c.taxNumber && `${T.taxNo} ${c.taxNumber}`,
        c.vatId && `${T.vatId} ${c.vatId}`,
        isCompany && c.ownerName && `GF ${c.ownerName}`,
        [c.registerCourt, c.registerNumber].filter(Boolean).join(" "),
      ),
      compact(c.bankName, c.bic && `BIC ${c.bic}`),
      compact(c.iban && `IBAN ${formatIban(c.iban)}`, c.accountHolder && c.accountHolder !== c.companyName && `Inh. ${c.accountHolder}`),
    ];
  }
  const mainLines = Math.max(1, ...main.map((l) => l.length));
  const subLines = Math.max(0, ...sub.map((l) => l.length));
  const heightMm = EDITORIAL_BAR_MM + EDITORIAL_GAP_MM + mainLines * EDITORIAL_LINE_MM + (subLines ? EDITORIAL_SUB_GAP_MM + subLines * EDITORIAL_LINE_MM : 0);
  return { main, sub, heightMm };
}
