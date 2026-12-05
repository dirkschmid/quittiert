import type { SectionTab } from "@/components/section-tabs";

export type ReportSection = "ustva" | "euer" | "auswertungen" | "jahresabschluss";

/**
 * Bereichsreiter der Berichte. Jahr und Zeitraum wandern mit, damit der Wechsel zwischen Umsatzsteuer, EÜR und
 * Auswertungen denselben Zeitraum zeigt; der Jahresabschluss nimmt das Jahr mit.
 */
export function reportSections(active: ReportSection, { year, code, smallBusiness }: { year: number; code?: string; smallBusiness: boolean }): SectionTab[] {
  const report = (bericht: string) => `/berichte?${new URLSearchParams({ bericht, jahr: String(year), ...(code ? { zeitraum: code } : {}) })}`;
  return [
    { href: report("ustva"), label: smallBusiness ? "Kleinunternehmer" : "Umsatzsteuer", active: active === "ustva" },
    { href: report("euer"), label: "EÜR", active: active === "euer" },
    { href: report("auswertungen"), label: "Auswertungen", active: active === "auswertungen" },
    { href: `/berichte/jahresabschluss?jahr=${year}`, label: "Jahresabschluss", active: active === "jahresabschluss" },
  ];
}
