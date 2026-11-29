export type ParsedTransaction = {
  date: string; // Buchungstag YYYY-MM-DD
  valueDate: string | null;
  amount: number; // + Eingang, − Ausgang
  currency: string;
  counterpartyName: string | null;
  counterpartyIban: string | null;
  purpose: string;
  bankReference: string | null;
  accountIban: string | null;
};

export type ParseResult = {
  format: string;
  accountIban: string | null;
  transactions: ParsedTransaction[];
  /** übersprungene Zeilen (z. B. vorgemerkte Umsätze, unlesbare Beträge) */
  skipped: number;
  warnings: string[];
};
