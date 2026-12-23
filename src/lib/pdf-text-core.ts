/**
 * PDF-Textextraktion mit pdf.js (Node, ohne Worker). Rekonstruiert Zeilen anhand der
 * y-Koordinaten, damit Parser-Regeln wie „Rechnungsbetrag … 21,11 €“ zeilenweise greifen.
 */
export async function extractPdfTextFromBuffer(buffer: Uint8Array, maxPages = 3): Promise<{ text: string; pages: number }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true });
  const doc = await task.promise;
  const out: string[] = [];
  for (let p = 1; p <= Math.min(doc.numPages, maxPages); p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const rows = new Map<number, { x: number; s: string }[]>();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 3) * 3; // 3-pt-Toleranz für eine Zeile
      const x = item.transform[4];
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y)!.push({ x, s: item.str });
    }
    const lines = [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, parts]) => parts.sort((a, b) => a.x - b.x).map((p) => p.s.trim()).join(" "));
    out.push(lines.join("\n"));
  }
  const pages = doc.numPages;
  await task.destroy();
  return { text: out.join("\n\n").trim(), pages };
}

/** Häufige Wörter auf Belegen, vor allem deutsch und englisch, ohne zweibuchstabige (die entstehen auch in Buchstabensalat). Dient nur dazu, lesbaren von zerlegtem Text zu trennen. */
const KNOWN_WORDS = new Set([
  "rechnung", "rechnungsnummer", "rechnungsdatum", "invoice", "receipt", "beleg", "quittung", "kassenbon",
  "datum", "date", "betrag", "amount", "gesamt", "gesamtbetrag", "summe", "total", "zwischensumme", "subtotal",
  "mwst", "ust", "steuer", "umsatzsteuer", "mehrwertsteuer", "tax", "vat", "netto", "brutto", "net", "gross",
  "eur", "euro", "preis", "price", "zahlung", "bezahlt", "payment", "paid", "nummer", "number", "kunde", "customer",
  "gmbh", "ltd", "inc", "und", "der", "die", "das", "von", "für", "bei", "mit", "the", "and", "for",
  // Kurze Belege: Fahrkarten, Parken, Kasse
  "inkl", "entgelt", "gebühr", "ticket", "fahrkarte", "einfahrt", "ausfahrt", "parkhaus", "uhr", "karte", "auftragsnummer", "steuernummer",
  // Französisch, Niederländisch, Spanisch, Italienisch
  "facture", "montant", "tva", "ttc", "factuur", "factuurdatum", "btw", "totaal", "subtotaal", "factura", "fecha", "importe", "iva", "fattura", "importo", "totale",
]);

/**
 * Prüft, ob eine PDF-Textebene wirklich lesbar ist. Manche PDFs (etwa aus dem iOS-Druckdialog) haben eine
 * eingebettete Schrift mit falscher Zeichenzuordnung: Das Auge sieht „Rechnungsnummer“, der Text ist Buchstabensalat.
 * Solcher Text hat viele Zeichen, aber kaum ein bekanntes Wort. Die Wortliste kann nicht jeden Beleg kennen: Wer hier
 * durchfällt, kann trotzdem lesbar sein (analyse.ts nimmt den Text auch, wenn ein Betrag darin steht).
 */
export function isReadablePdfText(text: string): boolean {
  const words = text.toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean);
  const hits = new Set(words.filter((w) => KNOWN_WORDS.has(w)));
  return hits.size >= 3;
}
