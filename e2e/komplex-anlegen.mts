/**
 * Testdaten für e2e/angebot-komplex.spec.ts: Kunde, Projekt, angenommenes mehrteiliges Angebot (complex-quote.ts,
 * dieselbe Gliederung wie in der Demo) und 12 h im aktuellen Monat. Namen so lang wie in der Demo, damit zu breite
 * Felder auf dem Handy auffallen. Gibt die Ids als JSON aus. Eigenes Skript, weil
 * der Prisma-Client ein ES-Modul ist, das Playwright in Testdateien nicht laden kann.
 */
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { calculate } from "../src/lib/calc";
import { complexQuote } from "../src/features/documents/complex-quote";
import { serializeStructure } from "../src/features/documents/structure";
import { E2E_DB_URL } from "../src/test/test-db";

const run = process.argv[2] ?? String(Date.now()).slice(-6);
const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: E2E_DB_URL }) });
const customer = await db.customer.create({ data: { customerNumber: `K-KQ${run}`, companyName: `Stadtverwaltung Stadt Komplex ${run}`, street: "Rathausplatz 1", zip: "12345", city: "Musterstadt" } });
const project = await db.project.create({ data: { customerId: customer.id, name: `Bürgerportal Konzeption: Anforderungen, Nutzerflüsse, Prototyp und barrierefreie Antragsstrecke ${run}` } });
const { structure, lines } = complexQuote(100);
const calc = calculate(lines);
const quote = await db.document.create({
  data: {
    type: "QUOTE",
    status: "ACCEPTED",
    customerId: customer.id,
    projectId: project.id,
    buyerName: customer.companyName,
    subject: "Bürgerportal",
    structure: serializeStructure(structure),
    netTotal: calc.net,
    taxTotal: calc.tax,
    grossTotal: calc.gross,
    items: {
      create: lines.map((l, i) => ({ position: i + 1, title: l.title, quantity: l.quantity, quantityMax: l.quantityMax ?? null, estimate: !!l.estimate, unitCode: l.unitCode, unitPrice: l.unitPrice, taxRate: l.taxRate, taxCategory: "S", lineNet: calc.lines[i].net, section: l.section })),
    },
  },
});
await db.document.update({ where: { id: quote.id }, data: { number: `KQ-A-${run}`, finalizedAt: new Date() } });
// 12 h im aktuellen Monat, beim Erfassen auf B1 gebucht (Stufe 3): im Tagessatz-Abschnitt sind das 1,5 Tage
const today = new Date();
for (const minutes of [480, 240])
  await db.timeEntry.create({ data: { customerId: customer.id, projectId: project.id, quoteId: quote.id, quoteSection: "B1", description: "Prototyp", date: new Date(today.getFullYear(), today.getMonth(), 1, 12), durationMinutes: minutes, hourlyRate: 100 } });
await db.$disconnect();
console.log(JSON.stringify({ projectId: project.id, projectName: project.name }));
