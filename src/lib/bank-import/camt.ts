import { convert } from "xmlbuilder2";
import type { ParsedTransaction, ParseResult } from "./types";
import { cleanText, normalizeIban, parseBankAmount } from "./normalize";

/**
 * ISO 20022 CAMT.053 (Kontoauszug) – Versionen .001.02 bis .001.08.
 * Sammelbuchungen (mehrere TxDtls in einem Ntry) werden in Einzelumsätze aufgeteilt.
 */

type Node = Record<string, unknown>;
const arr = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const txt = (v: unknown): string => {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (typeof v === "object" && "#" in (v as Node)) return String((v as Node)["#"]);
  return "";
};
const at = (n: unknown, ...path: string[]): unknown => path.reduce<unknown>((cur, k) => (cur && typeof cur === "object" ? (Array.isArray(cur) ? (cur[0] as Node)?.[k] : (cur as Node)[k]) : undefined), n);
const date = (n: unknown) => {
  const d = txt(at(n, "Dt")) || txt(at(n, "DtTm"));
  return d ? d.slice(0, 10) : null;
};

/** Partei-Name in .02 (Dbtr/Nm) und .08 (Dbtr/Pty/Nm) */
const partyName = (p: unknown) => cleanText(txt(at(p, "Nm")) || txt(at(p, "Pty", "Nm"))) || null;

export function parseCamt053(xml: string): ParseResult {
  // Namespace-Präfixe entfernen (z. B. <camt:Ntry>), Attribute bleiben erhalten
  const stripped = xml.replace(/<(\/?)[A-Za-z0-9_]+:/g, "<$1");
  const doc = convert(stripped, { format: "object" }) as Node;
  const root = (doc.Document ?? doc) as Node;
  const statements = arr(at(root, "BkToCstmrStmt", "Stmt") as Node | Node[]);
  if (!statements.length) throw new Error("Kein CAMT.053-Kontoauszug (BkToCstmrStmt/Stmt) gefunden");

  const transactions: ParsedTransaction[] = [];
  let skipped = 0;
  let accountIban: string | null = null;

  for (const stmt of statements) {
    const iban = normalizeIban(txt(at(stmt, "Acct", "Id", "IBAN")));
    accountIban ??= iban;
    for (const ntry of arr(stmt.Ntry as Node | Node[])) {
      const status = txt(at(ntry, "Sts", "Cd")) || txt(at(ntry, "Sts"));
      if (status && status !== "BOOK") { skipped++; continue; } // vorgemerkt (PDNG) / Info
      const credit = txt(ntry.CdtDbtInd) === "CRDT";
      const bookingDate = date(ntry.BookgDt);
      if (!bookingDate) { skipped++; continue; }
      const entryAmount = parseBankAmount(txt(ntry.Amt));
      const currency = (ntry.Amt as Node)?.["@Ccy"] as string | undefined;
      const details = arr(at(ntry, "NtryDtls", "TxDtls") as Node | Node[]);
      const parts = details.length ? details : [null];

      for (const tx of parts) {
        const amt = tx ? parseBankAmount(txt(at(tx, "Amt")) || txt(at(tx, "AmtDtls", "TxAmt", "Amt"))) : null;
        const value = details.length > 1 && amt !== null ? amt : entryAmount;
        if (value === null) { skipped++; continue; }
        const counterparty = credit ? at(tx, "RltdPties", "Dbtr") : at(tx, "RltdPties", "Cdtr");
        const counterpartyAcct = credit ? at(tx, "RltdPties", "DbtrAcct", "Id", "IBAN") : at(tx, "RltdPties", "CdtrAcct", "Id", "IBAN");
        const ustrd = arr(at(tx, "RmtInf", "Ustrd") as unknown).map(txt);
        const purpose = cleanText(ustrd.join(" ") || txt(ntry.AddtlNtryInf));
        transactions.push({
          date: bookingDate,
          valueDate: date(ntry.ValDt),
          amount: credit ? Math.abs(value) : -Math.abs(value),
          currency: currency ?? "EUR",
          counterpartyName: partyName(counterparty),
          counterpartyIban: normalizeIban(txt(counterpartyAcct)),
          purpose,
          bankReference: cleanText([txt(at(tx, "Refs", "EndToEndId")), txt(at(tx, "Refs", "AcctSvcrRef")), txt(ntry.AcctSvcrRef), txt(ntry.NtryRef)].find((r) => r && !/^(NOTPROVIDED|NONREF)$/i.test(r.trim())) ?? "") || null,
          accountIban: iban,
        });
      }
    }
  }
  return { format: "CAMT.053", accountIban, transactions, skipped, warnings: [] };
}
