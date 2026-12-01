/**
 * Misst die Texterkennung an fotografierten Kassenzetteln: erzeugt ein künstliches Handyfoto (Zettel auf Tisch,
 * schräg, Schatten, JPEG) und vergleicht das Foto direkt mit der Aufbereitung aus src/lib/receipt-image.ts.
 * Nur zum Entwickeln, braucht sharp (kommt mit Next.js) und läuft einige Sekunden je Variante.
 *
 *   npx tsx scripts/ocr-fotos.mts [Ordner] [dunkel|grau|hell|schatten|lang|lang-hell|datei:pfad.png]
 *
 * Ohne Variante laufen alle. Fotos und aufbereitete Bilder landen im Ordner (Standard: Temp-Ordner).
 */
import { copyFileSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { createWorker, PSM } from "tesseract.js";
import { findPaper, flattenLight, ocrSize, scaleBox, toGray, whitenOutside } from "../src/lib/receipt-image";
import { parseReceiptText } from "../src/lib/receipt-parser";

const OUT = process.argv[2] || path.join(os.tmpdir(), "quittiert-ocr-fotos");
mkdirSync(OUT, { recursive: true });
const variant = process.argv[3] ?? "";
if (!variant) {
  // Alle Varianten nacheinander, jede in eigenem Prozess (eigener Zettel, eigener Tisch)
  const { execFileSync } = await import("node:child_process");
  for (const v of ["dunkel", "grau", "hell", "schatten", "lang", "lang-hell"]) execFileSync("npx", ["tsx", process.argv[1], OUT, v], { stdio: "inherit" });
  process.exit(0);
}
const LANG = path.join(OUT, "lang");
mkdirSync(LANG, { recursive: true });
for (const l of ["deu", "eng"]) copyFileSync(path.join("node_modules/@tesseract.js-data", l, "4.0.0_best_int", `${l}.traineddata.gz`), path.join(LANG, `${l}.traineddata.gz`));

// ── Langer Kassenzettel als SVG (Thermodruck, 80 mm ≈ 576 px) ──
const items = [
  ["Kopierpapier A4 500 Bl", "5,49"], ["Kugelschreiber blau 10er", "3,99"], ["Haftnotizen gelb", "2,29"], ["Ordner breit schwarz", "2,79"],
  ["Ordner breit schwarz", "2,79"], ["Klarsichthuellen 100", "4,49"], ["Textmarker Set 4", "3,59"], ["Briefumschlaege DIN lang", "6,99"],
  ["Druckerpatrone schwarz", "24,90"], ["Tesafilm 3 Rollen", "3,29"], ["Heftklammern 24/6", "1,19"], ["Locher grau", "7,99"],
  ["Collegeblock kariert", "2,49"], ["Collegeblock liniert", "2,49"], ["Radiergummi", "0,89"], ["Bleistift HB 3er", "1,79"],
];
if (variant.startsWith("lang")) items.push(...items.map(([n, p]) => [n + " 2", p] as [string, string]), ...items.map(([n, p]) => [n + " 3", p] as [string, string]));
const sumTotal = items.reduce((t, [, p]) => t + Number(p.replace(",", ".")), 0);
const fmt = (v: number) => v.toFixed(2).replace(".", ",");
const net = Math.round((sumTotal / 1.19) * 100) / 100;
const tax = Math.round((sumTotal - net) * 100) / 100;
const lines: string[] = ["        BÜROMARKT HANSEN GMBH", "      Lindenallee 12, 50667 Koeln", "         Tel. 0221 123456", "     USt-IdNr. DE298765432", "", "Bon-Nr. 4711-0815      Kasse 03", "Datum: 14.11.2026      Zeit 10:42", "----------------------------------------"];
for (const [n, p] of items) lines.push(`${n.padEnd(30)}${p.padStart(8)} A`);
lines.push("----------------------------------------", `${"SUMME EUR".padEnd(30)}${fmt(sumTotal).padStart(8)}`, "", `${"Kartenzahlung".padEnd(30)}${fmt(sumTotal).padStart(8)}`, "", "MwSt%    Netto     MwSt    Brutto", `A 19%    ${fmt(net)}    ${fmt(tax)}     ${fmt(sumTotal)}`, "", "Vielen Dank fuer Ihren Einkauf!", "Umtausch nur mit Kassenbon", "", "     www.bueromarkt-hansen.example", "", "");
const lh = 30;
const W = 576;
const H = lines.length * lh + 60;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#f2f0ea"/>${lines
  .map((l, i) => `<text x="20" y="${50 + i * lh}" font-family="Courier New, monospace" font-size="22" fill="#2b2b2b" xml:space="preserve">${esc(l)}</text>`)
  .join("")}</svg>`;

// ── Als Handyfoto: 3024×4032, Zettel schmal und lang im Bild, leicht schräg, Schatten, JPEG ──
const PW = 3024;
const PH = 4032;
const paper = await sharp(Buffer.from(svg)).resize({ height: 3500 }).rotate(2.2, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
const pm = await sharp(paper).metadata();
const bgColor = variant.includes("hell") ? { r: 214, g: 210, b: 202 } : variant.includes("grau") ? { r: 140, g: 140, b: 138 } : { r: 120, g: 86, b: 58 };
// Tisch: Grundfarbe, Maserung (Streifen) und Rauschen
const bgRaw = Buffer.alloc(PW * PH * 3);
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let y = 0; y < PH; y++) {
  const grain = Math.sin(y / 37) * 6 + Math.sin(y / 11 + 2) * 3;
  for (let x = 0; x < PW; x++) {
    const n = (rnd() - 0.5) * 24 + grain + Math.sin(x / 400) * 5;
    const i = (y * PW + x) * 3;
    bgRaw[i] = Math.max(0, Math.min(255, bgColor.r + n));
    bgRaw[i + 1] = Math.max(0, Math.min(255, bgColor.g + n));
    bgRaw[i + 2] = Math.max(0, Math.min(255, bgColor.b + n));
  }
}
const noise = await sharp(bgRaw, { raw: { width: PW, height: PH, channels: 3 } }).png().toBuffer();
const shade = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stop-color="#000" stop-opacity="${variant === "schatten" ? 0.55 : 0.25}"/><stop offset="0.6" stop-color="#000" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
const photo = await sharp({ create: { width: PW, height: PH, channels: 3, background: bgColor } })
  .composite([{ input: noise }, { input: paper, left: Math.round((PW - pm.width!) / 2), top: Math.round((PH - pm.height!) / 2) }, { input: Buffer.from(shade) }])
  .blur(0.8)
  .jpeg({ quality: 80 })
  .toBuffer();
if (!variant.startsWith("datei:")) await sharp(photo).toFile(`${OUT}/foto-${variant}.jpg`);

// ── Aufbereitung wie im Browser: Erkennung auf ~400 px, Ausschnitt aus dem Original, Licht ausgleichen ──
async function prepare(img: Buffer) {
  const meta = await sharp(img).metadata();
  const small = await sharp(img).resize({ width: 400, height: 400, fit: "inside" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const g = toGray(toRgba(small.data), small.info.width, small.info.height);
  const paper = findPaper(g, small.info.width, small.info.height);
  const box = paper?.box;
  const factor = meta.width! / small.info.width;
  const crop = box ? scaleBox(box, factor, meta.width!, meta.height!) : { x: 0, y: 0, w: meta.width!, h: meta.height! };
  const size = ocrSize(crop.w, crop.h);
  const raw = await sharp(img).extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h }).resize(size.w, size.h).removeAlpha().raw().toBuffer();
  const flat = flattenLight(toGray(toRgba(raw), size.w, size.h), size.w, size.h);
  if (paper) whitenOutside(flat, size.w, size.h, crop, factor, paper);
  return { box, crop, size, png: await sharp(Buffer.from(flat), { raw: { width: size.w, height: size.h, channels: 1 } }).png().toBuffer() };
}
function toRgba(rgb: Buffer) {
  const out = new Uint8Array((rgb.length / 3) * 4);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) (out[j] = rgb[i]), (out[j + 1] = rgb[i + 1]), (out[j + 2] = rgb[i + 2]), (out[j + 3] = 255);
  return out;
}

const worker = await createWorker(["deu", "eng"], 1, { langPath: LANG, cachePath: LANG, gzip: true });
const truth = { grossAmount: Math.round(sumTotal * 100) / 100, receiptDate: "2026-11-14", taxAmount: tax, netAmount: net };
const score = (text: string) => {
  const p = parseReceiptText(text, { now: new Date("2026-12-01") });
  const hits = Object.entries(truth).filter(([k, v]) => (p as Record<string, unknown>)[k] === v).map(([k]) => k);
  const itemHits = items.filter(([n, pr]) => text.includes(pr) && text.toLowerCase().includes(n.split(" ")[0].toLowerCase())).length;
  return { felder: `${hits.length}/4 ${hits.join(",")}`, positionen: `${itemHits}/${items.length}`, lieferant: p.supplierName };
};
const run = async (label: string, img: Buffer, psm?: string) => {
  if (psm) await worker.setParameters({ tessedit_pageseg_mode: psm as PSM });
  const t = Date.now();
  const { data } = await worker.recognize(img);
  console.log(label.padEnd(34), String(Date.now() - t).padStart(6), "ms  conf", Math.round(data.confidence), JSON.stringify(score(data.text)));
  return data.text;
};
if (variant.startsWith("datei:")) {
  const img = (await import("node:fs")).readFileSync(variant.slice(6));
  const show = async (label: string, buf: Buffer) => {
    await worker.setParameters({ tessedit_pageseg_mode: "3" as PSM });
    const { data } = await worker.recognize(buf);
    const p = parseReceiptText(data.text, { now: new Date("2026-12-01") });
    console.log(label.padEnd(12), "conf", Math.round(data.confidence), JSON.stringify({ l: p.supplierName, d: p.receiptDate, nr: p.receiptNumber, b: p.grossAmount, n: p.netAmount, s: p.taxAmount, lines: p.taxLines?.length }));
  };
  await show("heute", img);
  await show("aufbereitet", (await prepare(img)).png);
  await worker.terminate();
  process.exit(0);
}
console.log(`Variante ${variant}`);
await run("heute (Foto direkt, PSM 3)", photo, "3");
const prep = await prepare(photo);
console.log("  Papier:", prep.box ? `gefunden, Ausschnitt ${prep.crop.w}x${prep.crop.h}` : "nicht gefunden", "→", `${prep.size.w}x${prep.size.h}`);
await sharp(prep.png).toFile(`${OUT}/aufbereitet-${variant}.png`);
await run("aufbereitet, PSM 3", prep.png, "3");
await run("aufbereitet, PSM 4", prep.png, "4");
const t6 = await run("aufbereitet, PSM 6", prep.png, "6");
if (process.env.SHOW) console.log(t6);
await worker.terminate();
