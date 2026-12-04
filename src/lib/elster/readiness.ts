import { toElsterTaxNumber } from "./tax-number";

type CompanyForElster = { isSmallBusiness: boolean; taxNumber: string | null; taxState: string | null };

/** Was für die Datei für Mein ELSTER fehlt, in einem Satz für die Oberfläche; null, wenn alles da ist. */
export function elsterReadiness(company: CompanyForElster | null): string | null {
  if (!company) return "Trag zuerst deine Firmendaten in den Einstellungen ein.";
  if (company.isSmallBusiness) return "Als Kleinunternehmer gibst du keine Voranmeldung ab.";
  if (!company.taxNumber) return "Für die Datei braucht quittiert deine Steuernummer. Trag sie in den Einstellungen ein.";
  if (!company.taxState) return "Für die Datei braucht quittiert das Bundesland deines Finanzamts. Wähl es in den Einstellungen bei der Steuernummer.";
  const r = toElsterTaxNumber(company.taxNumber, company.taxState);
  return r.ok ? null : `${r.message} Korrigier sie in den Einstellungen.`;
}
