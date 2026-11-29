/** Private Steuern: gehören nicht in die EÜR, auch wenn sie ans selbe Finanzamt gehen */
const PRIVATE_TAX = /einkommen(?:s)?steuer|\best\b|est-?vz|kirchensteuer|kist\b|solidarit|\bsoli\b|kfz-?steuer|grundsteuer|hundesteuer/i;

/**
 * Sieht der Umsatz nach Umsatzsteuer ans oder vom Finanzamt aus? Name oder Verwendungszweck deuten aufs Finanzamt bzw.
 * auf Umsatzsteuer, und nichts im Text deutet auf eine private Steuer (Einkommensteuer-Vorauszahlung usw.).
 */
export const looksLikeTaxOffice = (t: { counterpartyName: string | null; purpose: string }) => {
  const text = `${t.counterpartyName ?? ""} ${t.purpose}`;
  if (PRIVATE_TAX.test(text)) return false;
  return /finanzamt|finanzkasse|bundeskasse|steuerkasse/i.test(t.counterpartyName ?? "") || /umsatzsteuer|\bust\b|ust-?va|ust-?vz/i.test(t.purpose);
};
