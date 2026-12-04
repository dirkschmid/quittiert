import { describe, expect, it } from "vitest";
import { parseBankCsvWith, parseBankFile, profileMatches, type BankProfileLike } from "../bank-import";
import { autoMapping, detectDecimal, inspectBankCsv, nameFromText, parseCsvWithMapping } from "../bank-import/csv";
import { parseBankAmount, parseBankDate } from "../bank-import/normalize";

/**
 * Weitere Banken und das Zuordnen unbekannter Formate. Die Beispieldateien sind nach den öffentlich beschriebenen
 * Exportformaten nachgebaut (Kopfzeilen, Vorspann, Zahlen- und Datumsformat), mit ausgedachten Umsätzen.
 */
const enc = (s: string, encoding: BufferEncoding = "utf8") => new Uint8Array(Buffer.from(s, encoding));
const summary = (csv: string, encoding: BufferEncoding = "utf8", fileName = "") => {
  const r = parseBankFile(enc(csv, encoding), fileName);
  return { format: r.format, account: r.accountIban, rows: r.transactions.map((t) => [t.date, t.amount, t.counterpartyName, t.purpose]) };
};

describe("Weitere Banken", () => {
  it("ING: Vorspann mit IBAN, Kopfzeile „Buchung“", () => {
    const csv = `Umsatzanzeige;Datei erstellt am: 01.12.2026 10:00
;
IBAN;DE12 5001 0517 0648 4898 90
Kontoname;Girokonto
Bank;ING
Kunde;Erika Muster
Zeitraum;01.11.2026 - 30.11.2026
Saldo;5.000,00;EUR
;
Buchung;Wertstellungsdatum;Auftraggeber/Empfänger;Buchungstext;Verwendungszweck;Saldo;Währung;Betrag;Währung
14.11.2026;14.11.2026;Nordlicht Medien GmbH;Gutschrift;RE-2026-0031;6.190,00;EUR;1.190,00;EUR
15.11.2026;15.11.2026;Hosting AG;Lastschrift;Rechnung 4711;6.170,05;EUR;-19,95;EUR`;
    expect(summary(csv, "latin1")).toEqual({
      format: "ING (CSV)", account: "DE12500105170648489890",
      rows: [["2026-11-14", 1190, "Nordlicht Medien GmbH", "RE-2026-0031"], ["2026-11-15", -19.95, "Hosting AG", "Rechnung 4711"]],
    });
  });

  it("Commerzbank: ohne Namensspalte, Text aus dem Buchungstext", () => {
    const csv = `Buchungstag;Wertstellung;Umsatzart;Buchungstext;Betrag;Währung;IBAN Kontoinhaber;Kategorie
14.11.2026;14.11.2026;Gutschrift;Nordlicht Medien GmbH RE-2026-0031;1190,00;EUR;DE89370400440532013000;Sonstiges`;
    expect(summary(csv)).toEqual({ format: "Commerzbank (CSV)", account: "DE89370400440532013000", rows: [["2026-11-14", 1190, null, "Nordlicht Medien GmbH RE-2026-0031"]] });
  });

  it("Deutsche Bank / Fyrst: Soll und Haben getrennt, Fußzeile wird übersprungen", () => {
    const csv = `Umsätze Girokonto;Zeitraum: 01.11.2026 - 30.11.2026;
Neuer Kontostand;;;;5.000,00;EUR
;
Buchungstag;Wert;Umsatzart;Begünstigter / Auftraggeber;Verwendungszweck;IBAN;BIC;Kundenreferenz;Mandatsreferenz ;Gläubiger ID;Fremde Gebühren;Betrag;Abweichender Empfänger;Anzahl der Aufträge;Anzahl der Schecks;Soll;Haben;Währung
14.11.2026;14.11.2026;SEPA-Überweisung;Nordlicht Medien GmbH;RE-2026-0031;DE02120300000000202051;BYLADEM1001;;;;;;;;;;1.190,00;EUR
16.11.2026;16.11.2026;SEPA-Lastschrift;Versicherung AG;Beitrag 11/2026;DE44500105175407324931;INGDDEFFXXX;;M-1;DE98ZZZ09999999999;;;;;;-89,00;;EUR
Kontostand;30.11.2026;;;5.101,00;EUR`;
    const r = summary(csv, "latin1");
    expect(r.format).toBe("Deutsche Bank / Fyrst (CSV)");
    expect(r.rows).toEqual([["2026-11-14", 1190, "Nordlicht Medien GmbH", "RE-2026-0031"], ["2026-11-16", -89, "Versicherung AG", "Beitrag 11/2026"]]);
  });

  it("Postbank", () => {
    const csv = `Buchungstag;Wert;Umsatzart;Begünstigter / Auftraggeber;Verwendungszweck;IBAN / Kontonummer;BIC;Betrag (€);Währung
14.11.2026;14.11.2026;Gutschrift;Nordlicht Medien GmbH;RE-2026-0031;DE02120300000000202051;BYLADEM1001;1.190,00;EUR`;
    expect(summary(csv)).toEqual({ format: "Postbank (CSV)", account: null, rows: [["2026-11-14", 1190, "Nordlicht Medien GmbH", "RE-2026-0031"]] });
  });

  it("comdirect: Name aus „Auftraggeber:“ im Buchungstext, offene Umsätze übersprungen", () => {
    const csv = `;
"Umsätze Girokonto";"Zeitraum: 30 Tage";
"Neuer Kontostand";"5.000,00 EUR";
;
"Buchungstag";"Wertstellung (Valuta)";"Vorgang";"Buchungstext";"Umsatz in EUR";
"14.11.2026";"14.11.2026";"Übertrag / Überweisung";"Auftraggeber: Nordlicht Medien GmbH Buchungstext: RE-2026-0031 Ref. 1ABC";"1.190,00";
"16.11.2026";"16.11.2026";"Lastschrift / Belastung";"Empfänger: Versicherung AG Kto/IBAN: DE44500105175407324931 Buchungstext: Beitrag";"-89,00";
"offen";"";"Kartenverfügung";"Kiosk";"-3,50";
"Alter Kontostand";"3.899,00 EUR";`;
    const r = summary(csv, "latin1");
    expect(r.format).toBe("comdirect (CSV)");
    expect(r.rows.map((x) => [x[1], x[2]])).toEqual([[1190, "Nordlicht Medien GmbH"], [-89, "Versicherung AG"]]);
  });

  it("Revolut Business: Gesamtbetrag mit Gebühr, abgelehnte übersprungen", () => {
    const csv = `Date started (UTC),Date completed (UTC),ID,Type,State,Description,Reference,Payer,Card number,Orig currency,Orig amount,Payment currency,Amount,Total amount,Fee,Balance,Account,Beneficiary IBAN
2026-11-14,2026-11-14,a1,TRANSFER,COMPLETED,Payment from Nordlicht Medien GmbH,RE-2026-0031,Nordlicht Medien GmbH,,EUR,1190.00,EUR,1190.00,1190.00,0.00,6190.00,EUR Main,
2026-11-15,2026-11-15,a2,CARD_PAYMENT,COMPLETED,Hosting AG,,,4242,EUR,19.95,EUR,-19.95,-20.15,0.20,6169.85,EUR Main,
2026-11-16,,a3,CARD_PAYMENT,DECLINED,Kiosk,,,4242,EUR,3.50,EUR,-3.50,-3.50,0.00,6169.85,EUR Main,`;
    const r = summary(csv);
    expect(r.format).toBe("Revolut Business (CSV)");
    expect(r.rows).toEqual([
      ["2026-11-14", 1190, "Nordlicht Medien GmbH", "Payment from Nordlicht Medien GmbH RE-2026-0031"],
      ["2026-11-15", -20.15, null, "Hosting AG"],
    ]);
  });

  it("Wise: Datum TT-MM-JJJJ, Zahler bei Eingang, Empfänger bei Ausgang", () => {
    const csv = `"TransferWise ID",Date,Amount,Currency,Description,"Payment Reference","Running Balance","Payer Name","Payee Name","Payee Account Number",Merchant,"Total fees"
"TRANSFER-1",14-11-2026,1190.00,EUR,"Received money from Nordlicht Medien GmbH","RE-2026-0031",6190.00,"Nordlicht Medien GmbH","Erika Muster",,,0.00
"TRANSFER-2",15-11-2026,-250.00,EUR,"Sent money to Studio Rot","Honorar",5940.00,"Erika Muster","Studio Rot",DE44500105175407324931,,0.00`;
    const r = parseBankFile(enc(csv));
    expect(r.format).toBe("Wise (CSV)");
    expect(r.transactions.map((t) => [t.date, t.amount, t.counterpartyName, t.bankReference])).toEqual([
      ["2026-11-14", 1190, "Nordlicht Medien GmbH", "TRANSFER-1"],
      ["2026-11-15", -250, "Studio Rot", "TRANSFER-2"],
    ]);
  });

  it("PayPal: Netto nach Gebühr, Transaktionscode als Referenz", () => {
    const csv = `"Datum","Uhrzeit","Zeitzone","Name","Typ","Status","Währung","Brutto","Gebühr","Netto","Absender E-Mail-Adresse","Empfänger E-Mail-Adresse","Transaktionscode","Betreff"
"14.11.2026","10:00:00","CET","Nordlicht Medien GmbH","Zahlung erhalten","Abgeschlossen","EUR","1.190,00","-41,90","1.148,10","a@b.example","c@d.example","8AB12345CD678901E","RE-2026-0031"`;
    const r = parseBankFile(enc(csv));
    expect(r.format).toBe("PayPal (CSV)");
    expect(r.transactions.map((t) => [t.amount, t.counterpartyName, t.bankReference, t.purpose])).toEqual([[1148.1, "Nordlicht Medien GmbH", "8AB12345CD678901E", "RE-2026-0031"]]);
  });

  it("Holvi", () => {
    const csv = `Date,Amount,Currency,Counterparty,Description,Reference,Message,Team member,Receipt names
2026-11-14,1190.00,EUR,Nordlicht Medien GmbH,Invoice,RE-2026-0031,,Erika Muster,`;
    expect(summary(csv)).toEqual({ format: "Holvi (CSV)", account: null, rows: [["2026-11-14", 1190, "Nordlicht Medien GmbH", "Invoice RE-2026-0031"]] });
  });

  it("DKB: Zahlungspflichtige*r bei Eingang, Zahlungsempfänger*in bei Ausgang", () => {
    const csv = `"Girokonto";"DE02120300000000202051"
""
"Buchungsdatum";"Wertstellung";"Status";"Zahlungspflichtige*r";"Zahlungsempfänger*in";"Verwendungszweck";"Umsatztyp";"IBAN";"Betrag (€)";"Gläubiger-ID";"Mandatsreferenz";"Kundenreferenz"
"14.11.26";"14.11.26";"Gebucht";"Nordlicht Medien GmbH";"Erika Muster";"RE-2026-0031";"Eingang";"DE44500105175407324931";"1.190";"";"";""
"15.11.26";"15.11.26";"Gebucht";"Erika Muster";"Hosting AG";"Rechnung 4711";"Ausgang";"DE89370400440532013000";"-19,95";"";"";""`;
    const r = summary(csv);
    expect(r.format).toBe("DKB (CSV)");
    expect(r.account).toBe("DE02120300000000202051");
    expect(r.rows.map((x) => [x[1], x[2]])).toEqual([[1190, "Nordlicht Medien GmbH"], [-19.95, "Hosting AG"]]);
  });
});

describe("Spalten selbst zuordnen", () => {
  const unknown = `Export Geschäftskonto
Konto: DE89 3704 0044 0532 0130 00

Tag|Wer|Text 1|Text 2|Wert USD-Stil
11/14/2026|Nordlicht Medien GmbH|RE-2026-|0031|1,190.00
11/15/2026|Hosting AG|Rechnung|4711|-19.95`;

  it("unbekanntes Format: keine Zuordnung, aber Trennzeichen und Kopfzeile erkannt", () => {
    expect(() => parseBankFile(enc(unknown))).toThrow(/Spalten nicht erkannt/);
    const ins = inspectBankCsv(unknown);
    expect(ins.mapping).toBeNull();
    expect(ins.settings).toEqual({ delimiter: "|", headerRow: 2 });
    expect(ins.headers).toEqual(["Tag", "Wer", "Text 1", "Text 2", "Wert USD-Stil"]);
  });

  it("liest mit eigener Zuordnung: Monat zuerst, Punkt als Dezimalzeichen, Zweck aus zwei Spalten", () => {
    const layout = { settings: { delimiter: "|", headerRow: 2, encoding: "auto" as const }, mapping: { columns: { date: 0, name: 1, purpose: [2, 3], amount: 4 }, dateOrder: "mdy" as const, decimal: "." as const } };
    const r = parseBankCsvWith(enc(unknown), layout, { format: "Meine Bank" });
    expect(r.format).toBe("Meine Bank");
    expect(r.accountIban).toBe("DE89370400440532013000");
    expect(r.transactions.map((t) => [t.date, t.amount, t.counterpartyName, t.purpose])).toEqual([
      ["2026-11-14", 1190, "Nordlicht Medien GmbH", "RE-2026- 0031"],
      ["2026-11-15", -19.95, "Hosting AG", "Rechnung 4711"],
    ]);
  });

  it("Bankprofil erkennt dieselbe Kopfzeile wieder, eine andere nicht", () => {
    const ins = inspectBankCsv(unknown);
    const profile: BankProfileLike = { name: "Meine Bank", signature: ins.signature, settings: { ...ins.settings, encoding: "auto" }, mapping: { columns: { date: 0, amount: 4 }, dateOrder: "mdy", decimal: "." } };
    expect(profileMatches(enc(unknown), profile)).toBe(true);
    expect(profileMatches(enc(unknown.replace("Wer|", "Name|")), profile)).toBe(false);
  });

  it("Vorschlag aus bekannten Namen lässt sich übernehmen und ändern", () => {
    const m = autoMapping(["Buchungstag", "Betrag", "Verwendungszweck"])!;
    expect(m.columns).toMatchObject({ date: 0, amount: 1, purpose: [2], name: null });
    const r = parseCsvWithMapping("Buchungstag;Betrag;Verwendungszweck\n14.11.2026;1.190,00;RE-1", { delimiter: ";", headerRow: 0 }, m);
    expect(r.transactions[0].amount).toBe(1190);
  });
});

describe("Zahlen, Datum, Namen", () => {
  it("Dezimalzeichen fest oder automatisch", () => {
    expect(parseBankAmount("1.190,00")).toBe(1190);
    expect(parseBankAmount("1,190.00")).toBe(1190);
    expect(parseBankAmount("1,190", ",")).toBe(1.19);
    expect(parseBankAmount("1,190", ".")).toBe(1190);
    expect(parseBankAmount("abc")).toBeNull();
  });

  it("Dezimalzeichen aus der ganzen Spalte", () => {
    expect(detectDecimal(["1.190", "-19,95"])).toBe(",");
    expect(detectDecimal(["1.190"])).toBe(",");
    expect(detectDecimal(["1,190.00", "-19.95"])).toBe(".");
    expect(detectDecimal(["12", "-5"])).toBe("auto");
  });

  it("Datumsreihenfolge", () => {
    expect(parseBankDate("14.11.2026")).toBe("2026-11-14");
    expect(parseBankDate("14-11-2026")).toBe("2026-11-14");
    expect(parseBankDate("2026-11-14T10:00:00Z")).toBe("2026-11-14");
    expect(parseBankDate("11/14/2026", "mdy")).toBe("2026-11-14");
    expect(parseBankDate("11/14/2026")).toBeNull(); // Monat 14 gibt es nicht: ohne Angabe gilt Tag zuerst
    expect(parseBankDate("2026.11.14", "ymd")).toBe("2026-11-14");
  });

  it("Name aus dem Buchungstext", () => {
    expect(nameFromText("Auftraggeber: Nordlicht Medien GmbH Buchungstext: RE-1")).toBe("Nordlicht Medien GmbH");
    expect(nameFromText("Empfänger: Versicherung AG Kto/IBAN: DE44 Buchungstext: Beitrag")).toBe("Versicherung AG");
    expect(nameFromText("Kartenzahlung Kiosk")).toBeNull();
  });
});
