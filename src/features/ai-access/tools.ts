import "server-only";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { APP_NAME } from "@/lib/brand";
import { APP_VERSION } from "@/lib/version";
import { QUOTE_YAML_SPEC, YAML_EXAMPLE_INVOICE, YAML_EXAMPLE_SIMPLE } from "@/lib/quote-yaml-spec";
import { listCustomers } from "@/features/customers/queries";
import { listServices } from "@/features/services/queries";
import { listConditionBlocks } from "@/features/conditions/queries";
import { listDocuments } from "@/features/documents/queries";
import { getDashboardData } from "@/features/dashboard/queries";
import { allSections, parseStructure, sectionKind } from "@/features/documents/structure";
import { createYamlDraft, previewYaml } from "@/features/documents/yaml-draft";

/**
 * Werkzeuge des KI-Zugangs (MCP). Die KI liest, prüft und legt Entwürfe an. Festschreiben (Nummer, GoBD-Archiv) und
 * Versenden gibt es hier bewusst nicht: Das bleibt in der App, damit aus einem Missverständnis im Chat keine
 * Rechnung entsteht, die nur per Storno zurückzunehmen wäre.
 */

export type ToolContext = { accessName: string; baseUrl: string };

const round2 = (n: number) => Math.round(n * 100) / 100;
const day = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : null);

/** Antwort als JSON-Text (für die KI gut lesbar) */
const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 1) }] });
const fail = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true });

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

export const SERVER_INSTRUCTIONS = `${APP_NAME} ist eine Buchhaltung für Selbstständige in Deutschland (Angebote, Rechnungen, Belege, Umsatzsteuer).
So legst du ein Angebot oder eine Rechnung an:
1. format_beschreibung lesen (YAML Format 3).
2. kunden, leistungen und textbausteine abfragen und vorhandene Kürzel verwenden statt etwas zu erfinden. Für eine Rechnung zu einem Angebot: angebote mit der Nummer abfragen (Abschnitte A1, B2 …). Hat der Kunde sprache EN, schreib Positionen auf Englisch und nimm titel_en und beschreibung_en der Leistungen, wo vorhanden. Schreib Einleitung, Schluss und eigene Texte so, wie es ansprache beim Kunden sagt (SIE oder DU). Ohne anrede im YAML nimmt die App die des Kunden.
3. entwurf_pruefen mit dem YAML aufrufen und Fehler selbst korrigieren, bis es passt. Hinweise (warnings) dem Nutzer nennen.
4. entwurf_anlegen aufrufen und dem Nutzer den Link zum Entwurf geben.
Festschreiben und Versenden macht der Nutzer selbst in der App. Beträge sind in Euro, netto, wenn nicht anders angegeben.`;

export function buildMcpServer({ accessName, baseUrl }: ToolContext) {
  const server = new McpServer({ name: APP_NAME, version: APP_VERSION }, { instructions: SERVER_INSTRUCTIONS });

  server.registerTool(
    "format_beschreibung",
    {
      title: "YAML-Format für Angebote und Rechnungen",
      description: "Beschreibung des YAML-Formats (Format 3) mit Beispielen. Vor dem ersten Entwurf lesen.",
      annotations: READ_ONLY,
    },
    async () => ({
      content: [
        {
          type: "text" as const,
          text: `${QUOTE_YAML_SPEC}\n\n## Kurzes Beispiel: Angebot\n\n\`\`\`yaml\n${YAML_EXAMPLE_SIMPLE}\`\`\`\n\n## Kurzes Beispiel: Rechnung zu einem Angebot\n\n\`\`\`yaml\n${YAML_EXAMPLE_INVOICE}\`\`\`\n`,
        },
      ],
    }),
  );

  server.registerTool(
    "kunden",
    {
      title: "Kunden",
      description: "Aktive Kunden mit Kürzel (für kunde.kuerzel im YAML), Kundennummer, Ort und Sprache. Optional nach Name oder Kürzel filtern.",
      inputSchema: z.object({ suche: z.string().max(100).optional().describe("Teil von Name, Kürzel oder Kundennummer") }),
      annotations: READ_ONLY,
    },
    async ({ suche }) => {
      const q = suche?.trim().toLowerCase();
      const rows = (await listCustomers())
        .filter((c) => !c.archivedAt)
        .filter((c) => !q || [c.companyName, c.contactName, c.shortCode, c.customerNumber].some((v) => v?.toLowerCase().includes(q)))
        .map((c) => ({
          kuerzel: c.shortCode,
          name: c.companyName ?? c.contactName,
          ansprechpartner: c.companyName ? c.contactName : null,
          kundennummer: c.customerNumber,
          ort: [c.zip, c.city].filter(Boolean).join(" ") || null,
          sprache: c.language,
          // SIE oder DU: so sprechen Einleitung, Schluss und eigene Texte den Kunden an
          ansprache: c.addressForm,
          anrede: c.salutation,
          zahlungsziel_tage: c.paymentTermDays,
          dokumente: c.documentCount,
        }));
      return json(rows);
    },
  );

  server.registerTool(
    "leistungen",
    {
      title: "Leistungskatalog",
      description: "Leistungen aus dem Katalog mit Satz, Einheit und Umsatzsteuer, als Vorlage für Positionen und Sätze; mit titel_en und beschreibung_en, falls es eine englische Fassung gibt.",
      annotations: READ_ONLY,
    },
    async () =>
      json(
        (await listServices()).map((s) => ({
          titel: s.title,
          beschreibung: s.description,
          // Englische Fassung für Kunden mit sprache EN (leer = keine)
          ...(s.titleEn ? { titel_en: s.titleEn, beschreibung_en: s.descriptionEn } : {}),
          satz: s.defaultRate,
          einheit: s.unit,
          ust_prozent: s.taxRate,
          kategorie: s.category,
        })),
      ),
  );

  server.registerTool(
    "textbausteine",
    {
      title: "Textbausteine",
      description: "Textbausteine für Konditionen. Im YAML nur das Kürzel unter konditionen.bausteine nennen, den Text nicht ausschreiben.",
      annotations: READ_ONLY,
    },
    async () => json((await listConditionBlocks()).map((b) => ({ kuerzel: b.key, titel: b.title, text: b.text, standard: b.defaultOn }))),
  );

  server.registerTool(
    "angebote",
    {
      title: "Angebote",
      description:
        "Angebote mit Status und Summe. Mit nummer: Details mit Abschnitten (Kennung wie A1, Titel, Art), die eine Rechnung über bezug.angebot und abschnitt abrechnen kann.",
      inputSchema: z.object({
        nummer: z.string().max(60).optional().describe("Angebotsnummer für die Details"),
        status: z.enum(["offen", "angenommen", "alle"]).default("alle").describe("offen = versendet, noch keine Antwort"),
      }),
      annotations: READ_ONLY,
    },
    async ({ nummer, status }) => {
      if (nummer) {
        const q = await db.document.findFirst({
          where: { type: "QUOTE", number: nummer.trim() },
          include: { derivedDocuments: { where: { type: "INVOICE", status: { not: "CANCELLED" } }, select: { number: true, status: true } } },
        });
        if (!q) return fail(`Angebot ${nummer} nicht gefunden. Die Liste ohne nummer zeigt alle Angebote.`);
        const structure = parseStructure(q.structure);
        return json({
          nummer: q.number,
          status: q.status,
          kunde: q.buyerName,
          betreff: q.subject,
          datum: day(q.issueDate),
          gueltig_bis: day(q.validUntil),
          netto: q.netTotal.toNumber(),
          abschnitte: allSections(structure).map(({ part, section }) => ({
            kennung: section.key,
            teil: part.title || part.key,
            titel: section.title,
            art: sectionKind(section),
            abrechnung: section.mode || "automatisch",
          })),
          rechnungen: q.derivedDocuments.map((d) => ({ nummer: d.number ?? "(Entwurf)", status: d.status })),
        });
      }
      const rows = (await listDocuments("QUOTE"))
        .filter((r) => r.status !== "DRAFT")
        .filter((r) => status === "alle" || (status === "offen" ? r.effectiveStatus === "OPEN" : r.status === "ACCEPTED"))
        .slice(0, 100)
        .map((r) => ({ nummer: r.number, kunde: r.buyerName, status: r.effectiveStatus, datum: day(r.issueDate), gueltig_bis: day(r.dueDate), netto: r.net, rechnung: r.convertedTo?.number ?? null }));
      return json(rows);
    },
  );

  server.registerTool(
    "rechnungen",
    {
      title: "Offene Rechnungen",
      description: "Offene und überfällige Rechnungen mit offenem Betrag und Fälligkeit (brutto).",
      inputSchema: z.object({ nur_ueberfaellig: z.boolean().default(false) }),
      annotations: READ_ONLY,
    },
    async ({ nur_ueberfaellig }) => {
      const rows = (await listDocuments("INVOICE"))
        .filter((r) => r.open > 0 && (!nur_ueberfaellig || r.overdue))
        .map((r) => ({ nummer: r.number, kunde: r.buyerName, datum: day(r.issueDate), faellig: day(r.dueDate), brutto: r.gross, offen: r.open, ueberfaellig: r.overdue }));
      return json({ anzahl: rows.length, offen_gesamt: round2(rows.reduce((s, r) => s + r.offen, 0)), rechnungen: rows });
    },
  );

  server.registerTool(
    "ueberblick",
    {
      title: "Überblick",
      description: "Umsatz im laufenden Monat, Gewinn, Steuer-Rücklage und verfügbares Netto im Jahr, offene Forderungen und Kontingente laufender Angebote.",
      annotations: READ_ONLY,
    },
    async () => {
      const d = await getDashboardData();
      return json({
        umsatz_monat: { monat: d.revenue.label, netto: d.revenue.net, vormonat: d.revenue.prevMonthLabel, vormonat_netto: d.revenue.prevNet },
        jahr: {
          jahr: d.available.year,
          gewinn: d.available.profit,
          steuer_ruecklage: d.available.reserve,
          ruecklage_prozent: d.available.reservePercent,
          umsatzsteuer_im_gewinn: d.available.vat,
          verfuegbar_netto: d.available.amount,
          kleinunternehmer: d.available.smallBusiness,
        },
        forderungen: { offen: d.receivables.total, anzahl: d.receivables.count, ueberfaellig: d.receivables.overdueTotal, anzahl_ueberfaellig: d.receivables.overdueCount },
        kontingente: d.projects.map((p) => ({
          angebot: p.number,
          titel: p.title,
          kunde: p.customer,
          offene_stunden: round2(p.openMinutes / 60),
          abschnitte: p.sections.map((s) => ({ kennung: s.key, titel: s.title, einheit: s.unit === "DAY" ? "Tage" : "Stunden", geplant: s.planned, abgerechnet: s.billed })),
        })),
        kleinunternehmer_grenzen: d.smallBusinessLimits,
      });
    },
  );

  server.registerTool(
    "entwurf_pruefen",
    {
      title: "Entwurf prüfen",
      description: "Prüft ein YAML (Format 3) wie die Vorschau im Import-Dialog, ohne etwas anzulegen: Kunde gefunden oder neu, Abschnitte, Summe, Hinweise. Bei Fehlern die Meldung lesen, das YAML korrigieren und erneut prüfen.",
      inputSchema: z.object({ yaml: z.string().min(1).max(200_000) }),
      annotations: READ_ONLY,
    },
    async ({ yaml }) => {
      const r = await previewYaml(yaml);
      if (!r.ok) return fail(`Fehler: ${r.message}`);
      const p = r.data!;
      return json({
        ok: true,
        art: p.kind === "INVOICE" ? "rechnung" : "angebot",
        bezug: p.reference,
        kunde: { status: p.customer.status === "found" ? "vorhanden" : "wird neu angelegt", name: p.customer.label, kundennummer: p.customer.customerNumber },
        betreff: p.subject,
        positionen: p.items,
        netto: p.net,
        teile: p.parts.map((t) => ({ kennung: t.key, titel: t.title, abschnitte: t.sections.map((s) => ({ kennung: s.key, titel: s.title, positionen: s.items, art: s.kind })) })),
        hinweise: p.warnings,
        info: p.info,
      });
    },
  );

  server.registerTool(
    "entwurf_anlegen",
    {
      title: "Entwurf anlegen",
      description: `Legt Angebot oder Rechnung aus dem YAML als Entwurf an (legt einen neuen Kunden an, falls nötig) und gibt den Link zurück. Vorher mit entwurf_pruefen prüfen. Der Entwurf ist als „angelegt von ${accessName}“ markiert; festschreiben und versenden macht der Nutzer in der App.`,
      inputSchema: z.object({ yaml: z.string().min(1).max(200_000) }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ yaml }) => {
      const r = await createYamlDraft(yaml, { createdVia: accessName });
      if (!r.ok || !r.data) return fail(`Nicht angelegt: ${r.message}`);
      const path = r.data.kind === "INVOICE" ? "rechnungen" : "angebote";
      return json({ ok: true, meldung: r.message, art: r.data.kind === "INVOICE" ? "rechnung" : "angebot", kunde_neu: r.data.customerCreated, link: `${baseUrl}/${path}/${r.data.id}` });
    },
  );

  return server;
}
