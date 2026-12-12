import { renderToBuffer } from "@react-pdf/renderer";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { todayInput } from "@/lib/dates";
import { safeFileName } from "@/features/documents/render";
import { quotesByProject } from "@/features/projects/project-quotes";
import { StatusPdf } from "@/features/projects/status-pdf";
import { buildStatusReport } from "@/features/projects/status-report";
import { getCompanySettings } from "@/features/settings/queries";

/** /api/projekte/[id]/stand: Projektstand für den Kunden als PDF (angeboten, erfasst, Rest je Abschnitt). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  const project = await db.project.findUnique({ where: { id }, include: { customer: { select: { companyName: true, contactName: true } } } });
  if (!project) return new Response("Projekt nicht gefunden", { status: 404 });
  const [quotes, company] = await Promise.all([quotesByProject([id]), getCompanySettings()]);
  const report = buildStatusReport({ project: project.name, customer: project.customer.companyName ?? project.customer.contactName ?? "", date: todayInput(), quotes: quotes.get(id) ?? [] });
  if (report.quotes.length === 0) return new Response("Kein angenommenes Angebot mit Stunden- oder Tagesabschnitten", { status: 404 });
  const pdf = await renderToBuffer(<StatusPdf report={report} company={company?.companyName ?? ""} />);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${safeFileName(`Projektstand_${project.name}_${report.date}.pdf`)}"`, "Cache-Control": "no-store" },
  });
}
