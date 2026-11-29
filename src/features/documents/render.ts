import "server-only";
import { getCompanySettings } from "@/features/settings/queries";
import { buildRenderModel } from "@/features/templates/render-model";
import { listTemplates } from "@/features/templates/queries";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";
import { documentExtra, draftToRenderInput } from "./mappers";
export { documentExtra } from "./mappers";
import { getDocument } from "./queries";

/** Lädt Dokument, Vorlage und Firmendaten und baut das Render-Modell (für PDF-Export). */
export async function loadRenderable(id: string) {
  const [doc, company, templates] = await Promise.all([getDocument(id), getCompanySettings(), listTemplates()]);
  if (!doc) return null;
  const template =
    templates.find((t) => t.id === doc.draft.templateId)?.config ?? templates.find((t) => t.isDefault)?.config ?? TEMPLATE_DEFAULTS;
  const model = buildRenderModel(template, company, draftToRenderInput(doc.draft, doc.number, documentExtra(doc)));
  return { doc, company, template, model };
}

/** Dateiname ohne problematische Zeichen. */
export const safeFileName = (s: string) => s.replace(/[^\w.-]+/g, "_");
