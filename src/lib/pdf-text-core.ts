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
