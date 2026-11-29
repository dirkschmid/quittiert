import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { parseBankFile, transactionHashes } from "../bank-import";
import { nameSimilarity, numberInPurpose, suggestMatches, type MatchTarget } from "../payment-matching";

const enc = (s: string, encoding: BufferEncoding = "utf8") => new Uint8Array(Buffer.from(s, encoding));

const CAMT = `<?xml version="1.0" encoding="UTF-8"?>
<camt:Document xmlns:camt="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08">
 <camt:BkToCstmrStmt><camt:Stmt>
  <camt:Acct><camt:Id><camt:IBAN>DE89370400440532013000</camt:IBAN></camt:Id></camt:Acct>
  <camt:Ntry>
   <camt:Amt Ccy="EUR">4760.00</camt:Amt><camt:CdtDbtInd>CRDT</camt:CdtDbtInd><camt:Sts><camt:Cd>BOOK</camt:Cd></camt:Sts>
   <camt:BookgDt><camt:Dt>2026-11-10</camt:Dt></camt:BookgDt><camt:ValDt><camt:Dt>2026-11-10</camt:Dt></camt:ValDt>
   <camt:AcctSvcrRef>2026111012345</camt:AcctSvcrRef>
   <camt:NtryDtls><camt:TxDtls>
    <camt:Refs><camt:EndToEndId>NOTPROVIDED</camt:EndToEndId></camt:Refs>
    <camt:RltdPties><camt:Dbtr><camt:Pty><camt:Nm>Nordlicht Medien GmbH</camt:Nm></camt:Pty></camt:Dbtr>
     <camt:DbtrAcct><camt:Id><camt:IBAN>DE02120300000000202051</camt:IBAN></camt:Id></camt:DbtrAcct></camt:RltdPties>
    <camt:RmtInf><camt:Ustrd>RE-NM-261103-</camt:Ustrd><camt:Ustrd>001 vielen Dank</camt:Ustrd></camt:RmtInf>
   </camt:TxDtls></camt:NtryDtls>
  </camt:Ntry>
  <camt:Ntry>
   <camt:Amt Ccy="EUR">150.00</camt:Amt><camt:CdtDbtInd>DBIT</camt:CdtDbtInd><camt:Sts><camt:Cd>BOOK</camt:Cd></camt:Sts>
   <camt:BookgDt><camt:Dt>2026-11-11</camt:Dt></camt:BookgDt>
   <camt:NtryDtls>
    <camt:TxDtls><camt:Amt Ccy="EUR">100.00</camt:Amt><camt:RltdPties><camt:Cdtr><camt:Nm>Serverwerk Online GmbH</camt:Nm></camt:Cdtr></camt:RltdPties><camt:RmtInf><camt:Ustrd>R0024512893</camt:Ustrd></camt:RmtInf></camt:TxDtls>
    <camt:TxDtls><camt:Amt Ccy="EUR">50.00</camt:Amt><camt:RltdPties><camt:Cdtr><camt:Nm>Telekom</camt:Nm></camt:Cdtr></camt:RltdPties><camt:RmtInf><camt:Ustrd>Rechnung 11/2026</camt:Ustrd></camt:RmtInf></camt:TxDtls>
   </camt:NtryDtls>
  </camt:Ntry>
  <camt:Ntry><camt:Amt Ccy="EUR">9.99</camt:Amt><camt:CdtDbtInd>DBIT</camt:CdtDbtInd><camt:Sts><camt:Cd>PDNG</camt:Cd></camt:Sts><camt:BookgDt><camt:Dt>2026-11-12</camt:Dt></camt:BookgDt></camt:Ntry>
 </camt:Stmt></camt:BkToCstmrStmt>
</camt:Document>`;

describe("CAMT.053", () => {
  const r = parseBankFile(enc(CAMT), "auszug.xml");
  it("liest Buchungen, Sammelbuchungen und überspringt vorgemerkte", () => {
    assert.equal(r.format, "CAMT.053");
    assert.equal(r.accountIban, "DE89370400440532013000");
    assert.equal(r.transactions.length, 3);
    assert.equal(r.skipped, 1);
    const [a, b, c] = r.transactions;
    assert.deepEqual([a.date, a.amount, a.counterpartyName, a.counterpartyIban], ["2026-11-10", 4760, "Nordlicht Medien GmbH", "DE02120300000000202051"]);
    assert.equal(a.purpose, "RE-NM-261103- 001 vielen Dank");
    assert.equal(a.bankReference, "2026111012345"); // NOTPROVIDED → AcctSvcrRef
    assert.deepEqual([b.amount, b.counterpartyName, c.amount], [-100, "Serverwerk Online GmbH", -50]);
  });
});

describe("Bank-CSV", () => {
  it("Sparkasse (CSV-CAMT, Windows-1252)", () => {
    const csv = `"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"
"DE89370400440532013000";"10.11.26";"10.11.26";"GUTSCHR. UEBERWEISUNG";"RE-2026-0029 Abschlag";"";"";"NOTPROVIDED";"";"";"";"Stadtkasse Musterstadt";"DE12500105170648489890";"INGDDEFFXXX";"2.000,00";"EUR";"Umsatz gebucht"
"DE89370400440532013000";"11.11.26";"11.11.26";"KARTENZAHLUNG";"Büromarkt Böttcher Beleg 2026-118734";"";"";"";"";"";"";"Büromarkt Böttcher AG";"";"";"-76,40";"EUR";"Umsatz gebucht"
"DE89370400440532013000";"12.11.26";"12.11.26";"LASTSCHRIFT";"Test";"";"";"";"";"";"";"X";"";"";"-1,00";"EUR";"Umsatz vorgemerkt"`;
    const r = parseBankFile(enc(csv, "latin1"));
    assert.equal(r.format, "Sparkasse (CSV)");
    assert.equal(r.transactions.length, 2);
    assert.equal(r.skipped, 1);
    assert.deepEqual([r.transactions[0].date, r.transactions[0].amount, r.transactions[0].counterpartyName], ["2026-11-10", 2000, "Stadtkasse Musterstadt"]);
    assert.equal(r.transactions[1].purpose, "Büromarkt Böttcher Beleg 2026-118734"); // Umlaute korrekt aus Windows-1252
    assert.equal(r.accountIban, "DE89370400440532013000");
  });

  it("Vivid: Kopfzeile Completed date, IBAN aus dem Dateinamen, Rechnungsnummer im Verwendungszweck", () => {
    const csv = `Completed date,Counterparty name,Reference,Payment amount,Payment currency
03.11.2026,MUSTERVEREIN BER,Rechnungsnummer 20260901-2 vom 2.11.2026,200,EUR
03.11.2026,Stichting Vivid Money,Deposit to interest rate account,-70,EUR
`;
    const r = parseBankFile(enc(csv), "Statement_DE02120300000000202051_2026-11-01_-_2026-11-15.csv");
    assert.equal(r.format, "Vivid (CSV)");
    assert.equal(r.accountIban, "DE02120300000000202051");
    assert.equal(r.transactions.length, 2);
    assert.deepEqual(
      [r.transactions[0].date, r.transactions[0].amount, r.transactions[0].currency, r.transactions[0].counterpartyName],
      ["2026-11-03", 200, "EUR", "MUSTERVEREIN BER"],
    );
    assert.equal(r.transactions[1].amount, -70);
    const target: MatchTarget = { type: "INVOICE", id: "x", number: "20260901-2", name: "Beispiel GmbH, Musterstiftung Berlin", gross: 200, open: 200, date: "2026-11-02" };
    const m = suggestMatches(r.transactions[0], [target]);
    assert.equal(m[0]?.confidence, 100);
  });

  it("Volksbank/VR mit Vorspann", () => {
    const csv = `Umsatzanzeige;;;
Konto;DE89 3704 0044 0532 0130 00;;
;;;
Bezeichnung Auftragskonto;IBAN Auftragskonto;BIC Auftragskonto;Bankname Auftragskonto;Buchungstag;Valutadatum;Name Zahlungsbeteiligter;IBAN Zahlungsbeteiligter;BIC (SWIFT-Code) Zahlungsbeteiligter;Buchungstext;Verwendungszweck;Betrag;Waehrung;Saldo nach Buchung;Bemerkung;Kategorie;Steuerrelevant;Glaeubiger ID;Mandatsreferenz
Geschäftskonto;DE89370400440532013000;GENODEF1XXX;VR Bank;03.11.2026;03.11.2026;Bergmann & Söhne KG;DE75512108001245126199;;Gutschrift;Zahlung;1.245,93;EUR;10.000,00;;;;;`;
    const r = parseBankFile(enc(csv));
    assert.equal(r.format, "Volksbank/VR (CSV)");
    assert.deepEqual([r.transactions[0].amount, r.transactions[0].counterpartyName, r.transactions[0].counterpartyIban], [1245.93, "Bergmann & Söhne KG", "DE75512108001245126199"]);
    assert.equal(r.accountIban, "DE89370400440532013000");
  });

  it("N26 (Komma, englische Beträge)", () => {
    const csv = `"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"
2026-11-05,2026-11-05,"Kaffeerösterei Albers",DE44500105175407324931,Income,"RE-2026-0025",Hauptkonto,642.60,,,
2026-11-06,2026-11-06,"Adobe Systems",,Presentment,"ADOBE *CREATIVE",Hauptkonto,-71.39,,,`;
    const r = parseBankFile(enc(csv));
    assert.equal(r.format, "N26 (CSV)");
    assert.deepEqual(r.transactions.map((t) => t.amount), [642.6, -71.39]);
    assert.equal(r.transactions[0].purpose, "RE-2026-0025");
  });

  it("Qonto", () => {
    const csv = `Status,Settlement date (UTC),Operation date (UTC),Total amount (incl. VAT),Currency,Counterparty name,Payment method,Reference,Transaction ID
settled,2026-11-07 10:12:00,2026-11-07 09:00:00,-129.90,EUR,Deutsche Bahn,card,Ticket Berlin-Leipzig,tx_123
declined,2026-11-08 10:12:00,2026-11-08 09:00:00,-5.00,EUR,Kiosk,card,,tx_124`;
    const r = parseBankFile(enc(csv));
    assert.equal(r.format, "Qonto (CSV)");
    assert.equal(r.transactions.length, 1);
    assert.deepEqual([r.transactions[0].date, r.transactions[0].amount, r.transactions[0].bankReference], ["2026-11-07", -129.9, "tx_123"]);
  });

  it("Kontist", () => {
    const csv = `booking_date;value_date;amount;currency;sender_receiver;iban;description
2026-11-09;2026-11-09;1938.22;EUR;Nordlicht Medien GmbH;DE02120300000000202051;Angebot AN-2026-0004`;
    const r = parseBankFile(enc(csv));
    assert.equal(r.format, "Kontist (CSV)");
    assert.equal(r.transactions[0].counterpartyName, "Nordlicht Medien GmbH");
  });

  it("Getrennte Soll-/Haben-Spalten und Vorzeichen am Ende", () => {
    const csv = `Buchungstag;Empfänger;Verwendungszweck;Soll;Haben
01.11.2026;Miete GmbH;Miete November;1.450,00;
02.11.2026;Kunde AG;RE-1;;500,00
03.11.2026;Test;Test;12,50-;`;
    const r = parseBankFile(enc(csv));
    assert.deepEqual(r.transactions.map((t) => t.amount), [-1450, 500, -12.5]);
  });

  it("verständlicher Fehler bei unbekanntem Format", () => {
    assert.throws(() => parseBankFile(enc("foo;bar\n1;2")), /Spalten nicht erkannt/);
    assert.throws(() => parseBankFile(enc("<x><BkToCstmrAcctRpt/></x>"), "a.xml"), /CAMT\.052/);
  });
});

describe("Duplikat-Fingerabdruck", () => {
  const t = { date: "2026-11-10", valueDate: null, amount: -3.5, currency: "EUR", counterpartyName: "Café", counterpartyIban: null, purpose: "Kaffee", bankReference: null, accountIban: "DE1" };
  it("identische Umsätze in einer Datei bleiben getrennt, erneuter Import ist stabil", () => {
    const a = transactionHashes([t, t]);
    assert.notEqual(a[0], a[1]);
    assert.deepEqual(transactionHashes([t, t]), a);
  });
  it("eindeutige Bankreferenz hat Vorrang", () => {
    const [x] = transactionHashes([{ ...t, bankReference: "REF1", purpose: "anders formatiert" }]);
    const [y] = transactionHashes([{ ...t, bankReference: "REF1" }]);
    assert.equal(x, y);
  });
});

describe("Zuordnung (Trefferstufen)", () => {
  const targets: MatchTarget[] = [
    { type: "INVOICE", id: "i1", number: "RE-NM-261103-001", name: "Nordlicht Medien GmbH", gross: 4760, open: 4760, date: "2026-11-03" },
    { type: "INVOICE", id: "i2", number: "RE-2026-0030", name: "Bergmann & Söhne KG", gross: 1245.93, open: 1245.93, date: "2026-11-01" },
    { type: "RECEIPT", id: "r1", number: "2026-118734", name: "Büromarkt Böttcher AG", gross: 76.4, open: 76.4, date: "2026-11-04" },
    { type: "RECEIPT", id: "r2", number: "4471", name: "Trattoria Da Marco", gross: 42.3, open: 42.3, date: "2026-11-07" },
  ];

  it("100 %: Nummer (auch umbrochen) + Betrag", () => {
    const [m] = suggestMatches({ amount: 4760, date: "2026-11-10", purpose: "RE-NM-261103- 001 vielen Dank", counterpartyName: "NORDLICHT MEDIEN" }, targets);
    assert.deepEqual([m.target.id, m.confidence, m.kind], ["i1", 100, "FULL"]);
  });

  it("80 %: Betrag + ähnlicher Name (Umlaute/Rechtsform egal)", () => {
    const [m] = suggestMatches({ amount: 1245.93, date: "2026-11-03", purpose: "Zahlung", counterpartyName: "BERGMANN UND SOEHNE" }, targets);
    assert.deepEqual([m.target.id, m.confidence], ["i2", 80]);
  });

  it("Ausgänge werden nur mit Belegen abgeglichen (100 % über Belegnummer)", () => {
    const [m] = suggestMatches({ amount: -76.4, date: "2026-11-04", purpose: "Kartenzahlung Beleg 2026-118734", counterpartyName: "Büromarkt Böttcher" }, targets);
    assert.deepEqual([m.target.type, m.target.id, m.confidence], ["RECEIPT", "r1", 100]);
  });

  it("kurze Belegnummern nur als ganzes Wort", () => {
    assert.equal(numberInPurpose("4471", "Rechnung 4471 Trattoria"), true);
    assert.equal(numberInPurpose("4471", "IBAN DE12344710000"), false);
  });

  it("nur Betrag → 40 %, mehrdeutig markiert", () => {
    const twin: MatchTarget[] = [targets[3], { ...targets[3], id: "r3", number: null, name: "Anderer Laden" }];
    const ms = suggestMatches({ amount: -42.3, date: "2026-11-07", purpose: "Kartenzahlung", counterpartyName: "SumUp *Laden" }, twin);
    assert.ok(ms.every((m) => m.confidence === 40 && m.ambiguous));
  });

  it("Namensähnlichkeit", () => {
    assert.equal(nameSimilarity("NORDLICHT MEDIEN", "Nordlicht Medien GmbH"), 1);
    assert.ok(nameSimilarity("Stadtkasse Musterstadt", "Stadtverwaltung Musterstadt") >= 0.5);
    assert.equal(nameSimilarity("Max Muster", "Bergmann & Söhne KG"), 0);
  });
});
