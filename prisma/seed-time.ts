import type { PrismaClient } from "../src/generated/prisma/client";
import { deriveShortCode } from "../src/lib/short-code";

/**
 * Zeiterfassung: Leistungskatalog, Projekte mit Budgets und ~6 Wochen Zeiteinträge.
 * Ergänzt außerdem fehlende Kundenkürzel. Idempotent (läuft nur ohne vorhandene Leistungen).
 */

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

export async function seedTimeTracking(db: PrismaClient) {
  // Kundenkürzel nachtragen
  const customers = await db.customer.findMany({ orderBy: { customerNumber: "asc" } });
  const taken = customers.map((c) => c.shortCode).filter(Boolean) as string[];
  for (const c of customers) {
    if (c.shortCode) continue;
    const code = deriveShortCode(c.companyName ?? c.contactName ?? "Kunde", taken);
    taken.push(code);
    await db.customer.update({ where: { id: c.id }, data: { shortCode: code } });
  }

  if ((await db.serviceItem.count()) > 0) {
    console.log("Zeiterfassungs-Demo übersprungen (Leistungen vorhanden).");
    return;
  }

  const services = await Promise.all(
    [
      { title: "Konzeption", description: "Zielgruppen, Informationsarchitektur, Wireframes", defaultRate: 110, unit: "HUR", taxRate: 19 },
      { title: "Webdesign", description: "Gestaltung von Layouts und Komponenten", defaultRate: 95, unit: "HUR", taxRate: 19 },
      { title: "Entwicklung", description: "Frontend- und Backend-Umsetzung", defaultRate: 105, unit: "HUR", taxRate: 19 },
      { title: "Beratung", description: "Strategie- und Technologieberatung", defaultRate: 120, unit: "HUR", taxRate: 19 },
      { title: "Projektmanagement", description: "Planung, Abstimmung, Qualitätssicherung", defaultRate: 90, unit: "HUR", taxRate: 19 },
      { title: "Workshop (Tagessatz)", description: "Vor-Ort-Workshop inkl. Vorbereitung", defaultRate: 980, unit: "DAY", taxRate: 19 },
      { title: "Managed Hosting", description: "Monatliche Betreuung & Updates", defaultRate: 29, unit: "MON", taxRate: 19 },
    ].map((data) => db.serviceItem.create({ data })),
  );
  const svc = (t: string) => services.find((s) => s.title === t)!;

  const byNumber = (n: string) => customers.find((c) => c.customerNumber === n);
  const projectDefs = [
    { customer: "K-10001", name: "Website-Relaunch", color: "#6366F1", hourlyRate: 110, budgetType: "HOURS", budget: 120, status: "ACTIVE", tasks: [["Konzeption", "Wireframes Startseite"], ["Webdesign", "Designsystem: Farben & Typografie"], ["Entwicklung", "Komponentenbibliothek"], ["Entwicklung", "CMS-Anbindung"], ["Projektmanagement", "Abstimmung mit Marketing"]] },
    { customer: "K-10001", name: "Wartung 2026", color: "#0EA5E9", hourlyRate: null, budgetType: "AMOUNT", budget: 4000, status: "ACTIVE", tasks: [["Entwicklung", "Sicherheitsupdates"], ["Entwicklung", "Hotfix Kontaktformular"], ["Beratung", "Performance-Analyse"]] },
    { customer: "K-10003", name: "Bürgerportal Konzeption", color: "#059669", hourlyRate: 125, budgetType: null, budget: null, status: "ACTIVE", quote: "Bürgerportal Konzeption", sections: { "Anforderungsworkshop Fachamt": "A1", "Nutzerflüsse Antragsstrecke": "A2", "Barrierefreiheit (BITV 2.0) prüfen": "A2" }, tasks: [["Konzeption", "Barrierefreiheit (BITV 2.0) prüfen"], ["Beratung", "Anforderungsworkshop Fachamt"], ["Konzeption", "Nutzerflüsse Antragsstrecke"]] },
    { customer: "K-10002", name: "SEO-Kampagne", color: "#D97706", hourlyRate: 95, budgetType: "AMOUNT", budget: 2500, status: "PAUSED", tasks: [["Beratung", "Keyword-Recherche"], ["Webdesign", "Landingpage Herbstaktion"]] },
    { customer: "K-10005", name: "Intranet", color: "#7C3AED", hourlyRate: null, budgetType: null, budget: null, status: "COMPLETED", tasks: [["Entwicklung", "Suchfunktion"], ["Projektmanagement", "Abnahme"]] },
  ] as const;

  const today = new Date();
  let count = 0;
  for (const def of projectDefs) {
    const c = byNumber(def.customer);
    if (!c) continue;
    const project = await db.project.create({
      data: {
        customerId: c.id,
        name: def.name,
        color: def.color,
        hourlyRate: def.hourlyRate,
        budgetType: def.budgetType,
        budget: def.budget,
        status: def.status,
        description: null,
      },
    });
    // Projekt mit Angebot: Das Budget kommt aus dem gegliederten Angebot (seed-demo)
    if ("quote" in def) await db.document.updateMany({ where: { type: "QUOTE", customerId: c.id, subject: def.quote }, data: { projectId: project.id } });
    // Stufe 3: Zeiten laufen auf Abschnitte des Angebots
    const quote = "quote" in def ? await db.document.findFirst({ where: { type: "QUOTE", projectId: project.id }, select: { id: true } }) : null;
    const sectionOf = (description: string) => ("sections" in def ? ((def.sections as Record<string, string>)[description] ?? null) : null);
    const days = def.status === "COMPLETED" ? [60, 40] : def.status === "PAUSED" ? [35, 21] : [42, 0];
    for (let back = days[0]; back >= days[1]; back--) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back, 12);
      if (date.getDay() === 0 || date.getDay() === 6 || rand() < 0.45) continue;
      const n = 1 + Math.floor(rand() * 2);
      let hour = 8 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const [serviceTitle, description] = pick(def.tasks as unknown as [string, string][]);
        const service = svc(serviceTitle);
        const minutes = [45, 60, 90, 120, 150, 180, 240][Math.floor(rand() * 7)];
        const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, rand() < 0.5 ? 0 : 30);
        const end = new Date(start.getTime() + minutes * 60000);
        hour = end.getHours() + 1;
        const billable = rand() > 0.12;
        await db.timeEntry.create({
          data: {
            customerId: c.id,
            projectId: project.id,
            serviceItemId: service.id,
            quoteId: quote && billable && sectionOf(description) ? quote.id : null,
            quoteSection: quote && billable ? sectionOf(description) : null,
            description: billable ? description : "Interne Abstimmung",
            date,
            startTime: start,
            endTime: end,
            durationMinutes: minutes,
            hourlyRate: def.hourlyRate ?? service.defaultRate,
            billable,
            // Abgeschlossene Projekte sind bereits abgerechnet
            invoiced: def.status === "COMPLETED" && billable,
          },
        });
        count++;
      }
    }
  }

  // Abgerechnete Demo-Einträge mit einer vorhandenen Rechnung verknüpfen
  const lumen = byNumber("K-10005");
  const lumenInvoice = lumen && (await db.document.findFirst({ where: { customerId: lumen.id, type: "INVOICE", status: { not: "DRAFT" } }, orderBy: { issueDate: "desc" } }));
  if (lumenInvoice) await db.timeEntry.updateMany({ where: { customerId: lumen!.id, invoiced: true }, data: { invoiceId: lumenInvoice.id } });
  else await db.timeEntry.updateMany({ where: { invoiced: true, invoiceId: null }, data: { invoiced: false } });

  console.log(`Zeiterfassungs-Demo angelegt: ${services.length} Leistungen, ${projectDefs.length} Projekte, ${count} Zeiteinträge.`);
}
