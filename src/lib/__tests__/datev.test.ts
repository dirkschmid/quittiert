import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { buildDatevCsv, datevDocField, datevText, debitorAccount, encodeDatev, inputTaxKey, revenueAccount } from "../datev";

describe("DATEV-Export", () => {
  const csv = buildDatevCsv(
    { consultantNumber: 1001, clientNumber: 1, from: "2026-10-01", to: "2026-10-31", label: "Ausgangsrechnungen 10/2026", createdAt: new Date(2026, 10, 11, 9, 5, 3, 7) },
    [
      { amount: 1190, sh: "S", account: "10001", contra: "8400", date: "2026-10-15", doc1: "RE-2026-0042", text: "Nordlicht Medien GmbH" },
      { amount: 76.4, sh: "S", account: "4930", contra: "1600", buKey: "9", date: "2026-10-04", doc1: "2026/118 734", text: "Büromarkt „Böttcher“ AG; Filiale" },
      { amount: 0, sh: "S", account: "4930", contra: "1600", date: "2026-10-04", doc1: "x", text: "leer" },
    ],
  );
  const lines = csv.trimEnd().split("\r\n");

  it("Kopfzeile EXTF 700 / Kategorie 21 mit Berater, Mandant, WJ und Zeitraum", () => {
    const h = lines[0].split(";");
    assert.equal(h[0], '"EXTF"');
    assert.equal(h[1], "700");
    assert.equal(h[2], "21");
    assert.equal(h[3], '"Buchungsstapel"');
    assert.equal(h[5], "20261111090503007");
    assert.equal(h[10], "1001");
    assert.equal(h[11], "1");
    assert.equal(h[12], "20260101");
    assert.equal(h[13], "4");
    assert.equal(h[14], "20261001");
    assert.equal(h[15], "20261031");
    assert.equal(h[26], '"03"');
  });

  it("Spaltenzeile und sortierte Buchungen ohne Nullbeträge", () => {
    assert.ok(lines[1].startsWith("Umsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen"));
    assert.equal(lines.length, 4); // Kopf + Spalten + 2 Buchungen
    assert.equal(lines[2], '76,40;"S";"EUR";;;"";4930;1600;"9";0410;"2026/118734";"";;"Büromarkt \'Böttcher\' AG Filiale"');
    assert.equal(lines[3], '1190,00;"S";"EUR";;;"";10001;8400;"";1510;"RE-2026-0042";"";;"Nordlicht Medien GmbH"');
  });

  it("Latin-1-Kodierung (Umlaute als Einzelbyte)", () => {
    const buf = encodeDatev(csv);
    assert.ok(buf.includes(Buffer.from([0xfc]))); // ü
    assert.equal(buf.toString("latin1"), csv);
  });

  it("Konten- und Feldregeln", () => {
    assert.equal(debitorAccount("K-10003"), "10003");
    assert.equal(debitorAccount(null), "10000");
    assert.equal(revenueAccount(19, "S", false), "8400");
    assert.equal(revenueAccount(7, "S", false), "8300");
    assert.equal(revenueAccount(0, "AE", false), "8337");
    assert.equal(revenueAccount(0, "E", true), "8195");
    assert.equal(inputTaxKey(19), "9");
    assert.equal(inputTaxKey(7), "8");
    assert.equal(inputTaxKey(0), "");
    assert.equal(datevDocField("RE 2026_0001 (Kopie)"), "RE20260001Kopie");
    assert.equal(datevText("A–B €", 60), "A-B EUR");
  });
});

describe("DATEV: negative Beträge (Storno)", () => {
  it("dreht das Soll/Haben-Kennzeichen statt negativer Umsätze", async () => {
    const { signed } = await import("../datev");
    assert.deepEqual(signed(-1190), { amount: 1190, sh: "H" });
    assert.deepEqual(signed(1190), { amount: 1190, sh: "S" });
    assert.deepEqual(signed(-50, "H"), { amount: 50, sh: "S" });
  });
});
